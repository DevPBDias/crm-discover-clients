'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { leadSchema, type LeadFormValues } from '@/lib/validations/leads';
import { checkBusinessDuplicate, type DeduplicationMatchType } from './deduplication';
import type { Business } from '@/types';
import type { CrmStage, OpportunityLevel } from '@/types/database';

export interface CreateLeadResult {
  data: Business | null;
  error: string | null;
  duplicateInfo?: {
    isDuplicate: boolean;
    reviewNeeded: boolean;
    matchType: DeduplicationMatchType;
  };
}

export async function createLead(values: LeadFormValues): Promise<CreateLeadResult> {
  const parsed = leadSchema.safeParse(values);
  if (!parsed.success) {
    return {
      data: null,
      error: parsed.error.issues[0]?.message ?? 'Dados inválidos',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { data: null, error: 'Não autenticado' };

  const v = parsed.data;
  const dedup = await checkBusinessDuplicate(supabase, user.id, {
    name: v.name,
    website: v.website || null,
    phone: v.phone || null,
    city: v.city || null,
    state: v.state || null,
  });

  if (dedup.isDuplicate) {
    return {
      data: null,
      error: 'Esta empresa já está cadastrada (duplicata detectada).',
      duplicateInfo: {
        isDuplicate: true,
        reviewNeeded: false,
        matchType: dedup.matchType,
      },
    };
  }

  const { data, error } = await supabase
    .from('businesses')
    .insert({
      user_id: user.id,
      name: v.name.trim(),
      category: v.category?.trim() || null,
      description: v.description?.trim() || null,
      city: v.city?.trim() || null,
      state: v.state?.trim() || null,
      country: v.country.trim() || 'BR',
      full_address: v.full_address?.trim() || null,
      phone: v.phone?.trim() || null,
      normalized_phone: dedup.normalizedPhone,
      email: v.email?.trim() || null,
      website: v.website?.trim() || null,
      website_domain: dedup.websiteDomain,
      instagram_url: v.instagram_url?.trim() || null,
      facebook_url: v.facebook_url?.trim() || null,
      linkedin_url: v.linkedin_url?.trim() || null,
      notes: v.notes?.trim() || null,
      data_source: 'manual',
      is_duplicate_of: dedup.duplicateOfId,
      review_needed: dedup.reviewNeeded,
    })
    .select()
    .single();

  if (error) return { data: null, error: error.message };

  revalidatePath('/leads');
  revalidatePath('/dashboard');

  return {
    data,
    error: null,
    duplicateInfo: {
      isDuplicate: false,
      reviewNeeded: dedup.reviewNeeded,
      matchType: dedup.matchType,
    },
  };
}

export interface DuplicatePair {
  suspect: Business;
  original: Business | null;
}

export async function getDuplicateReviews(): Promise<{
  data: DuplicatePair[];
  error: string | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { data: [], error: 'Não autenticado' };

  const { data: suspects, error } = await supabase
    .from('businesses')
    .select('*')
    .eq('user_id', user.id)
    .eq('review_needed', true)
    .order('created_at', { ascending: false });

  if (error) return { data: [], error: error.message };
  if (!suspects || suspects.length === 0) return { data: [], error: null };

  const originalIds = suspects
    .map((s) => s.is_duplicate_of)
    .filter((id): id is string => Boolean(id));

  let originalsMap = new Map<string, Business>();
  if (originalIds.length > 0) {
    const { data: originals } = await supabase
      .from('businesses')
      .select('*')
      .eq('user_id', user.id)
      .in('id', originalIds);

    if (originals) {
      originalsMap = new Map(originals.map((o) => [o.id, o]));
    }
  }

  return {
    data: suspects.map((suspect) => ({
      suspect,
      original: suspect.is_duplicate_of
        ? (originalsMap.get(suspect.is_duplicate_of) ?? null)
        : null,
    })),
    error: null,
  };
}

export async function resolveDuplicate(
  suspectId: string,
  action: 'confirm' | 'keep_separate' | 'merge'
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Não autenticado' };

  const { data: suspect, error: fetchError } = await supabase
    .from('businesses')
    .select('*')
    .eq('id', suspectId)
    .eq('user_id', user.id)
    .single();

  if (fetchError || !suspect) {
    return { error: fetchError?.message ?? 'Registro não encontrado' };
  }

  if (action === 'confirm') {
    const { error } = await supabase
      .from('businesses')
      .update({ review_needed: false })
      .eq('id', suspectId)
      .eq('user_id', user.id);

    if (error) return { error: error.message };
  } else if (action === 'keep_separate') {
    const { error } = await supabase
      .from('businesses')
      .update({ is_duplicate_of: null, review_needed: false })
      .eq('id', suspectId)
      .eq('user_id', user.id);

    if (error) return { error: error.message };
  } else if (action === 'merge') {
    if (suspect.is_duplicate_of) {
      const { data: original } = await supabase
        .from('businesses')
        .select('*')
        .eq('id', suspect.is_duplicate_of)
        .eq('user_id', user.id)
        .single();

      if (original) {
        await supabase
          .from('businesses')
          .update({
            category: original.category ?? suspect.category,
            phone: original.phone ?? suspect.phone,
            email: original.email ?? suspect.email,
            website: original.website ?? suspect.website,
            website_domain: original.website_domain ?? suspect.website_domain,
            full_address: original.full_address ?? suspect.full_address,
            instagram_url: original.instagram_url ?? suspect.instagram_url,
            facebook_url: original.facebook_url ?? suspect.facebook_url,
            linkedin_url: original.linkedin_url ?? suspect.linkedin_url,
            notes: original.notes ?? suspect.notes,
          })
          .eq('id', original.id)
          .eq('user_id', user.id);
      }
    }

    const { error } = await supabase
      .from('businesses')
      .update({ review_needed: false })
      .eq('id', suspectId)
      .eq('user_id', user.id);

    if (error) return { error: error.message };
  }

  revalidatePath('/leads');
  revalidatePath('/leads/duplicates');
  revalidatePath('/dashboard');
  return { error: null };
}

export type LeadStageFilter = CrmStage | 'all';
export type LeadOpportunityFilter = OpportunityLevel | 'all';
