import type { ZodSchema } from 'zod';
import type { AiInteractionType } from '@/types/database';

export type AIInteractionType = AiInteractionType;

export interface CompletionOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
  userId?: string;
  businessId?: string;
  interactionType?: AIInteractionType;
}

export interface TokenUsage {
  prompt: number;
  completion: number;
  total: number;
}

export interface CompletionResult {
  content: string;
  tokensUsed: TokenUsage;
  costUsd: number;
  model: string;
  provider: string;
  durationMs: number;
}

export interface StructuredCompletionResult<T> extends CompletionResult {
  data: T;
}

export interface AIProvider {
  readonly providerName: string;
  readonly defaultModel: string;

  complete(prompt: string, options?: CompletionOptions): Promise<CompletionResult>;

  completeStructured<T>(
    prompt: string,
    schema: ZodSchema<T>,
    options?: CompletionOptions
  ): Promise<StructuredCompletionResult<T>>;

  estimateCost(promptTokens: number, completionTokens: number, model: string): number;
}
