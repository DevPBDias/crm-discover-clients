# Plano de Migração: OpenAI API → Google Gemini API
## LeadHunter AI

**Data:** Julho 2025
**Tarefa:** Implementar o sistema de IA com Google Gemini como provedor exclusivo (não há código OpenAI existente — o projeto ainda não foi implementado)

---

## Contexto e Diagnóstico

### Estado atual do projeto

O projeto LeadHunter AI está **em fase de planejamento** — nenhum código-fonte foi implementado. O repositório contém apenas documentação (`docs/`), template de variáveis de ambiente (`.env.example`) e os artefatos de planejamento (`.agents/`).

| Item | Status |
|---|---|
| Código-fonte (`src/`) | ❌ Não existe |
| `package.json` | ❌ Não existe |
| Implementação de IA | ❌ Não existe |
| Referências à OpenAI em código funcional | **0** (não há código) |

### Auditoria de referências à OpenAI

| Arquivo | Referências | Tipo |
|---|---|---|
| `.env.example` | 2 (`OPENAI_API_KEY`, `OPENAI_DEFAULT_MODEL`) | Configuração — será removida |
| `docs/ai-system.md` | Múltiplas | Documentação de planejamento — será atualizada |
| `docs/architecture.md` | 1 (`OpenAI API` no diagrama) | Documentação — será atualizada |
| `README.md` | 2 (tabela de stack, credenciais) | Documentação — será atualizada |
| **Código funcional** | **0** | Nada a migrar |

**Conclusão:** Não há migração de código a fazer — a task é implementar o sistema de IA diretamente com Gemini, sem jamais criar código OpenAI.

---

## Decisões de Design

### 1. SDK escolhido: `@google/genai`

O SDK `@google/genai` atingiu GA em maio de 2025 e é a biblioteca oficial recomendada pelo Google para o Gemini API. O SDK legado `@google/generative-ai` mencionado na documentação original do projeto está obsoleto. A documentação do projeto será atualizada para refletir isso.

Uso para saídas estruturadas:
```typescript
const response = await ai.models.generateContent({
  model: 'gemini-2.5-flash',
  contents: prompt,
  config: {
    systemInstruction: systemPrompt,
    responseMimeType: 'application/json',
    responseSchema: jsonSchema,  // JSON Schema derivado do Zod
  },
});
```

### 2. Modelo: `gemini-2.5-flash`

Escolhido como modelo único para todos os agentes no plano gratuito:
- Free tier: 500 RPD, 15 RPM, 250.000 TPM
- Adequado para: qualificação de leads em lote, assistente comercial, geração de propostas, sugestão de mensagens
- Substituível via variável `GEMINI_MODEL` sem alterar código

### 3. Variáveis de ambiente

| Variável antiga | Variável nova |
|---|---|
| `AI_PROVIDER=openai` | `AI_PROVIDER=gemini` (ou removida — Gemini é o único provedor) |
| `OPENAI_API_KEY` | `GEMINI_API_KEY` |
| `OPENAI_DEFAULT_MODEL=gpt-4o-mini` | `GEMINI_MODEL=gemini-2.5-flash` |

### 4. Proteção de cota gratuita

Quando a API retornar HTTP 429 (quota esgotada), o sistema captura o erro, retorna ao usuário a mensagem "Cota diária da IA atingida. Aguarde até amanhã para continuar." e **não faz fallback** para nenhum outro provedor.

### 5. Factory simplificado

A factory de provedores de IA não precisa mais suportar múltiplos provedores. O `createAIProvider()` instancia sempre o `GeminiProvider`. As referências ao `AI_PROVIDER` env var e às classes `OpenAIProvider`/`AnthropicProvider` são removidas.

---

## Arquivos a Criar ou Modificar

### Fase 1 — Sprint 1 (Fundação do projeto)
*Executada pelos FEATs 001–005 já planejados*

| Arquivo | Ação |
|---|---|
| `src/` (todo o scaffold) | Criar — Next.js 15, Supabase, auth, shell |

### Fase 2 — Migração Gemini (esta task)

| Arquivo | Ação | Descrição |
|---|---|---|
| `src/services/ai/types.ts` | Criar | Interface `AIProvider`, tipos `CompletionResult`, `StructuredCompletionResult` |
| `src/services/ai/errors.ts` | Criar | `AIQuotaExceededError`, `AIStructuredOutputError`, `AIProviderError` |
| `src/services/ai/providers/gemini.ts` | Criar | `GeminiProvider` usando `@google/genai` |
| `src/services/ai/factory.ts` | Criar | Factory simplificado que instancia apenas `GeminiProvider` |
| `src/services/ai/index.ts` | Criar | Re-exports públicos da camada de IA |
| `src/services/ai/prompts/base.ts` | Criar | `buildBaseSystemPrompt()` |
| `src/modules/lead-intelligence/schemas.ts` | Criar | Schemas Zod dos 4 agentes de IA |
| `src/modules/lead-intelligence/qualifier.ts` | Criar | Agente Lead Qualifier |
| `src/modules/commercial-assistant/assistant.ts` | Criar | Agente Commercial Assistant |
| `src/modules/proposals/generator.ts` | Criar | Agente Proposal Generator |
| `src/modules/whatsapp/message-suggester.ts` | Criar | Agente Message Suggester |
| `.env.example` | Atualizar | Remover OpenAI/Anthropic, adicionar `GEMINI_API_KEY`, `GEMINI_MODEL` |
| `docs/ai-system.md` | Atualizar | Refletir Gemini como provedor único |
| `README.md` | Atualizar | Atualizar tabela de stack e seção de credenciais |

---

## Ordem de Execução

### Pré-requisito: Sprint 1 completo

