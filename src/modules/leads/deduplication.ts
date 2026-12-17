import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import {
  normalizeDomain,
  normalizePhone,
  normalizeText,
} from '@/lib/utils/normalizers';

export type DeduplicationMatchType =
  | 'domain'
  | 'phone'
  | 'place_id'
  | 'name_similarity_high'
  | 'name_similarity_suspect'
  | 'none';

export interface DeduplicationCandidate {
  name: string;
  website?: string | null;
  phone?: string | null;
  google_place_id?: string | null;
  city?: string | null;
  state?: string | null;
}

export interface DeduplicationResult {
  isDuplicate: boolean;
  reviewNeeded: boolean;
  duplicateOfId: string | null;
  matchType: DeduplicationMatchType;
  similarityScore: number | null;
  websiteDomain: string | null;
  normalizedPhone: string | null;
}

/**
 * Generates padded trigrams similar to PostgreSQL `pg_trgm`
 * ("  abc", " abc", ...).
 */
function buildTrigrams(input: string): Set<string> {
  const normalized = `  ${normalizeText(input)} `;
  const trigrams = new Set<string>();
  for (let i = 0; i <= normalized.length - 3; i++) {
    trigrams.add(normalized.slice(i, i + 3));
  }
  return trigrams;
}

/**
 * Computes pg_trgm-style similarity in [0, 1] between two strings.
 */
export function trigramSimilarity(a: string, b: string): number {
  const setA = buildTrigrams(a);
  const setB = buildTrigrams(b);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const gram of setA) {
    if (setB.has(gram)) intersection++;
  }

  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * 4-step deduplication algorithm (docs/business-rules.md):
 * 1. Exact match by normalized website_domain
 * 2. Exact match by normalized_phone
 * 3. Exact match by google_place_id
 * 4. Name similarity in the same city + state (>= 0.90 auto-confirmed, 0.70-0.89 suspect)
 */
export async function checkBusinessDuplicate(
  supabase: SupabaseClient<Database>,
  userId: string,
  candidate: DeduplicationCandidate,
  excludeBusinessId?: string
): Promise<DeduplicationResult> {
  const websiteDomain = normalizeDomain(candidate.website);
  const normalizedPhone = normalizePhone(candidate.phone);

  // Step 1: Exact match by website_domain
  if (websiteDomain) {
    let query = supabase
      .from('businesses')
      .select('id')
      .eq('user_id', userId)
      .eq('website_domain', websiteDomain)
      .is('is_duplicate_of', null)
      .limit(1);

    if (excludeBusinessId) {
      query = query.neq('id', excludeBusinessId);
    }

    const { data } = await query.maybeSingle();
    if (data) {
      return {
        isDuplicate: true,
        reviewNeeded: false,
        duplicateOfId: data.id,
        matchType: 'domain',
        similarityScore: 1,
        websiteDomain,
        normalizedPhone,
      };
    }
  }

  // Step 2: Exact match by normalized_phone
  if (normalizedPhone) {
    let query = supabase
      .from('businesses')
      .select('id')
      .eq('user_id', userId)
      .eq('normalized_phone', normalizedPhone)
      .is('is_duplicate_of', null)
      .limit(1);

    if (excludeBusinessId) {
      query = query.neq('id', excludeBusinessId);
    }

    const { data } = await query.maybeSingle();
    if (data) {
      return {
        isDuplicate: true,
        reviewNeeded: false,
        duplicateOfId: data.id,
        matchType: 'phone',
        similarityScore: 1,
        websiteDomain,
        normalizedPhone,
      };
    }
  }

  // Step 3: Exact match by google_place_id
  if (candidate.google_place_id) {
    let query = supabase
      .from('businesses')
      .select('id')
      .eq('user_id', userId)
      .eq('google_place_id', candidate.google_place_id)
      .is('is_duplicate_of', null)
      .limit(1);

    if (excludeBusinessId) {
      query = query.neq('id', excludeBusinessId);
    }

    const { data } = await query.maybeSingle();
    if (data) {
      return {
        isDuplicate: true,
        reviewNeeded: false,
        duplicateOfId: data.id,
        matchType: 'place_id',
        similarityScore: 1,
        websiteDomain,
        normalizedPhone,
      };
    }
  }

  // Step 4: Name similarity within same city & state
  if (candidate.city && candidate.state && candidate.name.trim().length > 0) {
    let query = supabase
      .from('businesses')
      .select('id, name')
      .eq('user_id', userId)
      .ilike('city', candidate.city.trim())
      .ilike('state', candidate.state.trim())
      .is('is_duplicate_of', null);

    if (excludeBusinessId) {
      query = query.neq('id', excludeBusinessId);
    }

    const { data: sameCityBusinesses } = await query;

    if (sameCityBusinesses && sameCityBusinesses.length > 0) {
      let bestMatchId: string | null = null;
      let bestScore = 0;

      for (const existing of sameCityBusinesses) {
        const score = trigramSimilarity(candidate.name, existing.name);
        if (score > bestScore) {
          bestScore = score;
          bestMatchId = existing.id;
        }
      }

      if (bestMatchId && bestScore >= 0.9) {
        return {
          isDuplicate: true,
          reviewNeeded: false,
          duplicateOfId: bestMatchId,
          matchType: 'name_similarity_high',
          similarityScore: bestScore,
          websiteDomain,
          normalizedPhone,
        };
      }

      if (bestMatchId && bestScore >= 0.7) {
        return {
          isDuplicate: false,
          reviewNeeded: true,
          duplicateOfId: bestMatchId,
          matchType: 'name_similarity_suspect',
          similarityScore: bestScore,
          websiteDomain,
          normalizedPhone,
        };
      }
    }
  }

  return {
    isDuplicate: false,
    reviewNeeded: false,
    duplicateOfId: null,
    matchType: 'none',
    similarityScore: null,
    websiteDomain,
    normalizedPhone,
  };
}
