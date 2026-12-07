import { db } from '@/src/database/db';

export const EMBEDDING_MODEL_ID = 'Xenova/all-MiniLM-L6-v2';

export interface EmbeddingLoadProgress {
  status: 'idle' | 'loading' | 'ready' | 'fallback';
  progressPercent: number;
  message: string;
  modelId: string;
  fallbackReason?: string;
}

type FeatureExtractionPipeline = (
  texts: string | string[],
  options?: { pooling?: string; normalize?: boolean }
) => Promise<{ tolist: () => number[][] }>;

let pipelineInstance: FeatureExtractionPipeline | null = null;
let pipelinePromise: Promise<FeatureExtractionPipeline> | null = null;
let lastProgress: EmbeddingLoadProgress = {
  status: 'idle',
  progressPercent: 0,
  message: 'Semantic model not loaded yet (lazy-loads on recommendation run).',
  modelId: EMBEDDING_MODEL_ID,
};

const listeners = new Set<(state: EmbeddingLoadProgress) => void>();

export function subscribeEmbeddingProgress(
  listener: (state: EmbeddingLoadProgress) => void
): () => void {
  listeners.add(listener);
  listener(lastProgress);
  return () => {
    listeners.delete(listener);
  };
}

export function getEmbeddingProgress(): EmbeddingLoadProgress {
  return lastProgress;
}

function emitProgress(next: EmbeddingLoadProgress): void {
  lastProgress = next;
  listeners.forEach((l) => l(next));
}

export function hashText(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0 || !Number.isFinite(denom)) return 0;
  const raw = dot / denom;
  if (!Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(1, raw));
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'are', 'was', 'were',
  'have', 'has', 'had', 'been', 'will', 'would', 'into', 'over', 'also',
  'their', 'they', 'them', 'your', 'about', 'work', 'working', 'based', 'using',
  'at', 'in', 'on', 'to', 'of', 'as', 'by', 'or', 'an', 'is', 'be', 'it',
]);

/**
 * Deterministic TF-IDF + bigram cosine similarity fallback.
 * Runs synchronously with zero network dependencies whenever ONNX inference is unavailable
 * or user selects TF-IDF mode in Settings.
 */
export function tokeniseText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+.#\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

function tokeniseWithBigrams(text: string): string[] {
  const unigrams = tokeniseText(text);
  const terms = [...unigrams];
  for (let i = 0; i < unigrams.length - 1; i++) {
    terms.push(`${unigrams[i]}_${unigrams[i + 1]}`);
  }
  return terms;
}

export function computeTfIdfSimilarity(
  queryText: string,
  documents: Array<{ id: string; text: string }>
): Map<string, number> {
  const queryTokens = tokeniseWithBigrams(queryText);
  const docTokenList = documents.map((d) => ({
    id: d.id,
    tokens: tokeniseWithBigrams(d.text),
  }));

  const df = new Map<string, number>();
  const allDocs = [queryTokens, ...docTokenList.map((d) => d.tokens)];
  for (const tokens of allDocs) {
    const unique = new Set(tokens);
    unique.forEach((tok) => {
      df.set(tok, (df.get(tok) || 0) + 1);
    });
  }

  const totalDocs = allDocs.length;
  const buildVector = (tokens: string[]): Map<string, number> => {
    const tf = new Map<string, number>();
    tokens.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
    const vec = new Map<string, number>();
    tf.forEach((count, tok) => {
      const idf = Math.log((totalDocs + 1) / ((df.get(tok) || 0) + 1)) + 1;
      vec.set(tok, (count / Math.max(1, tokens.length)) * idf);
    });
    return vec;
  };

  const qVec = buildVector(queryTokens);
  const scores = new Map<string, number>();

  for (const doc of docTokenList) {
    const dVec = buildVector(doc.tokens);
    let dot = 0;
    let qNorm = 0;
    let dNorm = 0;

    qVec.forEach((val, key) => {
      qNorm += val * val;
      if (dVec.has(key)) {
        dot += val * (dVec.get(key) || 0);
      }
    });
    dVec.forEach((val) => {
      dNorm += val * val;
    });

    const denom = Math.sqrt(qNorm) * Math.sqrt(dNorm);
    const sim = denom === 0 ? 0 : Math.max(0, Math.min(1, dot / denom));
    scores.set(doc.id, sim);
  }

  return scores;
}

