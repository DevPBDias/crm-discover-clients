import type { ZodSchema } from 'zod';
import { logAIInteraction } from '../logger';
import type {
  AIProvider,
  CompletionOptions,
  CompletionResult,
  StructuredCompletionResult,
} from '../types';

const PRICING_PER_1M: Record<string, { input: number; output: number }> = {
  'gemini-1.5-flash': { input: 0.075, output: 0.3 },
  'gemini-1.5-pro': { input: 3.5, output: 10.5 },
};

export class GoogleAIProvider implements AIProvider {
  readonly providerName = 'google';
  readonly defaultModel: string;
  private readonly apiKey: string;

  constructor(apiKey: string, defaultModel = 'gemini-1.5-flash') {
    this.apiKey = apiKey;
    this.defaultModel = defaultModel;
  }

  estimateCost(promptTokens: number, completionTokens: number, model: string): number {
    const rates = PRICING_PER_1M[model] ?? { input: 0.075, output: 0.3 };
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

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const body: Record<string, unknown> = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: options?.temperature ?? 0.2,
        maxOutputTokens: options?.maxTokens ?? 1500,
        ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    };

    if (options?.systemPrompt) {
      body.systemInstruction = { parts: [{ text: options.systemPrompt }] };
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
      throw new Error(`Google AI API error (${response.status}): ${errText}`);
    }

    const json = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
        totalTokenCount?: number;
      };
    };

    const content = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const promptTokens = json.usageMetadata?.promptTokenCount ?? 0;
    const completionTokens = json.usageMetadata?.candidatesTokenCount ?? 0;
    const totalTokens =
      json.usageMetadata?.totalTokenCount ?? promptTokens + completionTokens;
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
