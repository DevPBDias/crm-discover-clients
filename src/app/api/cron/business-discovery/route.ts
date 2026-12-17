import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { searchPlacesByText } from '@/services/google-places/client';
import { checkBusinessDuplicate } from '@/modules/leads/deduplication';

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get('authorization');
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json(
      { error: 'Supabase service role credentials not configured' },
      { status: 500 }
    );
  }

  const supabase = createSupabaseAdmin<Database>(supabaseUrl, serviceRoleKey);

  // Fetch up to 5 pending jobs
  const { data: pendingJobs, error: fetchError } = await supabase
    .from('search_jobs')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(5);

  if (fetchError) {
    return NextResponse.json({ error: fetchError.message }, { status: 500 });
  }

  if (!pendingJobs || pendingJobs.length === 0) {
    return NextResponse.json({ processed: 0 });
  }

  let processed = 0;

  for (const job of pendingJobs) {
    await supabase
      .from('search_jobs')
      .update({
        status: 'running',
        started_at: new Date().toISOString(),
        attempt_count: job.attempt_count + 1,
      })
      .eq('id', job.id);

    try {
      const locationParts = [job.city, job.state].filter(Boolean).join(', ');
      const queryParts = [job.segment, job.keyword].filter(Boolean).join(' ');
      const textQuery = `${queryParts} em ${locationParts}`;

      const response = await searchPlacesByText({
        textQuery,
        maxResultCount: Math.min(job.max_results, 20),
        languageCode: 'pt-BR',
        regionCode: job.country.toUpperCase(),
      });

      let savedCount = 0;

      for (const place of response.places) {
        const name = place.displayName?.text?.trim();
        if (!name) continue;

        const dedup = await checkBusinessDuplicate(supabase, job.user_id, {
          name,
          website: place.websiteUri ?? null,
          phone: place.nationalPhoneNumber ?? null,
          google_place_id: place.id,
          city: job.city,
          state: job.state,
        });

        if (dedup.isDuplicate) continue;

        const { error: insertErr } = await supabase.from('businesses').insert({
          user_id: job.user_id,
          name,
          category: place.primaryType ?? job.segment,
          city: job.city,
          state: job.state,
          country: job.country,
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

        if (!insertErr) savedCount++;
      }

      await supabase
        .from('search_jobs')
        .update({
          status: 'completed',
          results_count: savedCount,
          completed_at: new Date().toISOString(),
        })
        .eq('id', job.id);

      processed++;
    } catch (err) {
      await supabase
        .from('search_jobs')
        .update({
          status: 'failed',
          error_message: err instanceof Error ? err.message : 'Unknown error',
          completed_at: new Date().toISOString(),
        })
        .eq('id', job.id);
    }
  }

  return NextResponse.json({ processed });
}