Os FEATs 001–005 devem estar concluídos antes desta task. A Sprint 1 cria o scaffolding do projeto, instala dependências base e configura TypeScript.

### Fase 2 — Implementação Gemini

**FEAT-G001: Instalar SDK e criar camada de abstração de IA**
1. `npm install @google/genai zod-to-json-schema`
2. Criar `src/services/ai/types.ts` — interface `AIProvider` e tipos
3. Criar `src/services/ai/errors.ts` — erros tipados incluindo `AIQuotaExceededError` para HTTP 429
4. Criar `src/services/ai/providers/gemini.ts` — `GeminiProvider` completo
5. Criar `src/services/ai/factory.ts` — factory Gemini-only
6. Criar `src/services/ai/index.ts` — re-exports

**FEAT-G002: Schemas Zod e agentes de IA**
1. Criar `src/modules/lead-intelligence/schemas.ts` — 4 schemas Zod (Lead Qualifier, Commercial Assistant, Proposal Generator, Message Suggester)
2. Criar `src/modules/lead-intelligence/qualifier.ts`
3. Criar `src/modules/commercial-assistant/assistant.ts`
4. Criar `src/modules/proposals/generator.ts`
5. Criar `src/modules/whatsapp/message-suggester.ts`

**FEAT-G003: Limpeza e atualização de documentação**
1. Atualizar `.env.example` — remover `OPENAI_API_KEY`, `OPENAI_DEFAULT_MODEL`, seção Anthropic; adicionar `GEMINI_API_KEY`, `GEMINI_MODEL`
2. Atualizar `docs/ai-system.md` — Gemini como único provedor, remover exemplos OpenAI/Anthropic
3. Atualizar `README.md` — tabela de stack e seção de credenciais

---

## Estratégias de Migração por Tipo de Chamada

### Geração de texto simples

```typescript
// Gemini via @google/genai
const response = await ai.models.generateContent({
  model: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
  contents: prompt,
  config: { systemInstruction: systemPrompt, temperature: 0.7 },
});
const text = response.text ?? '';
```

### Saída estruturada (JSON mode)

```typescript
// Gemini: responseMimeType + responseSchema
const response = await ai.models.generateContent({
  model: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
  contents: prompt,
  config: {
    systemInstruction: systemPrompt,
    responseMimeType: 'application/json',
    responseSchema: zodToJsonSchema(OutputSchema),
  },
});
const parsed = JSON.parse(response.text ?? '{}');
const validated = OutputSchema.parse(parsed); // lança ZodError se inválido
```

### Proteção de quota (429)

```typescript
// Capturar erro 429 e lançar AIQuotaExceededError
try {
  const response = await ai.models.generateContent({ ... });
} catch (error) {
  if (isQuotaError(error)) {
    throw new AIQuotaExceededError(
      'Cota diária da IA atingida. Aguarde até amanhã para continuar.'
    );
  }
  throw error;
}
```

### Multi-turn (assistente comercial)

```typescript
// Gemini: usar Chat via ai.chats.create() ou montar contents[] manualmente
const response = await ai.models.generateContent({
  model,
  contents: conversationHistory.map(m => ({
    role: m.role,  // 'user' | 'model'
    parts: [{ text: m.content }],
  })),
  config: { systemInstruction, responseMimeType: 'application/json', responseSchema },
});
```

---

## Riscos e Pontos de Atenção

| Risco | Probabilidade | Mitigação |
|---|---|---|
| `zod-to-json-schema` gerar schema incompatível com Gemini API | Média | Testar cada schema individualmente; o Gemini aceita JSON Schema padrão com `type: 'OBJECT'` em maiúsculas |
| Free tier 429 em operações em lote (qualificação de leads) | Alta para volumes > 15/min | Implementar throttle no worker: processar máximo de 10 leads/min com `setTimeout` entre chamadas |
| `response.text` sendo null | Baixa | Sempre checar `response.text ?? ''` antes de `JSON.parse` |
| SDK `@google/genai` v3 requer Node.js 22 | Baixa (Node 22 já é requirement do projeto) | Confirmar versão no `package.json` engines field |
| Schemas Zod com `.describe()` não mapeiam para `description` no JSON Schema por padrão | Média | `zod-to-json-schema` preserva `.describe()` — testar explicitamente |

---

## Resultado Esperado da Auditoria Final

| Métrica | Antes | Depois |
|---|---|---|
| Chamadas OpenAI em código funcional | 0 (projeto não implementado) | 0 |
| Chamadas OpenAI em `.env.example` | 2 | 0 |
| Referências OpenAI em docs (planejamento histórico) | ~10 | Removidas das seções funcionais, mantidas apenas se necessário para auditoria |
| Módulos de IA migrados | N/A | 4 agentes + 1 factory + 1 provider |
| Modelo Gemini configurado | — | `gemini-2.5-flash` (free tier) |
| Variáveis de ambiente necessárias | `GEMINI_API_KEY`, `GEMINI_MODEL` | ✅ |
| Fallback para OpenAI | — | Nenhum |

---

## Variáveis de Ambiente Necessárias

```bash
# Único provedor de IA — Google Gemini
GEMINI_API_KEY=          # Obter em: aistudio.google.com/app/apikey
GEMINI_MODEL=gemini-2.5-flash   # Modelo free tier

# Remover — não serão mais usadas:
# AI_PROVIDER (provedor agora é sempre Gemini)
# OPENAI_API_KEY
# OPENAI_DEFAULT_MODEL
# ANTHROPIC_API_KEY
# ANTHROPIC_DEFAULT_MODEL
# GOOGLE_AI_API_KEY        (substituída por GEMINI_API_KEY)
# GOOGLE_AI_DEFAULT_MODEL  (substituída por GEMINI_MODEL)
```
