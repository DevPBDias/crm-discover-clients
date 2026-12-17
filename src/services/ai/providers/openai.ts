import type { ZodSchema } from 'zod';
import { logAIInteraction } from '../logger';
import type {
  AIProvider,
  CompletionOptions,
  CompletionResult,
  StructuredCompletionResult,
} from '../types';

const PRICING_PER_1M: Record<string, { input: number; output: number }> = {
  'gpt-4o-mini': { input: 0.15, output: 0.6 },
  'gpt-4o': { input: 5.0, output: 15.0 },
};

export class OpenAIProvider implements AIProvider {
  readonly providerName = 'openai';
  readonly defaultModel: string;
  private readonly apiKey: string;

  constructor(apiKey: string, defaultModel = 'gpt-4o-mini') {
    this.apiKey = apiKey;
    this.defaultModel = defaultModel;
  }

  estimateCost(promptTokens: number, completionTokens: number, model: string): number {
    const rates = PRICING_PER_1M[model] ?? { input: 0.15, output: 0.6 };
    return (
      (promptTokens / 1_000_000) * rates.input +
      (completionTokens / 1_000_000) * rates.output
    );
  }

  async complete(
    prompt: string,
    options?: CompletionOptions
  ): Promise<CompletionResult> {
    return this.execute(prompt, false, options);
  }

  async completeStructured<T>(
    prompt: string,
    schema: ZodSchema<T>,
    options?: CompletionOptions
  ): Promise<StructuredCompletionResult<T>> {
    const result = await this.execute(prompt, true, options);
    const parsedJson = JSON.parse(result.content) as unknown;
    const data = schema.parse(parsedJson);
    return { ...result, data };
  }

  private async execute(
    prompt: string,
    jsonMode: boolean,
    options?: CompletionOptions
  ): Promise<CompletionResult> {
    const model = options?.model ?? this.defaultModel;
    const started = Date.now();

    const messages: { role: 'system' | 'user'; content: string }[] = [];
    if (options?.systemPrompt) {
      messages.push({ role: 'system', content: options.systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    const body: Record<string, unknown> = {
      model,
      messages,
      temperature: options?.temperature ?? 0.2,
      max_tokens: options?.maxTokens ?? 1500,
    };

    if (jsonMode) {
      body.response_format = { type: 'json_object' };
    }

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
      });

      const durationMs = Date.now() - started;

      if (!response.ok) {
        const errText = await response.text();
        await logAIInteraction({
          userId: options?.userId,
          businessId: options?.businessId,
          interactionType: options?.interactionType,
          provider: this.providerName,
          model,
          tokensUsed: { prompt: 0, completion: 0, total: 0 },
          costUsd: 0,
          durationMs,
          success: false,
          errorMessage: errText,
        });
        throw new Error(`OpenAI API error (${response.status}): ${errText}`);
      }

      const json = (await response.json()) as {
        choices?: { message?: { content?: string } }[];
        usage?: {
          prompt_tokens?: number;
          completion_tokens?: number;
          total_tokens?: number;
        };
      };

      const content = json.choices?.[0]?.message?.content ?? '';
      const promptTokens = json.usage?.prompt_tokens ?? 0;
      const completionTokens = json.usage?.completion_tokens ?? 0;
      const totalTokens = json.usage?.total_tokens ?? promptTokens + completionTokens;
      const costUsd = this.estimateCost(promptTokens, completionTokens, model);

      await logAIInteraction({
        userId: options?.userId,
        businessId: options?.businessId,
        interactionType: options?.interactionType,
        provider: this.providerName,
        model,
        tokensUsed: {
          prompt: promptTokens,
          completion: completionTokens,
          total: totalTokens,
        },
        costUsd,
        durationMs,
        success: true,
      });

      return {
        content,
        tokensUsed: {
          prompt: promptTokens,
          completion: completionTokens,
          total: totalTokens,
        },
        costUsd,
        model,
        provider: this.providerName,
        durationMs,
      };
    } catch (err) {
      throw err;
    }
  }
}
