# Arquitetura — LeadHunter AI

## Diagrama Geral

```mermaid
graph TB
    subgraph Cliente["Browser / Cliente"]
        UI[Next.js App Router<br/>React 19 + TypeScript]
        TQ[TanStack Query<br/>Cache do cliente]
    end

    subgraph Vercel["Vercel (Edge + Node.js)"]
        SA[Server Actions<br/>Mutações do servidor]
        RH[Route Handlers<br/>API REST]
        WH[Webhook Handler<br/>/api/webhooks/whatsapp]
        MW[Middleware<br/>Auth Guard + Rate Limit]
    end

    subgraph Supabase["Supabase Cloud"]
        AUTH[Supabase Auth<br/>magic link + OAuth]
        DB[(PostgreSQL 15<br/>+ RLS)]
        RT[Realtime<br/>WebSockets]
        ST[Storage<br/>Propostas PDF]
        Q[pgmq<br/>Filas de jobs]
    end

    subgraph Jobs["Workers Assíncronos (pg_cron + pgmq)"]
        JD[business-discovery<br/>worker]
        JA[website-analysis<br/>worker]
        JQ[ai-qualification<br/>worker]
        JM[message-processing<br/>worker]
        JP[proposal-generation<br/>worker]
    end

    subgraph Externas["APIs Externas"]
        GP[Google Places API<br/>Text Search + Details]
        PS[PageSpeed Insights<br/>API]
        WA[WhatsApp Business<br/>Cloud API - Meta]
        AI_OAI[OpenAI API]
        AI_ANT[Anthropic API]
        AI_GOO[Google AI API]
    end

    UI --> SA
    UI --> RH
    UI <--> TQ
    TQ <--> RH
    SA <--> DB
    RH <--> DB
    RH <--> Q
    WH --> Q
    MW --> AUTH
    DB --> RT
    RT --> UI
    Q --> JD
    Q --> JA
    Q --> JQ
    Q --> JM
    Q --> JP
    JD --> GP
    JA --> PS
    JQ --> AI_OAI
    JQ --> AI_ANT
    JQ --> AI_GOO
    JM --> WA
    WA --> WH
```

---

## Decisões Arquiteturais

### Por que Next.js 15 com App Router

O App Router permite colocar Server Components, Server Actions e Route Handlers no mesmo projeto, eliminando a necessidade de um backend separado no MVP. Server Components reduzem o JavaScript enviado ao cliente. Server Actions simplificam mutações sem precisar criar endpoints REST para cada operação de formulário. O App Router também suporta streaming de UI com Suspense, o que melhora a percepção de performance em operações lentas como qualificação por IA.

A decisão contra um backend separado (Express, Fastify, NestJS) foi tomada por: menor complexidade operacional, deploy unificado na Vercel, e o volume de tráfego do MVP não justifica a separação. A arquitetura modular em `src/modules/` e `src/services/` garante que a lógica de negócio não esteja acoplada ao Next.js, facilitando extração futura se necessário.

### Por que Supabase

Supabase entrega PostgreSQL com RLS, Auth, Storage, Realtime e pgmq em um único serviço gerenciado. Para um MVP solo, isso elimina a necessidade de configurar Redis, gerenciar tokens JWT manualmente, configurar WebSockets e implementar filas. O custo do plano Free/Pro é compatível com o volume esperado.

A decisão contra Firebase foi pela preferência por SQL, tipos definidos, migrações versionadas e controle total do schema. A decisão contra PlanetScale/Neon foi pela integração nativa com Auth e Realtime que o Supabase oferece.

### Por que abstração de IA

Diferentes tarefas têm diferentes requisitos de custo vs. qualidade. Qualificação de leads pode usar um modelo barato (gpt-4o-mini, ~$0.15/1M tokens de entrada). O assistente comercial em tempo real precisa de qualidade maior (gpt-4o, claude-3-5-sonnet). Manter o provedor configurável via `AI_PROVIDER` permite trocar sem alterar o código da aplicação. Também protege contra lock-in e permite comparar custos entre provedores ao longo do tempo.

---

## Padrões Adotados

### Módulos por Domínio

Cada funcionalidade do produto tem seu módulo em `src/modules/`. Um módulo contém:

- `types.ts` — tipos TypeScript específicos do domínio
- `schema.ts` — schemas Zod para validação
- `service.ts` — funções de negócio (sem dependência de HTTP ou UI)
- `queries.ts` — queries ao banco via Supabase client
- `actions.ts` — Server Actions que chamam o service

Componentes e páginas importam do módulo, nunca acessam o banco diretamente.

### Serviços Isolados

Cada integração externa tem seu cliente em `src/services/`. O cliente encapsula a chave de API, o retry, o tratamento de erro e o mapeamento de resposta. Nenhuma parte da aplicação faz `fetch` diretamente para uma API externa — sempre passa pelo serviço.

