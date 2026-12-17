'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import type { CrmStage } from '@/types/database';

export async function updateBusinessStage(
  businessId: string,
  newStage: CrmStage
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Não autenticado' };

  const { error } = await supabase
    .from('businesses')
    .update({ crm_stage: newStage })
    .eq('id', businessId)
    .eq('user_id', user.id);

  if (error) return { error: error.message };

  revalidatePath('/crm');
  revalidatePath('/leads');
  revalidatePath(`/leads/${businessId}`);
  revalidatePath('/dashboard');

  return { error: null };
}

export async function bulkUpdateBusinessStage(
  businessIds: string[],
  newStage: CrmStage
): Promise<{ error: string | null }> {
  if (businessIds.length === 0) return { error: null };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Não autenticado' };

  const { error } = await supabase
    .from('businesses')
    .update({ crm_stage: newStage })
    .in('id', businessIds)
    .eq('user_id', user.id);

  if (error) return { error: error.message };

  revalidatePath('/crm');
  revalidatePath('/leads');
  revalidatePath('/dashboard');

  return { error: null };
}
