'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import {
  prospectingSearchSchema,
  type ProspectingSearchValues,
} from '@/lib/validations/prospecting';
import {
  searchPlacesByText,
  GooglePlacesError,
} from '@/services/google-places/client';
import type { PlaceResult } from '@/services/google-places/types';
import { checkBusinessDuplicate } from '@/modules/leads/deduplication';
import type { SearchJob } from '@/types';

export interface LiveSearchResult {
  job: SearchJob | null;
  places: PlaceResult[];
  error: string | null;
}

export interface ImportSummary {
  imported: number;
  duplicates: number;
  reviewNeeded: number;
  errors: number;
}

function buildTextQuery(values: ProspectingSearchValues): string {
  const parts = [values.segment.trim()];
  if (values.keyword?.trim()) {
    parts.push(values.keyword.trim());
  }
  const locationParts = [values.city.trim()];
  if (values.state?.trim()) {
    locationParts.push(values.state.trim());
  }
  if (values.country.trim() && values.country.trim().toUpperCase() !== 'BR') {
    locationParts.push(values.country.trim());
  }
  return `${parts.join(' ')} em ${locationParts.join(', ')}`;
}

/**
 * Executes a live Google Places Text Search and records the job in `search_jobs`.
 */
export async function runLiveProspectingSearch(
  values: ProspectingSearchValues
): Promise<LiveSearchResult> {
  const parsed = prospectingSearchSchema.safeParse(values);
  if (!parsed.success) {
    return {
      job: null,
      places: [],
      error: parsed.error.issues[0]?.message ?? 'Parâmetros de pesquisa inválidos',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { job: null, places: [], error: 'Não autenticado' };
  }

  const v = parsed.data;
  const now = new Date().toISOString();

  const { data: createdJob, error: insertError } = await supabase
    .from('search_jobs')
    .insert({
      user_id: user.id,
      status: 'running',
      source: v.source,
      country: v.country,
      state: v.state?.trim() || null,
      city: v.city.trim(),
      segment: v.segment.trim(),
      keyword: v.keyword?.trim() || null,
      radius_km: v.radius_km,
      max_results: v.max_results,
      started_at: now,
    })
    .select()
    .single();

  if (insertError || !createdJob) {
    return {
      job: null,
      places: [],
      error: insertError?.message ?? 'Erro ao registrar pesquisa',
    };
  }

  try {
    const textQuery = buildTextQuery(v);
    const response = await searchPlacesByText({
      textQuery,
      maxResultCount: v.max_results,
      languageCode: 'pt-BR',
      regionCode: v.country.toUpperCase(),
    });

    const { data: updatedJob } = await supabase
      .from('search_jobs')
      .update({
        status: 'completed',
        results_count: response.places.length,
        completed_at: new Date().toISOString(),
      })
      .eq('id', createdJob.id)
      .select()
      .single();

    revalidatePath('/prospecting');

    return {
      job: updatedJob ?? createdJob,
      places: response.places,
      error: null,
    };
  } catch (err) {
    const message =
      err instanceof GooglePlacesError
        ? err.message
        : 'Erro inesperado ao consultar Google Places';

    const { data: failedJob } = await supabase
      .from('search_jobs')
      .update({
        status: 'failed',
        error_message: message,
        completed_at: new Date().toISOString(),
      })
      .eq('id', createdJob.id)
      .select()
      .single();

    revalidatePath('/prospecting');

    return {
      job: failedJob ?? createdJob,
      places: [],
      error: message,
    };
  }
}

/**
 * Enqueues a background `search_jobs` entry (status: pending) for async processing.
 */
export async function enqueueProspectingJob(
  values: ProspectingSearchValues
): Promise<{ job: SearchJob | null; error: string | null }> {
  const parsed = prospectingSearchSchema.safeParse(values);
  if (!parsed.success) {
    return {
      job: null,
      error: parsed.error.issues[0]?.message ?? 'Parâmetros de pesquisa inválidos',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { job: null, error: 'Não autenticado' };

  const v = parsed.data;
  const { data, error } = await supabase
    .from('search_jobs')
    .insert({
      user_id: user.id,
      status: 'pending',
      source: v.source,
      country: v.country,
      state: v.state?.trim() || null,
      city: v.city.trim(),
      segment: v.segment.trim(),
      keyword: v.keyword?.trim() || null,
      radius_km: v.radius_km,
      max_results: v.max_results,
    })
    .select()
    .single();

  if (error) return { job: null, error: error.message };

  revalidatePath('/prospecting');
  return { job: data, error: null };
}

/**
 * Imports selected PlaceResult items into `businesses` with 4-step deduplication.
 * Complies with Google Places Terms (stores Place ID; never persists photos or reviews).
 */
export async function importPlacesToLeads(
  places: PlaceResult[],
  context: { city: string; state?: string; country: string; segment: string }
): Promise<{ summary: ImportSummary; error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      summary: { imported: 0, duplicates: 0, reviewNeeded: 0, errors: 0 },
      error: 'Não autenticado',
    };
  }

  const summary: ImportSummary = {
    imported: 0,
    duplicates: 0,
    reviewNeeded: 0,
    errors: 0,
  };

  for (const place of places) {
    const name = place.displayName?.text?.trim();
    if (!name) {
      summary.errors++;
      continue;
    }

    const dedup = await checkBusinessDuplicate(supabase, user.id, {
      name,
      website: place.websiteUri ?? null,
      phone: place.nationalPhoneNumber ?? null,
      google_place_id: place.id,
      city: context.city,
      state: context.state ?? null,
    });

    if (dedup.isDuplicate) {
      summary.duplicates++;
      continue;
    }

    const { error } = await supabase.from('businesses').insert({
      user_id: user.id,
      name,
      category: place.primaryType ?? context.segment,
      city: context.city.trim(),
      state: context.state?.trim() || null,
      country: context.country.trim() || 'BR',
      full_address: place.formattedAddress ?? null,
      latitude: place.location?.latitude ?? null,
      longitude: place.location?.longitude ?? null,
      phone: place.nationalPhoneNumber ?? null,
      normalized_phone: dedup.normalizedPhone,
      website: place.websiteUri ?? null,
      website_domain: dedup.websiteDomain,
      google_place_id: place.id,
      google_maps_url: place.googleMapsUri ?? null,
      data_source: 'google_places',
      data_source_detail: place.id,
      is_duplicate_of: dedup.duplicateOfId,
      review_needed: dedup.reviewNeeded,
    });

    if (error) {
      summary.errors++;
    } else if (dedup.reviewNeeded) {
      summary.reviewNeeded++;
    } else {
      summary.imported++;
    }
  }

  revalidatePath('/leads');
  revalidatePath('/dashboard');
  return { summary, error: null };
}

/**
 * Lists the user's recent search jobs.
 */
export async function getSearchHistory(): Promise<{
  data: SearchJob[] | null;
  error: string | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { data: null, error: 'Não autenticado' };

  const { data, error } = await supabase
    .from('search_jobs')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) return { data: null, error: error.message };
  return { data, error: null };
}
