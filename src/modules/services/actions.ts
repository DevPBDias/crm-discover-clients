'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { serviceSchema, type ServiceFormValues } from '@/lib/validations/services';
import type { Service } from '@/types';

type ActionResult<T> = { data: T | null; error: string | null };

export async function getServices(): Promise<ActionResult<Service[]>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { data: null, error: 'Não autenticado' };

  const { data, error } = await supabase
    .from('services')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) return { data: null, error: error.message };
  return { data, error: null };
}

export async function getService(id: string): Promise<ActionResult<Service>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { data: null, error: 'Não autenticado' };

  const { data, error } = await supabase
    .from('services')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (error) return { data: null, error: error.message };
  return { data, error: null };
}

export async function createService(
  values: ServiceFormValues
): Promise<ActionResult<Service>> {
  const parsed = serviceSchema.safeParse(values);
  if (!parsed.success) {
    // Zod v4 uses .issues (not .errors)
    return { data: null, error: parsed.error.issues[0]?.message ?? 'Dados inválidos' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { data: null, error: 'Não autenticado' };

  const { data, error } = await supabase
    .from('services')
    .insert({
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      category: parsed.data.category ?? null,
      base_price: parsed.data.base_price ?? null,
      price_type: parsed.data.price_type,
      is_active: parsed.data.is_active,
      user_id: user.id,
    })
    .select()
    .single();

  if (error) return { data: null, error: error.message };
  revalidatePath('/services');
  return { data, error: null };
}

export async function updateService(
  id: string,
  values: ServiceFormValues
): Promise<ActionResult<Service>> {
  const parsed = serviceSchema.safeParse(values);
  if (!parsed.success) {
    // Zod v4 uses .issues (not .errors)
    return { data: null, error: parsed.error.issues[0]?.message ?? 'Dados inválidos' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { data: null, error: 'Não autenticado' };

  const { data, error } = await supabase
    .from('services')
    .update({
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      category: parsed.data.category ?? null,
      base_price: parsed.data.base_price ?? null,
      price_type: parsed.data.price_type,
      is_active: parsed.data.is_active,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) return { data: null, error: error.message };
  revalidatePath('/services');
  revalidatePath(`/services/${id}`);
  return { data, error: null };
}

export async function deleteService(id: string): Promise<ActionResult<null>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { data: null, error: 'Não autenticado' };

  const { error } = await supabase
    .from('services')
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) return { data: null, error: error.message };
  revalidatePath('/services');
  return { data: null, error: null };
}
