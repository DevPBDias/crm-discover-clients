'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import type { ActivityPriority, ActivityType, NoteType } from '@/types/database';

export async function createActivity(params: {
  businessId: string;
  type: ActivityType;
  title: string;
  description?: string;
  dueAt?: string;
  priority: ActivityPriority;
}): Promise<{ error: string | null }> {
  if (!params.title.trim()) {
    return { error: 'Título da atividade é obrigatório' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Não autenticado' };

  const { error } = await supabase.from('activities').insert({
    business_id: params.businessId,
    user_id: user.id,
    type: params.type,
    title: params.title.trim(),
    description: params.description?.trim() || null,
    due_at: params.dueAt ? new Date(params.dueAt).toISOString() : null,
    priority: params.priority,
    is_completed: false,
  });

  if (error) return { error: error.message };

  revalidatePath(`/leads/${params.businessId}`);
  revalidatePath('/dashboard');
  return { error: null };
}

export async function toggleActivityCompleted(
  activityId: string,
  businessId: string,
  isCompleted: boolean
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Não autenticado' };

  const { error } = await supabase
    .from('activities')
    .update({
      is_completed: isCompleted,
      completed_at: isCompleted ? new Date().toISOString() : null,
    })
    .eq('id', activityId)
    .eq('user_id', user.id);

  if (error) return { error: error.message };

  revalidatePath(`/leads/${businessId}`);
  revalidatePath('/dashboard');
  return { error: null };
}

export async function createLeadNote(params: {
  businessId: string;
  noteType: NoteType;
  content: string;
}): Promise<{ error: string | null }> {
  if (!params.content.trim()) {
    return { error: 'Conteúdo da nota é obrigatório' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Não autenticado' };

  const { error } = await supabase.from('lead_notes').insert({
    business_id: params.businessId,
    user_id: user.id,
    note_type: params.noteType,
    content: params.content.trim(),
  });

  if (error) return { error: error.message };

  revalidatePath(`/leads/${params.businessId}`);
  return { error: null };
}
