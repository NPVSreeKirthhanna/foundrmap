interface InitialsAvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg';
}

const PALETTES = [
  'bg-[#E8F0EB] text-[#14452F] border-[#CFE0D5]',
  'bg-[#EAEAE4] text-[#2B302C] border-[#D8D7CF]',
  'bg-[#E6ECEF] text-[#1D3542] border-[#CED9DF]',
  'bg-[#EFECE6] text-[#453823] border-[#DFD8CA]',
];

export function InitialsAvatar({ name, size = 'md' }: InitialsAvatarProps) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : (parts[0]?.slice(0, 2) || 'FM').toUpperCase();

  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  const colorClass = PALETTES[hash % PALETTES.length];

  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
        ? 'h-14 w-14 text-lg'
        : 'h-10 w-10 text-sm';

  return (
    <div
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-lg border font-display font-semibold tracking-tight ${colorClass} ${sizeClass}`}
    >
      {initials}
    </div>
  );
}
