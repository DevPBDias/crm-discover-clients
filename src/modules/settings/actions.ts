'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

interface ProfileUpdateValues {
  full_name?: string | null;
  company_name?: string | null;
  city?: string | null;
  state?: string | null;
  phone?: string | null;
}

type ActionResult = { error: string | null };

export async function updateProfile(values: ProfileUpdateValues): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return { error: 'Não autenticado' };

  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: values.full_name ?? null,
      company_name: values.company_name ?? null,
      city: values.city ?? null,
      state: values.state ?? null,
      phone: values.phone ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id);

  if (error) return { error: error.message };
  revalidatePath('/settings');
  return { error: null };
}