Isso garante que ao mudar uma API (ex: versão do WhatsApp), a alteração fica em um único arquivo.

### Jobs Assíncronos

Operações que levam mais de 2–3 segundos não são executadas no request/response HTTP. Elas são enfileiradas via pgmq e processadas por workers que rodam via pg_cron ou endpoints chamados por cron no Vercel.

Fluxo padrão de um job:
1. API Handler ou Server Action cria o job no banco e enfileira em pgmq
2. Responde ao cliente com `{ jobId, status: 'pending' }`
3. Worker (pg_cron a cada 30s ou endpoint cron Vercel) faz dequeue, processa, atualiza status
4. Cliente faz polling ou recebe notificação via Supabase Realtime

---

## Fluxo de Dados Principal

```mermaid
sequenceDiagram
    participant U as Usuário
    participant FE as Frontend
    participant API as Route Handler
    participant Q as pgmq
    participant W as Worker
    participant GP as Google Places
    participant PS as PageSpeed
    participant AI as AI Provider
    participant DB as PostgreSQL

    U->>FE: Preenche formulário de prospecção
    FE->>API: POST /api/prospecting/search
    API->>DB: INSERT search_jobs (status: pending)
    API->>Q: enqueue('business-discovery', jobId)
    API-->>FE: { jobId, status: 'pending' }

    Note over W,GP: Worker executa (pg_cron 30s)
    W->>Q: dequeue('business-discovery')
    W->>GP: Text Search (segmento + cidade)
    GP-->>W: Lista de lugares (Place ID + nome)
    W->>DB: INSERT businesses (deduplicação)
    W->>Q: enqueue('website-analysis', businessId[])
    W->>DB: UPDATE search_jobs (status: completed)

    Note over W,PS: Worker de análise
    W->>Q: dequeue('website-analysis')
    W->>PS: GET pagespeedonline/v5 (url)
    PS-->>W: Scores + métricas
    W->>DB: INSERT website_analyses

    Note over W,AI: Worker de qualificação
    W->>Q: dequeue('ai-qualification')
    W->>AI: Prompt com dados da empresa + análise
    AI-->>W: JSON estruturado (score, reasoning)
    W->>DB: INSERT lead_scores
    W->>DB: UPDATE businesses (opportunity_score, crm_stage)

    FE->>DB: Realtime subscription (businesses)
    DB-->>FE: Notificação de atualização
    FE-->>U: Lista atualizada com scores
```

---

## Estratégia de Filas Assíncronas com pgmq

### Por que pgmq e não Redis/BullMQ

pgmq roda dentro do PostgreSQL, eliminando a necessidade de um serviço Redis separado. No ambiente serverless da Vercel, conexões ao banco são gerenciadas via pgbouncer de qualquer forma. A desvantagem é menor throughput que Redis, mas o volume do MVP (dezenas de jobs por hora) está muito abaixo dos limites do pgmq.

### Estrutura de uma fila

```sql
-- Criar fila
SELECT pgmq.create('business_discovery');

-- Enfileirar job
SELECT pgmq.send('business_discovery', '{"jobId": "uuid", "searchId": "uuid"}');

-- Dequeue (retorna e bloqueia por 30s)
SELECT * FROM pgmq.read('business_discovery', 30, 10);

-- Confirmar processamento
SELECT pgmq.delete('business_discovery', msg_id);

-- Em caso de falha: não confirmar, mensagem volta após timeout
```

### Estados de um job

```
pending → running → completed
                 ↘ failed (retry até 3x)
                        ↘ dead_letter (revisão manual)
```

### Retry Policy

Cada worker registra a tentativa em `search_jobs.error_message`. Após 3 falhas consecutivas, o job é marcado como `failed` permanentemente e uma notificação aparece no dashboard para revisão manual. O campo `attempt_count` em cada tabela de job rastreia as tentativas.

### Dead Letter Queue

Jobs que falharam 3 vezes ficam visíveis na tela de Configurações > Jobs com status `dead_letter`. O usuário pode reprocessar manualmente ou descartar.

### Filas do sistema

| Fila | Produtor | Consumidor | SLA esperado |
|---|---|---|---|
| `business_discovery` | POST /api/prospecting/search | jobs/business-discovery | < 5 min |
| `website_analysis` | business-discovery worker | jobs/website-analysis | < 10 min |
| `ai_qualification` | website-analysis worker | jobs/ai-qualification | < 15 min |
| `message_processing` | POST /api/webhooks/whatsapp | jobs/message-processing | < 5s |
| `proposal_generation` | Server Action | jobs/proposal-generation | < 2 min |

---

## Camada de Abstração de IA

