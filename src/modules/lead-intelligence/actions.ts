'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { analyzeWebsite } from '@/services/website-analyzer/analyzer';
import { SSRFError } from '@/lib/security/ssrf-guard';
import {
  calculateDeterministicScore,
  mergeOpportunityScores,
} from './scoring';
import { qualifyLeadWithAI } from './qualifier';
import type { WebsiteAnalysis } from '@/types';

export async function analyzeBusinessAction(businessId: string): Promise<{
  analysis: WebsiteAnalysis | null;
  score: number | null;
  error: string | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { analysis: null, score: null, error: 'Não autenticado' };

  const { data: business, error: bizErr } = await supabase
    .from('businesses')
    .select('*')
    .eq('id', businessId)
    .eq('user_id', user.id)
    .single();

  if (bizErr || !business) {
    return {
      analysis: null,
      score: null,
      error: bizErr?.message ?? 'Empresa não encontrada',
    };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('city')
    .eq('id', user.id)
    .maybeSingle();

  let insertedAnalysis: WebsiteAnalysis | null = null;
  let detResult = calculateDeterministicScore(business, null, profile?.city);

  if (business.website?.trim()) {
    try {
      const result = await analyzeWebsite(business.website);
      detResult = calculateDeterministicScore(business, result, profile?.city);

      const { data: saved, error: insertErr } = await supabase
        .from('website_analyses')
        .insert({
          business_id: business.id,
          user_id: user.id,
          url_analyzed: result.url_analyzed,
          http_status: result.http_status,
          is_https: result.is_https,
          has_valid_ssl: result.has_valid_ssl,
          final_url: result.final_url,
          redirect_chain: { chain: result.redirect_chain },
          is_responsive: result.is_responsive,
          performance_score: result.performance_score,
          seo_score: result.seo_score,
          accessibility_score: result.accessibility_score,
          best_practices_score: result.best_practices_score,
          page_title: result.page_title,
          meta_description: result.meta_description,
          has_meta_description: result.has_meta_description,
          has_og_tags: result.has_og_tags,
          has_structured_data: result.has_structured_data,
          has_contact_form: result.has_contact_form,
          has_whatsapp_link: result.has_whatsapp_link,
          has_phone_visible: result.has_phone_visible,
          has_address_visible: result.has_address_visible,
          technologies: { list: result.technologies },
          issues: { factors: detResult.factors },
          website_status: result.website_status,
          raw_pagespeed_data: result.raw_pagespeed_data,
        })
        .select()
        .single();

      if (insertErr) {
        return { analysis: null, score: null, error: insertErr.message };
      }
      insertedAnalysis = saved;
    } catch (err) {
      if (err instanceof SSRFError) {
        return { analysis: null, score: null, error: err.message };
      }
      return {
        analysis: null,
        score: null,
        error: err instanceof Error ? err.message : 'Erro ao analisar website',
      };
    }
  } else {
    const { data: saved, error: insertErr } = await supabase
      .from('website_analyses')
      .insert({
        business_id: business.id,
        user_id: user.id,
        url_analyzed: 'não disponível',
        website_status: 'not_found',
        issues: { factors: detResult.factors },
      })
      .select()
      .single();

    if (insertErr) {
      return { analysis: null, score: null, error: insertErr.message };
    }
    insertedAnalysis = saved;
  }

  const nextStage = business.crm_stage === 'new' ? 'analyzed' : business.crm_stage;

  await supabase
    .from('businesses')
    .update({
      opportunity_score: detResult.score,
      opportunity_level: detResult.level,
      crm_stage: nextStage,
    })
    .eq('id', business.id)
    .eq('user_id', user.id);

  revalidatePath(`/leads/${businessId}`);
  revalidatePath('/leads');
  revalidatePath('/dashboard');

  return {
    analysis: insertedAnalysis,
    score: detResult.score,
    error: null,
  };
}

export async function qualifyBusinessWithAIAction(businessId: string): Promise<{
  error: string | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Não autenticado' };

  const [bizRes, analysisRes, servicesRes, profileRes] = await Promise.all([
    supabase
      .from('businesses')
      .select('*')
      .eq('id', businessId)
      .eq('user_id', user.id)
      .single(),
    supabase
      .from('website_analyses')
      .select('*')
      .eq('business_id', businessId)
      .eq('user_id', user.id)
      .order('analyzed_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('services')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true),
    supabase.from('profiles').select('city').eq('id', user.id).maybeSingle(),
  ]);

  if (bizRes.error || !bizRes.data) {
    return { error: bizRes.error?.message ?? 'Empresa não encontrada' };
  }

  const business = bizRes.data;
  const latestAnalysis = analysisRes.data;

  const det = calculateDeterministicScore(
    business,
    latestAnalysis
      ? {
          url_analyzed: latestAnalysis.url_analyzed,
          http_status: latestAnalysis.http_status,
          is_https: Boolean(latestAnalysis.is_https),
          has_valid_ssl: Boolean(latestAnalysis.has_valid_ssl),
          final_url: latestAnalysis.final_url,
          redirect_chain: [],
          is_responsive: latestAnalysis.is_responsive,
          performance_score: latestAnalysis.performance_score,
          seo_score: latestAnalysis.seo_score,
          accessibility_score: latestAnalysis.accessibility_score,
          best_practices_score: latestAnalysis.best_practices_score,
          page_title: latestAnalysis.page_title,
          meta_description: latestAnalysis.meta_description,
          has_meta_description: Boolean(latestAnalysis.has_meta_description),
          has_og_tags: Boolean(latestAnalysis.has_og_tags),
          has_structured_data: Boolean(latestAnalysis.has_structured_data),
          has_contact_form: Boolean(latestAnalysis.has_contact_form),
          has_whatsapp_link: Boolean(latestAnalysis.has_whatsapp_link),
          has_phone_visible: Boolean(latestAnalysis.has_phone_visible),
          has_address_visible: Boolean(latestAnalysis.has_address_visible),
          technologies: [],
          website_status: latestAnalysis.website_status,
          raw_pagespeed_data: latestAnalysis.raw_pagespeed_data,
        }
      : null,
    profileRes.data?.city
  );

  try {
    const aiResult = await qualifyLeadWithAI({
      userId: user.id,
      business,
      analysis: latestAnalysis,
      services: servicesRes.data ?? [],
      deterministicScore: det.score,
      deterministicFactors: det.factors,
    });

    const merged = mergeOpportunityScores(det.score, aiResult.output.totalScore);

    if (latestAnalysis) {
      await supabase
        .from('website_analyses')
        .update({
          opportunities: aiResult.output as unknown as Record<string, unknown>,
        })
        .eq('id', latestAnalysis.id)
        .eq('user_id', user.id);
    }

    await supabase
      .from('businesses')
      .update({
        opportunity_score: merged.finalScore,
        opportunity_level: merged.level,
        crm_stage:
          business.crm_stage === 'new' || business.crm_stage === 'analyzed'
            ? merged.finalScore >= 50
              ? 'qualified'
              : 'analyzed'
            : business.crm_stage,
      })
      .eq('id', business.id)
      .eq('user_id', user.id);

    revalidatePath(`/leads/${businessId}`);
    revalidatePath('/leads');
    revalidatePath('/dashboard');

    return { error: null };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : 'Erro ao qualificar lead com IA',
    };
  }
}
