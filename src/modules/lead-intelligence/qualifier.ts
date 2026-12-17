import { createAIProvider } from '@/services/ai/factory';
import type { Business, Service, WebsiteAnalysis } from '@/types';
import {
  LeadQualificationOutputSchema,
  type LeadQualificationOutput,
} from './schemas';

const LEAD_QUALIFIER_SYSTEM_PROMPT = `Você é um especialista em análise de oportunidades para desenvolvimento web e marketing digital.
Sua função é avaliar empresas e identificar oportunidades para venda de serviços como: sites, landing pages, e-commerces e soluções web.

Analise os dados fornecidos e retorne uma avaliação estruturada em JSON seguindo exatamente o schema solicitado.

Regras obrigatórias:
- Nunca invente dados que não estão nos dados fornecidos
- Nunca afirme que realizou ações externas (você não acessa a internet)
- Baseie sua avaliação SOMENTE nos dados fornecidos
- Se um dado não está disponível, sinalize como "não disponível" na análise
- Retorne JSON válido com as chaves: totalScore (0-100), opportunityLevel ('low'|'medium'|'high'), scores ({ website: 0-30, seo: 0-10, mobile: 0-10, contact: 0-10, social: 0-10, market: 0-10 }), reasoning, opportunities (array de até 5 objetos { title, description, impact, serviceCategory }), recommendedApproach ({ tone: 'consultative'|'direct'|'educational', openingAngle, keyPainPoints, estimatedValueRange? }), confidence (0-1).`;

export async function qualifyLeadWithAI(params: {
  userId: string;
  business: Business;
  analysis: WebsiteAnalysis | null;
  services: Service[];
  deterministicScore: number;
  deterministicFactors: string[];
}): Promise<{
  output: LeadQualificationOutput;
  model: string;
  provider: string;
  costUsd: number;
}> {
  const ai = createAIProvider();

  const payload = {
    empresa: {
      nome: params.business.name,
      categoria: params.business.category ?? 'não disponível',
      cidade: params.business.city ?? 'não disponível',
      estado: params.business.state ?? 'não disponível',
      website: params.business.website ?? 'não disponível',
      telefone: params.business.phone ?? 'não disponível',
      instagram: params.business.instagram_url ?? 'não disponível',
      facebook: params.business.facebook_url ?? 'não disponível',
    },
    analiseSite: params.analysis
      ? {
          status: params.analysis.website_status,
          httpStatus: params.analysis.http_status,
          isHttps: params.analysis.is_https,
          isResponsive: params.analysis.is_responsive,
          performanceScore: params.analysis.performance_score,
          seoScore: params.analysis.seo_score,
          accessibilityScore: params.analysis.accessibility_score,
          bestPracticesScore: params.analysis.best_practices_score,
          hasContactForm: params.analysis.has_contact_form,
          hasWhatsappLink: params.analysis.has_whatsapp_link,
          hasMetaDescription: params.analysis.has_meta_description,
          technologies: params.analysis.technologies,
        }
      : 'não disponível',
    scoreDeterministico: {
      score: params.deterministicScore,
      fatores: params.deterministicFactors,
    },
    servicosOferecidos: params.services.map((s) => ({
      nome: s.name,
      categoria: s.category,
      precoBase: s.base_price,
    })),
  };

  const prompt = `Avalie o seguinte lead e retorne o JSON estruturado de qualificação:\n\n${JSON.stringify(
    payload,
    null,
    2
  )}`;

  const result = await ai.completeStructured(
    prompt,
    LeadQualificationOutputSchema,
    {
      systemPrompt: LEAD_QUALIFIER_SYSTEM_PROMPT,
      userId: params.userId,
      businessId: params.business.id,
      interactionType: 'lead_qualification',
      temperature: 0.2,
    }
  );

  return {
    output: result.data,
    model: result.model,
    provider: result.provider,
    costUsd: result.costUsd,
  };
}
