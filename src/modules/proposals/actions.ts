'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAIProvider } from '@/services/ai/factory';
import {
  ProposalGeneratorOutputSchema,
  CommercialAssistantOutputSchema,
  type CommercialAssistantOutput,
} from './schemas';
import type { SalesProposal } from '@/types';
import type { Database, ProposalStatus } from '@/types/database';

const PROPOSAL_SYSTEM_PROMPT = `Você é um consultor comercial sênior especializado em desenvolvimento web e soluções digitais.
Gere uma proposta comercial estruturada em JSON usando APENAS os dados reais da empresa, análise técnica e catálogo de serviços fornecidos.
Retorne JSON válido com: title, executiveSummary, diagnosedProblems (array { problem, impact, evidence }), proposedServices (array { serviceId?, name, description, deliverables, price }), totalValue, validDays (1-30), nextSteps.`;

const ASSISTANT_SYSTEM_PROMPT = `Você é um assistente comercial estratégico. Analise o contexto do lead, notas, atividades e base de conhecimento do usuário para sugerir o próximo passo prático.
Retorne JSON válido com: situationSummary, nextStepRecommendation ({ action, rationale, urgency }), alerts (array { type, message }), relevantKnowledge (array de strings), suggestedMessage?, crmStageRecommendation?.`;