const MODEL_LOAD_TIMEOUT_MS = 25000;

export async function loadEmbeddingPipeline(): Promise<FeatureExtractionPipeline> {
  if (pipelineInstance) return pipelineInstance;
  if (pipelinePromise) return pipelinePromise;

  emitProgress({
    status: 'loading',
    progressPercent: 5,
    message: 'Initialising local ONNX runtime (Xenova/all-MiniLM-L6-v2)...',
    modelId: EMBEDDING_MODEL_ID,
  });

  const loadTask = (async () => {
    const { pipeline, env } = await import('@huggingface/transformers');
    env.allowLocalModels = false;
    env.useBrowserCache = true;

    const extractor = (await pipeline('feature-extraction', EMBEDDING_MODEL_ID, {
      progress_callback: (info: { status?: string; progress?: number; file?: string }) => {
        if (typeof info.progress === 'number') {
          emitProgress({
            status: 'loading',
            progressPercent: Math.min(99, Math.round(info.progress)),
            message: info.file
              ? `Loading ${info.file} (${Math.round(info.progress)}%)`
              : `Loading embedding model (${Math.round(info.progress)}%)`,
            modelId: EMBEDDING_MODEL_ID,
          });
        }
      },
    })) as unknown as FeatureExtractionPipeline;

    pipelineInstance = extractor;
    emitProgress({
      status: 'ready',
      progressPercent: 100,
      message: 'Local ONNX model (all-MiniLM-L6-v2) ready.',
      modelId: EMBEDDING_MODEL_ID,
    });
    return extractor;
  })();

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error('Model weight download timed out after 25s; switched to local TF-IDF fallback.'));
    }, MODEL_LOAD_TIMEOUT_MS);
  });

  pipelinePromise = Promise.race([loadTask, timeoutPromise])
    .finally(() => {
      if (timeoutId) clearTimeout(timeoutId);
    })
    .catch((err) => {
      pipelinePromise = null;
      const reason = err instanceof Error ? err.message : 'Model initialisation failed';
      emitProgress({
        status: 'fallback',
        progressPercent: 100,
        message: 'Active fallback: TF-IDF & weighted keyword similarity.',
        modelId: EMBEDDING_MODEL_ID,
        fallbackReason: reason,
      });
      throw err;
    });

  return pipelinePromise;
}

export async function getOrComputeEmbedding(
  cacheKey: string,
  text: string,
  extractor: FeatureExtractionPipeline
): Promise<number[]> {
  const textHash = hashText(text);
  const cached = await db.embeddingCache.get(cacheKey);
  if (cached && cached.text_hash === textHash && cached.model_id === EMBEDDING_MODEL_ID) {
    return cached.vector;
  }

  const output = await extractor(text, { pooling: 'mean', normalize: true });
  const vectors = output.tolist();
  const vector = vectors[0] || [];

  await db.embeddingCache.put({
    key: cacheKey,
    text_hash: textHash,
    vector,
    model_id: EMBEDDING_MODEL_ID,
    updated_at: new Date().toISOString(),
  });

  return vector;
}

export async function clearEmbeddingCache(): Promise<void> {
  await db.embeddingCache.clear();
  pipelineInstance = null;
  pipelinePromise = null;
  emitProgress({
    status: 'idle',
    progressPercent: 0,
    message: 'Embedding cache cleared. Will recompute on next recommendation run.',
    modelId: EMBEDDING_MODEL_ID,
  });
}
