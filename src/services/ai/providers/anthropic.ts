import type { ZodSchema } from 'zod';
import { logAIInteraction } from '../logger';
import type {
  AIProvider,
  CompletionOptions,
  CompletionResult,
  StructuredCompletionResult,
} from '../types';

const PRICING_PER_1M: Record<string, { input: number; output: number }> = {
  'claude-3-haiku-20240307': { input: 0.25, output: 1.25 },
  'claude-3-5-sonnet-20241022': { input: 3.0, output: 15.0 },
};

export class AnthropicProvider implements AIProvider {
  readonly providerName = 'anthropic';
  readonly defaultModel: string;
  private readonly apiKey: string;

  constructor(apiKey: string, defaultModel = 'claude-3-haiku-20240307') {
    this.apiKey = apiKey;
    this.defaultModel = defaultModel;
  }

  estimateCost(promptTokens: number, completionTokens: number, model: string): number {
    const rates =
      PRICING_PER_1M[model] ?? { input: 0.25, output: 1.25 };
    return (
      (promptTokens / 1_000_000) * rates.input +
      (completionTokens / 1_000_000) * rates.output
    );
  }

  async complete(
    prompt: string,
    options?: CompletionOptions
  ): Promise<CompletionResult> {
    return this.execute(prompt, options);
  }

  async completeStructured<T>(
    prompt: string,
    schema: ZodSchema<T>,
    options?: CompletionOptions
  ): Promise<StructuredCompletionResult<T>> {
    const structuredSystem = [
      options?.systemPrompt,
      'Responda EXCLUSIVAMENTE com um JSON válido, sem markdown ou texto adicional.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const result = await this.execute(prompt, {
      ...options,
      systemPrompt: structuredSystem,
    });

    const cleaned = result.content
      .replace(/^```json\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsedJson = JSON.parse(cleaned) as unknown;
    const data = schema.parse(parsedJson);
    return { ...result, data };
  }

  private async execute(
    prompt: string,
    options?: CompletionOptions
  ): Promise<CompletionResult> {
    const model = options?.model ?? this.defaultModel;
    const started = Date.now();

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: options?.maxTokens ?? 1500,
        temperature: options?.temperature ?? 0.2,
        system: options?.systemPrompt,
        messages: [{ role: 'user', content: prompt }],
      }),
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
      throw new Error(`Anthropic API error (${response.status}): ${errText}`);
    }

    const json = (await response.json()) as {
      content?: { type: string; text?: string }[];
      usage?: { input_tokens?: number; output_tokens?: number };
    };

    const content =
      json.content?.find((c) => c.type === 'text')?.text ?? '';
    const promptTokens = json.usage?.input_tokens ?? 0;
    const completionTokens = json.usage?.output_tokens ?? 0;
    const totalTokens = promptTokens + completionTokens;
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
  }
}
