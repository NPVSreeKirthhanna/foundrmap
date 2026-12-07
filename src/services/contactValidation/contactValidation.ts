import type { FounderRecord, StartupRecord } from '@/src/types';

export interface ContactEvidenceSummary {
  label: string;
  classification: string;
  emailDisplay: string;
  domainStatusLabel: string;
  limitationNote: string;
  sourceUrl: string;
  verificationDate: string;
}

export function getContactEvidenceSummary(
  founder: FounderRecord,
  startup?: StartupRecord
): ContactEvidenceSummary {
  let classification = 'Contact unavailable';
  let label = 'No public email documented';
  let limitationNote =
    'No direct founder email is publicly documented. FoundrMap does not guess or fabricate unpublished email addresses.';

  if (founder.verification_status === 'publicly_documented_founder_contact' && founder.contact_email) {
    classification = 'Publicly documented founder contact';
    label = 'Founder public contact';
    limitationNote =
      'Publicly listed founder contact from documented source. Individual mailbox deliverability is not probed automatically.';
  } else if (founder.verification_status === 'publicly_listed_company_contact' && founder.contact_email) {
    if (founder.contact_type === 'recruiting') {
      classification = 'Official recruiting contact';
      label = 'Official recruiting email';
      limitationNote =
        'This is an official recruiting/careers mailbox, not the founder’s personal inbox.';
    } else {
      classification = 'Official general company contact';
      label = 'General company email';
      limitationNote =
        'This is a general company contact address, not a direct founder mailbox.';
    }
  } else if (startup?.careers_url) {
    limitationNote =
      'No direct founder email is publicly listed. An official careers portal is documented for formal applications.';
  }

  let domainStatusLabel = 'Not checked';
  if (founder.domain_check_status === 'mx_configured_mailbox_unverified') {
    domainStatusLabel = 'Domain MX configured (individual mailbox validity unknown)';
  } else if (founder.domain_check_status === 'no_mx_record') {
    domainStatusLabel = 'No MX record observed (external check)';
  }

  return {
    label,
    classification,
    emailDisplay: founder.contact_email || 'Unavailable',
    domainStatusLabel,
    limitationNote,
    sourceUrl: founder.contact_source_url || startup?.careers_url || founder.public_profile_url || '',
    verificationDate: founder.verification_date || 'Not recorded',
  };
}

export function isValidEmailAddress(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Constructs a safe mailto link exclusively addressed to the user's own confirmed test email.
 * Never addresses real founders.
 */
export function buildSafeSelfTestMailtoUri(params: {
  selfTestEmail: string;
  subject: string;
  body: string;
  intendedFounder: FounderRecord;
  startup: StartupRecord;
}): string {
  const { selfTestEmail, subject, body, intendedFounder, startup } = params;
  if (!isValidEmailAddress(selfTestEmail)) {
    throw new Error('Please provide a valid self-addressed email before generating a mailto link.');
  }
  const safeSubject = `[FoundrMap Test] ${subject}`;
  const headerBanner = [
    '--- FOUNDRMAP ASSIGNMENT TEST MODE (SELF-ADDRESSED) ---',
    `Intended Founder: ${intendedFounder.founder_name} (${intendedFounder.founder_role})`,
    `Company: ${startup.company_name}`,
    `Documented Contact Status: ${intendedFounder.verification_status} (${intendedFounder.contact_email || 'none'})`,
    'Note: Sent strictly to your own confirmed test address. No email is sent to real founders.',
    '------------------------------------------------------',
    '',
  ].join('\n');

  const fullBody = `${headerBanner}${body}`;
  return `mailto:${encodeURIComponent(selfTestEmail.trim())}?subject=${encodeURIComponent(
    safeSubject
  )}&body=${encodeURIComponent(fullBody)}`;
}
