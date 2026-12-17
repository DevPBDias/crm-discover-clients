/**
 * Normalization helpers matching PostgreSQL triggers and business rules
 * (docs/business-rules.md & supabase/migrations/005_functions_and_triggers.sql).
 */

/**
 * Extracts and normalizes a domain from a URL or hostname string.
 * Lowercase, strips leading `www.`, returns null if invalid.
 */
export function normalizeDomain(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(
      trimmed.startsWith('http://') || trimmed.startsWith('https://')
        ? trimmed
        : `https://${trimmed}`
    );
    const hostname = parsed.hostname.replace(/^www\./, '').toLowerCase();
    return hostname || null;
  } catch {
    return null;
  }
}

/**
 * Normalizes a phone number to match `public.normalize_phone(raw_phone)` in PostgreSQL.
 * Strips non-digits, returns null if fewer than 8 digits, and prefixes Brazilian
 * numbers with `+55`.
 */
export function normalizePhone(rawPhone: string | null | undefined): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, '');

  if (digits.length < 8) {
    return null;
  }

  if (digits.startsWith('55')) {
    return `+${digits}`;
  }

  if (
    digits.length === 11 ||
    digits.length === 10 ||
    digits.length === 9 ||
    digits.length === 8
  ) {
    return `+55${digits}`;
  }

  return `+${digits}`;
}

/**
 * Lowercases and removes diacritics (accents) from text for comparison.
 */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
