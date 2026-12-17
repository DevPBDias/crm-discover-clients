import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { analyzeWebsite } from '@/services/website-analyzer/analyzer';
import { calculateDeterministicScore } from '@/modules/lead-intelligence/scoring';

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

  // Pick up to 5 new businesses not yet analyzed
  const { data: businesses, error } = await supabase
    .from('businesses')
    .select('*')
    .eq('crm_stage', 'new')
    .is('is_duplicate_of', null)
    .order('created_at', { ascending: true })
    .limit(5);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!businesses || businesses.length === 0) {
    return NextResponse.json({ processed: 0 });
  }

  let processed = 0;

  for (const business of businesses) {
    try {
      const analysis = business.website?.trim()
        ? await analyzeWebsite(business.website)
        : null;

      const det = calculateDeterministicScore(business, analysis);

      await supabase.from('website_analyses').insert({
        business_id: business.id,
        user_id: business.user_id,
        url_analyzed: analysis?.url_analyzed ?? 'não disponível',
        http_status: analysis?.http_status ?? null,
        is_https: analysis?.is_https ?? null,
        has_valid_ssl: analysis?.has_valid_ssl ?? null,
        final_url: analysis?.final_url ?? null,
        redirect_chain: analysis ? { chain: analysis.redirect_chain } : null,
        is_responsive: analysis?.is_responsive ?? null,
        performance_score: analysis?.performance_score ?? null,
        seo_score: analysis?.seo_score ?? null,
        accessibility_score: analysis?.accessibility_score ?? null,
        best_practices_score: analysis?.best_practices_score ?? null,
        page_title: analysis?.page_title ?? null,
        meta_description: analysis?.meta_description ?? null,
        has_meta_description: analysis?.has_meta_description ?? null,
        has_og_tags: analysis?.has_og_tags ?? null,
        has_structured_data: analysis?.has_structured_data ?? null,
        has_contact_form: analysis?.has_contact_form ?? null,
        has_whatsapp_link: analysis?.has_whatsapp_link ?? null,
        has_phone_visible: analysis?.has_phone_visible ?? null,
        has_address_visible: analysis?.has_address_visible ?? null,
        technologies: analysis ? { list: analysis.technologies } : null,
        issues: { factors: det.factors },
        website_status: analysis?.website_status ?? 'not_found',
        raw_pagespeed_data: analysis?.raw_pagespeed_data ?? null,
      });

      await supabase
        .from('businesses')
        .update({
          opportunity_score: det.score,
          opportunity_level: det.level,
          crm_stage: 'analyzed',
        })
        .eq('id', business.id);

      processed++;
    } catch {
      // Skip failed business and continue batch
    }
  }

  return NextResponse.json({ processed });
}