### Interface AIProvider

```typescript
// src/services/ai/types.ts

interface CompletionOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
}

interface CompletionResult {
  content: string;
  tokensUsed: { prompt: number; completion: number; total: number };
  costUsd: number;
  model: string;
  provider: string;
}

interface AIProvider {
  complete(prompt: string, options?: CompletionOptions): Promise<CompletionResult>;
  completeStructured<T>(
    prompt: string,
    schema: ZodSchema<T>,
    options?: CompletionOptions
  ): Promise<CompletionResult & { data: T }>;
  estimateCost(promptTokens: number, completionTokens: number, model: string): number;
}
```

### Factory de Provedores

```typescript
// src/services/ai/factory.ts

export function createAIProvider(): AIProvider {
  const provider = process.env.AI_PROVIDER ?? 'openai';

  switch (provider) {
    case 'openai':     return new OpenAIProvider();
    case 'anthropic':  return new AnthropicProvider();
    case 'google':     return new GoogleAIProvider();
    default: throw new Error(`AI_PROVIDER inválido: ${provider}`);
  }
}
```

### Registro Automático de Uso

Cada chamada ao `AIProvider` registra automaticamente em `ai_interactions`:
- provider, model, tokens (prompt + completion + total)
- custo calculado (baseado na tabela de preços por modelo)
- input_data e output_data (para auditoria)
- duration_ms
- success / error_message

---

## Estratégia de Cache

### TanStack Query no Cliente

Usado para dados que mudam com frequência ou que precisam de polling:
- Lista de empresas/leads (invalidada após mutações)
- Status de jobs de prospecção (polling a cada 5s enquanto `status: running`)
- Conversas e mensagens (invalidadas em Realtime)
- Métricas do dashboard (revalidadas a cada 60s)

Configuração padrão: `staleTime: 30_000`, `gcTime: 300_000`.

### Next.js Cache no Servidor

Server Components usam `unstable_cache` ou `fetch` com `cache: 'force-cache'` para dados que mudam raramente:
- Catálogo de serviços do usuário
- Base de conhecimento de IA
- Configurações de integração

Tags de cache são invalidadas via `revalidateTag()` quando o dado muda.

### Supabase Realtime

Subscriptions WebSocket para:
- Novas mensagens em conversas abertas
- Atualização de status de jobs de prospecção
- Notificações de follow-up

---

## Separação Frontend / Backend

### Quando usar Server Actions

- Mutações em formulários (criar empresa, salvar nota, atualizar estágio CRM)
- Operações que precisam da `service_role` key do Supabase
- Validações que não podem ser contornadas pelo cliente

### Quando usar Route Handlers

- Endpoints que recebem webhooks externos (WhatsApp, Supabase Auth hooks)
- Respostas que não são HTML/JSON de formulário (download de PDF de proposta)
- Endpoints chamados por workers externos ou cron jobs da Vercel
- Quando o cliente precisa de controle granular sobre status HTTP e headers

### Quando usar Client Components

- Formulários com validação interativa em tempo real
- Drag-and-drop do Kanban
- Interface de chat (atualização em tempo real)
- Gráficos interativos com Recharts
- Componentes com estado local complexo (modais, drawers)

---

## Considerações para Evolução para SaaS

A arquitetura atual já prepara a base para multiusuário sem implementar cobrança ou convites no MVP.

### O que já está feito

- `user_id UUID REFERENCES profiles(id)` em todas as tabelas com dados de negócio
- RLS policies com `auth.uid() = user_id` em todas as tabelas
- Nenhum dado de um usuário está acessível para outro

### O que precisará ser adicionado na evolução SaaS

**Organizações (tenant)**
```sql
-- Novo conceito: organizations
CREATE TABLE organizations (id UUID PRIMARY KEY, name TEXT, plan TEXT, ...);
CREATE TABLE org_members (org_id UUID, user_id UUID, role TEXT, ...);
-- Adicionar org_id nas tabelas principais
-- Atualizar RLS para: auth.uid() IN (SELECT user_id FROM org_members WHERE org_id = businesses.org_id)
```

**Billing**
- Integração Stripe com webhooks para atualizar `organizations.plan`
- Feature flags por plano (ex: módulo WhatsApp somente em planos pagos)
- Limites por plano (máximo de empresas, chamadas de IA por mês)

**Isolamento de recursos**
- Cada org com suas próprias configurações de integração em `integration_settings`
- Storage bucket separado por org
- Rate limiting por org

**Subdomain routing**
- Middleware para resolver `org.app.com` → organizationId
- Ou modelo com path `/org/[slug]/dashboard`

A camada de serviços (`src/modules/`, `src/services/`) não muda nesta evolução — apenas as policies RLS e a resolução do `tenantId` no contexto da requisição.
