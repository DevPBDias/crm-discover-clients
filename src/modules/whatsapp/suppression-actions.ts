'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { normalizePhone } from '@/lib/utils/normalizers';
import type { SuppressionIdentifierType } from '@/types/database';

export async function addSuppressionEntry(params: {
  identifierType: SuppressionIdentifierType;
  identifierValue: string;
  reason?: string;
}): Promise<{ error: string | null }> {
  const raw = params.identifierValue.trim();
  if (!raw) return { error: 'Identificador é obrigatório' };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Não autenticado' };

  const value =
    params.identifierType === 'phone'
      ? (normalizePhone(raw) ?? raw)
      : raw.toLowerCase();

  const { error } = await supabase.from('suppression_list').insert({
    user_id: user.id,
    identifier_type: params.identifierType,
    identifier_value: value,
    reason: params.reason?.trim() || 'Adicionado manualmente',
  });

  if (error) return { error: error.message };

  revalidatePath('/settings/suppression');
  return { error: null };
}
