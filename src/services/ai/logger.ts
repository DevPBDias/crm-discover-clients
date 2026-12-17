import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import type { AIInteractionType, TokenUsage } from './types';

export interface LogAIInteractionParams {
  userId?: string;
  businessId?: string;
  interactionType?: AIInteractionType;
  provider: string;
  model: string;
  tokensUsed: TokenUsage;
  costUsd: number;
  durationMs: number;
  success: boolean;
  errorMessage?: string;
  inputData?: Record<string, unknown>;
  outputData?: Record<string, unknown>;
}

/**
 * Logs every AI call to `ai_interactions` and warns if daily cost exceeds `AI_DAILY_COST_ALERT_USD`.
 */
export async function logAIInteraction(
  params: LogAIInteractionParams
): Promise<void> {
  if (!params.userId) return;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) return;

  try {
    const admin = createSupabaseAdmin<Database>(supabaseUrl, serviceRoleKey);

    await admin.from('ai_interactions').insert({
      user_id: params.userId,
      business_id: params.businessId ?? null,
      interaction_type: params.interactionType ?? 'lead_qualification',
      provider: params.provider,
      model: params.model,
      prompt_tokens: params.tokensUsed.prompt,
      completion_tokens: params.tokensUsed.completion,
      total_tokens: params.tokensUsed.total,
      cost_usd: params.costUsd,
      duration_ms: params.durationMs,
      success: params.success,
      error_message: params.errorMessage ?? null,
      input_data: params.inputData ?? null,
      output_data: params.outputData ?? null,
    });

    const alertLimit = Number(process.env.AI_DAILY_COST_ALERT_USD);
    if (Number.isFinite(alertLimit) && alertLimit > 0) {
      const startOfDay = new Date();
      startOfDay.setUTCHours(0, 0, 0, 0);

      const { data: todayRows } = await admin
        .from('ai_interactions')
        .select('cost_usd')
        .eq('user_id', params.userId)
        .gte('created_at', startOfDay.toISOString());

      const totalToday = (todayRows ?? []).reduce(
        (sum, row) => sum + Number(row.cost_usd ?? 0),
        0
      );

      if (totalToday > alertLimit) {
        console.warn(
          `[AI Cost Alert] User ${params.userId} exceeded AI_DAILY_COST_ALERT_USD ($${alertLimit}): $${totalToday.toFixed(4)}`
        );
      }
    }
  } catch (err) {
    console.error('[AI Logger] Failed to log ai_interaction:', err);
  }
}
