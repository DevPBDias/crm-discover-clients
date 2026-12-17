import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { qualifyLeadWithAI } from '@/modules/lead-intelligence/qualifier';
import {
  calculateDeterministicScore,
  mergeOpportunityScores,
} from '@/modules/lead-intelligence/scoring';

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

  // Pick up to 5 analyzed businesses waiting for AI qualification
  const { data: businesses, error } = await supabase
    .from('businesses')
    .select('*')
    .eq('crm_stage', 'analyzed')
    .is('is_duplicate_of', null)
    .order('updated_at', { ascending: true })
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
      const [analysisRes, servicesRes] = await Promise.all([
        supabase
          .from('website_analyses')
          .select('*')
          .eq('business_id', business.id)
          .order('analyzed_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('services')
          .select('*')
          .eq('user_id', business.user_id)
          .eq('is_active', true),
      ]);

      const latestAnalysis = analysisRes.data;
      const det = calculateDeterministicScore(business, null);

      const aiResult = await qualifyLeadWithAI({
        userId: business.user_id,
        business,
        analysis: latestAnalysis,
        services: servicesRes.data ?? [],
        deterministicScore: business.opportunity_score ?? det.score,
        deterministicFactors: det.factors,
      });

      const merged = mergeOpportunityScores(
        business.opportunity_score ?? det.score,
        aiResult.output.totalScore
      );

      if (latestAnalysis) {
        await supabase
          .from('website_analyses')
          .update({
            opportunities: aiResult.output as unknown as Record<string, unknown>,
          })
          .eq('id', latestAnalysis.id);
      }

      await supabase
        .from('businesses')
        .update({
          opportunity_score: merged.finalScore,
          opportunity_level: merged.level,
          crm_stage: merged.finalScore >= 50 ? 'qualified' : 'analyzed',
        })
        .eq('id', business.id);

      processed++;
    } catch {
      // Continue batch
    }
  }

  return NextResponse.json({ processed });
}
