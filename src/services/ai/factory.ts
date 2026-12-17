import type { AIProvider } from './types';
import { OpenAIProvider } from './providers/openai';
import { AnthropicProvider } from './providers/anthropic';
import { GoogleAIProvider } from './providers/google';

let _provider: AIProvider | null = null;

export function createAIProvider(): AIProvider {
  if (_provider) return _provider;

  const providerName = process.env.AI_PROVIDER ?? 'openai';

  switch (providerName) {
    case 'openai': {
      const key = process.env.OPENAI_API_KEY;
      if (!key) throw new Error('OPENAI_API_KEY não configurada');
      _provider = new OpenAIProvider(
        key,
        process.env.OPENAI_DEFAULT_MODEL ?? 'gpt-4o-mini'
      );
      break;
    }
    case 'anthropic': {
      const key = process.env.ANTHROPIC_API_KEY;
      if (!key) throw new Error('ANTHROPIC_API_KEY não configurada');
      _provider = new AnthropicProvider(
        key,
        process.env.ANTHROPIC_DEFAULT_MODEL ?? 'claude-3-haiku-20240307'
      );
      break;
    }
    case 'google': {
      const key = process.env.GOOGLE_AI_API_KEY;
      if (!key) throw new Error('GOOGLE_AI_API_KEY não configurada');
      _provider = new GoogleAIProvider(
        key,
        process.env.GOOGLE_AI_DEFAULT_MODEL ?? 'gemini-1.5-flash'
      );
      break;
    }
    default:
      throw new Error(
        `AI_PROVIDER inválido: "${providerName}". Use: openai | anthropic | google`
      );
  }

  return _provider;
}
