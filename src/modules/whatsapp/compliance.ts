import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { normalizePhone, normalizeText } from '@/lib/utils/normalizers';

const OPT_OUT_KEYWORDS = [
  'stop',
  'pare',
  'parar',
  'cancelar',
  'sair',
  'descadastrar',
  'remover',
  'nao quero',
  'não quero',
];

/**
 * Checks if an inbound text matches a mandatory LGPD opt-out keyword.
 */
export function detectOptOutKeyword(text: string | null | undefined): boolean {
  if (!text) return false;
  const cleaned = normalizeText(text);
  return OPT_OUT_KEYWORDS.some(
    (kw) => cleaned === kw || cleaned.startsWith(`${kw} `)
  );
}

/**
 * Checks if a phone number is present in `suppression_list`.
 */
export async function isPhoneSuppressed(
  supabase: SupabaseClient<Database>,
  userId: string,
  phone: string
): Promise<boolean> {
  const normalized = normalizePhone(phone) ?? phone.replace(/\D/g, '');
  const digitsOnly = phone.replace(/\D/g, '');

  const { data } = await supabase
    .from('suppression_list')
    .select('id')
    .eq('user_id', userId)
    .in('identifier_value', [normalized, digitsOnly, phone])
    .limit(1);

  return Boolean(data && data.length > 0);
}

/**
 * Checks whether the 24-hour Meta customer service window is currently open.
 */
export function isWhatsAppWindowOpen(
  sessionExpiresAt: string | null,
  referenceNowMs = Date.now()
): boolean {
  if (!sessionExpiresAt) return false;
  return new Date(sessionExpiresAt).getTime() > referenceNowMs;
}

/**
 * Returns window status for UI indicators ('open' | 'expiring' | 'expired').
 */
export function getWindowStatus(
  sessionExpiresAt: string | null,
  referenceNowMs = Date.now()
): 'open' | 'expiring' | 'expired' {
  if (!sessionExpiresAt) return 'expired';
  const remainingMs = new Date(sessionExpiresAt).getTime() - referenceNowMs;
  if (remainingMs <= 0) return 'expired';
  if (remainingMs <= 4 * 3600 * 1000) return 'expiring';
  return 'open';
}
