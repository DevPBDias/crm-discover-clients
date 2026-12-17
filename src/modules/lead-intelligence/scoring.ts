import type { Business } from '@/types';
import type { OpportunityLevel } from '@/types/database';
import type { WebsiteAnalysisResult } from '@/services/website-analyzer/analyzer';

export interface DeterministicScoreResult {
  score: number;
  level: OpportunityLevel;
  factors: string[];
}

const PREMIUM_CATEGORIES = [
  'saúde',
  'saude',
  'clínica',
  'clinica',
  'odonto',
  'médic',
  'medic',
  'advocacia',
  'advogado',
  'jurídic',
  'juridic',
  'contabil',
  'estética',
  'estetica',
  'arquitetura',
  'engenharia',
];

export function scoreToLevel(score: number): OpportunityLevel {
  if (score >= 80) return 'high';
  if (score >= 50) return 'medium';
  return 'low';
}

/**
 * Deterministic opportunity scoring (0–100) per docs/business-rules.md.
 */
export function calculateDeterministicScore(
  business: Pick<
    Business,
    'website' | 'instagram_url' | 'facebook_url' | 'category' | 'city'
  >,
  analysis: WebsiteAnalysisResult | null,
  targetCity?: string | null
): DeterministicScoreResult {
  let score = 0;
  const factors: string[] = [];

  const hasWebsite = Boolean(business.website?.trim());
  const hasSocial = Boolean(business.instagram_url || business.facebook_url);

  if (!hasWebsite || !analysis || analysis.website_status === 'not_found') {
    score += 30;
    factors.push('Site ausente (+30)');

    if (hasSocial) {
      score += 10;
      factors.push('Redes sociais ativas sem site (+10)');
    }
  } else {
    if (analysis.performance_score !== null) {
      if (analysis.performance_score < 30) {
        score += 20;
        factors.push(`Performance crítica (${analysis.performance_score}/100) (+20)`);
      } else if (analysis.performance_score < 50) {
        score += 10;
        factors.push(`Performance baixa (${analysis.performance_score}/100) (+10)`);
      }
    } else if (analysis.website_status === 'unavailable') {
      score += 20;
      factors.push('Site indisponível (+20)');
    }

    if (!analysis.is_https) {
      score += 5;
      factors.push('Sem HTTPS (+5)');
    }

    if (analysis.is_responsive === false) {
      score += 10;
      factors.push('Sem responsividade mobile (+10)');
    }

    if (analysis.seo_score !== null && analysis.seo_score < 50) {
      score += 10;
      factors.push(`SEO fraco (${analysis.seo_score}/100) (+10)`);
    }

    if (!analysis.has_contact_form) {
      score += 5;
      factors.push('Sem formulário de contato (+5)');
    }

    if (!analysis.has_whatsapp_link) {
      score += 5;
      factors.push('Sem link de WhatsApp (+5)');
    }
  }

  const categoryLower = (business.category ?? '').toLowerCase();
  if (PREMIUM_CATEGORIES.some((kw) => categoryLower.includes(kw))) {
    score += 5;
    factors.push('Segmento premium (+5)');
  }

  if (
    targetCity &&
    business.city &&
    business.city.trim().toLowerCase() === targetCity.trim().toLowerCase()
  ) {
    score += 5;
    factors.push('Localização alvo (+5)');
  }

  const capped = Math.min(100, Math.max(0, score));
  return {
    score: capped,
    level: scoreToLevel(capped),
    factors,
  };
}

/**
 * Combines deterministic score (60%) and AI score (40%) per docs/business-rules.md.
 */
export function mergeOpportunityScores(
  deterministicScore: number,
  aiScore: number
): { finalScore: number; level: OpportunityLevel } {
  const finalScore = Math.min(
    100,
    Math.max(0, Math.round(deterministicScore * 0.6 + aiScore * 0.4))
  );
  return {
    finalScore,
    level: scoreToLevel(finalScore),
  };
}