export async function generateProposalWithAI(params: {
  businessId: string;
  customInstructions?: string;
}): Promise<{ proposal: SalesProposal | null; error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { proposal: null, error: 'Não autenticado' };

  const [bizRes, analysisRes, servicesRes] = await Promise.all([
    supabase
      .from('businesses')
      .select('*')
      .eq('id', params.businessId)
      .eq('user_id', user.id)
      .single(),
    supabase
      .from('website_analyses')
      .select('*')
      .eq('business_id', params.businessId)
      .eq('user_id', user.id)
      .order('analyzed_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('services')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true),
  ]);

  if (bizRes.error || !bizRes.data) {
    return {
      proposal: null,
      error: bizRes.error?.message ?? 'Empresa não encontrada',
    };
  }

  try {
    const ai = createAIProvider();
    const prompt = `Gere uma proposta comercial para a empresa abaixo:\n\n${JSON.stringify(
      {
        empresa: {
          nome: bizRes.data.name,
          categoria: bizRes.data.category,
          cidade: bizRes.data.city,
          website: bizRes.data.website,
          score: bizRes.data.opportunity_score,
        },
        analiseSite: analysisRes.data
          ? {
              status: analysisRes.data.website_status,
              performance: analysisRes.data.performance_score,
              seo: analysisRes.data.seo_score,
              isHttps: analysisRes.data.is_https,
              isResponsive: analysisRes.data.is_responsive,
              hasContactForm: analysisRes.data.has_contact_form,
              hasWhatsappLink: analysisRes.data.has_whatsapp_link,
            }
          : null,
        servicosDisponiveis: (servicesRes.data ?? []).map((s) => ({
          id: s.id,
          nome: s.name,
          descricao: s.description,
          precoBase: s.base_price,
        })),
        instrucoesAdicionais: params.customInstructions ?? '',
      },
      null,
      2
    )}`;

    const aiRes = await ai.completeStructured(
      prompt,
      ProposalGeneratorOutputSchema,
      {
        systemPrompt: PROPOSAL_SYSTEM_PROMPT,
        userId: user.id,
        businessId: params.businessId,
        interactionType: 'proposal_generation',
        temperature: 0.3,
      }
    );

    const out = aiRes.data;
    const validDays = Math.min(30, Math.max(1, out.validDays ?? 15));
    const validUntil = new Date(Date.now() + validDays * 86_400_000)
      .toISOString()
      .slice(0, 10);

    const notesText = [
      `Resumo Executivo:\n${out.executiveSummary}`,
      out.diagnosedProblems.length > 0
        ? `Problemas Diagnosticados:\n${out.diagnosedProblems
            .map((p) => `- ${p.problem}: ${p.impact} (${p.evidence})`)
            .join('\n')}`
        : '',
      `Próximos Passos:\n${out.nextSteps}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    // Critical rule: AI-generated proposals MUST start with approved_by_user = false & status = 'pending_approval'
    const { data: created, error: insertErr } = await supabase
      .from('sales_proposals')
      .insert({
        business_id: params.businessId,
        user_id: user.id,
        title: out.title,
        status: 'pending_approval',
        services: out.proposedServices as unknown[],
        total_value: out.totalValue,
        currency: 'BRL',
        valid_until: validUntil,
        notes: notesText,
        ai_generated: true,
        approved_by_user: false,
      })
      .select()
      .single();

    if (insertErr) return { proposal: null, error: insertErr.message };

    revalidatePath('/proposals');
    revalidatePath(`/leads/${params.businessId}`);
    revalidatePath('/dashboard');

    return { proposal: created, error: null };
  } catch (err) {
    return {
      proposal: null,
      error:
        err instanceof Error ? err.message : 'Erro ao gerar proposta com IA',
    };
  }
}

export async function updateProposal(
  proposalId: string,
  values: {
    title: string;
    total_value: number | null;
    valid_until: string | null;
    notes: string | null;
  }
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Não autenticado' };

  const { error } = await supabase
    .from('sales_proposals')
    .update({
      title: values.title.trim(),
      total_value: values.total_value,
      valid_until: values.valid_until || null,
      notes: values.notes,
    })
    .eq('id', proposalId)
    .eq('user_id', user.id);

  if (error) return { error: error.message };

  revalidatePath(`/proposals/${proposalId}`);
  revalidatePath('/proposals');
  return { error: null };
}

export async function approveProposal(
  proposalId: string
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Não autenticado' };

  const { error } = await supabase
    .from('sales_proposals')
    .update({
      approved_by_user: true,
      approved_at: new Date().toISOString(),
      status: 'approved',
    })
    .eq('id', proposalId)
    .eq('user_id', user.id);

  if (error) return { error: error.message };

  revalidatePath(`/proposals/${proposalId}`);
  revalidatePath('/proposals');
  revalidatePath('/dashboard');
  return { error: null };
}

export async function markProposalSent(
  proposalId: string
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Não autenticado' };

  const { data: proposal, error: fetchErr } = await supabase
    .from('sales_proposals')
    .select('approved_by_user, business_id, total_value, valid_until')
    .eq('id', proposalId)
    .eq('user_id', user.id)
    .single();

  if (fetchErr || !proposal) {
    return { error: fetchErr?.message ?? 'Proposta não encontrada' };
  }

  // Enforce mandatory approval before sending
  if (!proposal.approved_by_user) {
    return {
      error: 'Aprovação obrigatória: aprove a proposta antes de enviá-la.',
    };
  }

  const { error } = await supabase
    .from('sales_proposals')
    .update({
      status: 'sent',
      sent_at: new Date().toISOString(),
    })
    .eq('id', proposalId)
    .eq('user_id', user.id);

  if (error) return { error: error.message };

  await supabase
    .from('businesses')
    .update({ crm_stage: 'proposal_sent' })
    .eq('id', proposal.business_id)
    .eq('user_id', user.id);

  revalidatePath(`/proposals/${proposalId}`);
  revalidatePath('/proposals');
  revalidatePath('/crm');
  revalidatePath('/dashboard');
  return { error: null };
}

export async function updateProposalStatus(
  proposalId: string,
  status: ProposalStatus
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Não autenticado' };

  const patch: Database['public']['Tables']['sales_proposals']['Update'] = { status };
  if (status === 'accepted') patch.accepted_at = new Date().toISOString();
  if (status === 'rejected') patch.rejected_at = new Date().toISOString();

  const { error } = await supabase
    .from('sales_proposals')
    .update(patch)
    .eq('id', proposalId)
    .eq('user_id', user.id);

  if (error) return { error: error.message };

  revalidatePath(`/proposals/${proposalId}`);
  revalidatePath('/proposals');
  revalidatePath('/dashboard');
  return { error: null };
}

export async function consultCommercialAssistant(params: {
  businessId: string;
  question: string;
}): Promise<{ data: CommercialAssistantOutput | null; error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { data: null, error: 'Não autenticado' };

  const [bizRes, notesRes, activitiesRes, knowledgeRes] = await Promise.all([
    supabase
      .from('businesses')
      .select('*')
      .eq('id', params.businessId)
      .eq('user_id', user.id)
      .single(),
    supabase
      .from('lead_notes')
      .select('note_type, content, created_at')
      .eq('business_id', params.businessId)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('activities')
      .select('type, title, is_completed, due_at')
      .eq('business_id', params.businessId)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('ai_knowledge')
      .select('category, title, content')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .limit(8),
  ]);

  if (bizRes.error || !bizRes.data) {
    return {
      data: null,
      error: bizRes.error?.message ?? 'Empresa não encontrada',
    };
  }

  try {
    const ai = createAIProvider();
    const prompt = `Pergunta do usuário: "${params.question}"\n\nContexto:\n${JSON.stringify(
      {
        empresa: {
          nome: bizRes.data.name,
          categoria: bizRes.data.category,
          estagioCrm: bizRes.data.crm_stage,
          score: bizRes.data.opportunity_score,
        },
        notasRecentes: notesRes.data ?? [],
        atividades: activitiesRes.data ?? [],
        baseConhecimento: knowledgeRes.data ?? [],
      },
      null,
      2
    )}`;

    const res = await ai.completeStructured(
      prompt,
      CommercialAssistantOutputSchema,
      {
        systemPrompt: ASSISTANT_SYSTEM_PROMPT,
        userId: user.id,
        businessId: params.businessId,
        interactionType: 'commercial_assistant',
        temperature: 0.3,
      }
    );

    return { data: res.data, error: null };
  } catch (err) {
    return {
      data: null,
      error:
        err instanceof Error
          ? err.message
          : 'Erro ao consultar assistente comercial',
    };
  }
}
