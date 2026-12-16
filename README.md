# LeadHunter AI

![Status](https://img.shields.io/badge/status-planejamento-blue)
![Stack](https://img.shields.io/badge/stack-Next.js%2015%20%2B%20Supabase-black)
![License](https://img.shields.io/badge/license-privado-red)
![Sprint](https://img.shields.io/badge/sprint-0%20%E2%80%94%20Funda%C3%A7%C3%A3o-orange)

Plataforma inteligente de prospecção comercial e gestão de vendas de serviços web. Desenvolvida para um único profissional de desenvolvimento web baseado em Palmas-TO, com arquitetura preparada para evolução SaaS.

---

## Visão Geral do Produto

O LeadHunter AI resolve um problema específico: encontrar empresas com presença digital fraca ou inexistente, qualificar essas oportunidades com IA, gerenciar o relacionamento comercial e fechar vendas de serviços web — tudo em uma única plataforma.

### O que o sistema faz

1. **Prospecção automatizada** — Pesquisa empresas por segmento e cidade via Google Places API, sem scraping.
2. **Análise de presença digital** — Verifica se a empresa tem site, analisa performance, SEO, HTTPS, responsividade via PageSpeed Insights.
3. **Qualificação por IA** — Atribui score de oportunidade (0–100) com raciocínio explicado.
4. **CRM integrado** — Tabela e Kanban para gerenciar o funil de vendas.
5. **WhatsApp Business** — Caixa de entrada com três modos: manual, assistido por IA e automático.
6. **Propostas comerciais** — Geração por IA com aprovação obrigatória antes do envio.
7. **Indicadores** — Dashboard com métricas de evolução comercial, custo de IA e conversão.

### Público-alvo atual

Profissional autônomo de desenvolvimento web. MVP single-user. Arquitetura com `user_id` em todas as tabelas e Row Level Security garante isolamento futuro para múltiplos usuários.

---

## Stack Tecnológica Completa

### Frontend

| Tecnologia | Versão | Função |
|---|---|---|
| Next.js | 15.x (App Router) | Framework principal, SSR, Server Actions |
| React | 19.x | UI |
| TypeScript | 5.x (strict) | Tipagem |
| Tailwind CSS | 4.x | Estilização |
| Shadcn UI | latest | Componentes base |
| Lucide Icons | latest | Ícones |
| React Hook Form | 7.x | Formulários |
| Zod | 3.x | Validação de esquemas |
| TanStack Query | 5.x | Cache e estado do servidor |
| Recharts | 2.x | Gráficos |

### Backend

| Tecnologia | Versão | Função |
|---|---|---|
| Next.js Route Handlers | 15.x | API REST |
| Next.js Server Actions | 15.x | Mutações do servidor |
| Supabase | latest | Backend-as-a-Service |
| PostgreSQL | 15.x | Banco de dados |
| pgmq | latest | Filas assíncronas |
| pg_cron | latest | Agendamento de jobs |
| pg_trgm | built-in | Busca por similaridade de texto |

### Inteligência Artificial

| Provedor | Modelos | Uso |
|---|---|---|
| OpenAI | gpt-4o, gpt-4o-mini | Padrão |
| Anthropic | claude-3-5-sonnet, claude-3-haiku | Alternativo |
| Google AI | gemini-1.5-flash, gemini-1.5-pro | Alternativo |

### Integrações Externas

| API | Finalidade |
|---|---|
| Google Places API (New) | Descoberta de empresas |
| PageSpeed Insights API | Análise técnica de sites |
| WhatsApp Business Cloud API (Meta) | Comunicação com leads |

### Deploy

| Serviço | Uso |
|---|---|
| Vercel | Hospedagem Next.js, CI/CD |
| Supabase Cloud | Banco, Auth, Storage, Realtime |

---

## Pré-requisitos

Antes de configurar o ambiente, você precisa ter:

- **Node.js** 20+ instalado (`node --version`)
- **pnpm** instalado globalmente (`npm install -g pnpm`)
- **Git** instalado
- **Conta Supabase** criada em [supabase.com](https://supabase.com)
- **Conta Vercel** criada em [vercel.com](https://vercel.com)
- **Projeto Google Cloud** com Places API (New) e PageSpeed Insights API habilitadas
- **Conta Meta for Developers** com app WhatsApp Business configurado
- **Conta de IA** (OpenAI, Anthropic ou Google AI Studio)
- **Supabase CLI** instalado (`npm install -g supabase`)

---

## Configuração do Ambiente

### 1. Clone o repositório

```bash
git clone <url-do-repositorio>
cd crm-discover-clients
```

### 2. Instale as dependências

```bash
pnpm install
```

### 3. Configure as variáveis de ambiente

```bash
cp .env.example .env.local
```

Edite `.env.local` e preencha todas as variáveis marcadas como obrigatórias. Consulte o arquivo `.env.example` para descrição de cada variável e onde obtê-las.

### 4. Configure o Supabase CLI

```bash
supabase login
supabase link --project-ref <seu-project-ref>
```

O `project-ref` está disponível em **Project Settings > General** no painel Supabase.

### 5. Execute as migrations do banco

```bash
supabase db push
```

Ou, se preferir aplicar migration por migration:

```bash
supabase migration up
```

### 6. Inicie o servidor de desenvolvimento

```bash
pnpm dev
```

Acesse [http://localhost:3000](http://localhost:3000).

### 7. Primeiro acesso

Acesse `/login`, use o magic link com seu e-mail. Um perfil será criado automaticamente via trigger no banco.

---

## Estrutura de Pastas

```
crm-discover-clients/
├── src/
│   ├── app/                          # Next.js App Router
│   │   ├── (auth)/                   # Rotas de autenticação (sem sidebar)
│   │   │   ├── login/
│   │   │   └── register/
│   │   ├── (dashboard)/              # Rotas autenticadas (com sidebar)
│   │   │   ├── dashboard/            # Página inicial com métricas
│   │   │   ├── prospecting/          # Central de prospecção
│   │   │   ├── leads/                # Lista de empresas/leads
│   │   │   ├── crm/                  # Kanban do funil de vendas
│   │   │   ├── conversations/        # Caixa de entrada WhatsApp
│   │   │   ├── proposals/            # Gestão de propostas
│   │   │   ├── services/             # Catálogo de serviços
│   │   │   └── settings/             # Configurações e integrações
│   │   └── api/                      # Route Handlers (API)
│   │       ├── webhooks/
│   │       │   └── whatsapp/         # Webhook Meta
│   │       ├── prospecting/          # Endpoints de prospecção
│   │       ├── analysis/             # Endpoints de análise
│   │       └── ai/                   # Endpoints de IA
│   │
│   ├── components/                   # Componentes React
│   │   ├── ui/                       # Componentes Shadcn base
│   │   ├── layout/                   # Sidebar, Header, Shell
│   │   ├── dashboard/                # Componentes do dashboard
│   │   ├── leads/                    # Tabela, cards, filtros de leads
│   │   ├── crm/                      # Kanban, colunas, cards CRM
│   │   ├── conversations/            # Chat, mensagens, sugestões IA
│   │   └── proposals/                # Editor, preview de propostas
│   │
│   ├── modules/                      # Lógica de negócio por domínio
│   │   ├── prospecting/              # Regras de prospecção e deduplicação
│   │   ├── business/                 # Regras de empresas
│   │   ├── website-analyzer/         # Análise técnica de sites
│   │   ├── lead-intelligence/        # Scoring e qualificação
│   │   ├── crm/                      # Regras do funil de vendas
│   │   ├── whatsapp/                 # Lógica do módulo WhatsApp
│   │   ├── proposals/                # Geração e gestão de propostas
│   │   └── analytics/                # Cálculo de métricas
│   │
│   ├── services/                     # Clientes de serviços externos
│   │   ├── ai/                       # Abstração de IA (providers)
│   │   ├── google-places/            # Cliente Google Places API
│   │   ├── whatsapp/                 # Cliente WhatsApp Cloud API
│   │   └── supabase/                 # Cliente Supabase (server/client)
│   │
│   ├── jobs/                         # Workers de filas assíncronas
│   │   ├── business-discovery/       # Worker de descoberta de empresas
│   │   ├── website-analysis/         # Worker de análise de sites
│   │   ├── ai-qualification/         # Worker de qualificação por IA
│   │   ├── message-processing/       # Worker de mensagens WhatsApp
│   │   └── proposal-generation/      # Worker de geração de propostas
│   │
│   ├── lib/                          # Utilitários transversais
│   │   ├── validations/              # Schemas Zod compartilhados
│   │   ├── security/                 # SSRF guard, sanitização
│   │   ├── utils/                    # Funções utilitárias gerais
│   │   └── errors/                   # Tipos e handlers de erros
│   │
│   └── types/                        # Tipos TypeScript globais
│
├── supabase/
│   ├── migrations/                   # Migrations SQL versionadas
│   └── seed.sql                      # Dados iniciais (serviços padrão, etc.)
│
├── docs/                             # Documentação técnica
│   ├── architecture.md
│   ├── database.md
│   ├── database-schema.md
│   ├── business-rules.md
│   ├── integrations.md
│   ├── ai-system.md
│   ├── whatsapp.md
│   ├── security.md
│   ├── roadmap.md
│   └── progress.md
│
├── .env.example                      # Template de variáveis de ambiente
├── .env.local                        # Variáveis locais (não commitado)
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

---

## Sprints e Roadmap

| Sprint | Duração | Foco | Status |
|---|---|---|---|
| Sprint 1 | Semanas 1–2 | Fundação: Next.js, banco, auth, layout, dashboard | 🔲 Não iniciado |
| Sprint 2 | Semanas 3–4 | Prospecção: Google Places, jobs assíncronos, cadastro | 🔲 Não iniciado |
| Sprint 3 | Semanas 5–6 | Análise: PageSpeed, scoring, qualificação por IA | 🔲 Não iniciado |
| Sprint 4 | Semanas 7–8 | CRM: Kanban, propostas, assistente comercial | 🔲 Não iniciado |
| Sprint 5 | Semanas 9–10 | WhatsApp: webhook, caixa de entrada, 3 modos | 🔲 Não iniciado |
| Sprint 6 | Semanas 11–12 | Finalização: métricas, segurança, deploy produção | 🔲 Não iniciado |

Consulte `docs/roadmap.md` para detalhes de cada sprint, critérios de aceitação e dependências.

---

## Credenciais Necessárias

Configure no arquivo `.env.local` (nunca commitar valores reais):

### Supabase
- `NEXT_PUBLIC_SUPABASE_URL` — URL do projeto
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Chave anônima pública
- `SUPABASE_SERVICE_ROLE_KEY` — Chave de serviço (somente servidor)

### Google
- `GOOGLE_PLACES_API_KEY` — Google Cloud Console, Places API (New) habilitada
- `PAGESPEED_API_KEY` — Google Cloud Console, opcional

### Inteligência Artificial
- `AI_PROVIDER` — `openai` | `anthropic` | `google`
- `OPENAI_API_KEY` — platform.openai.com
- `ANTHROPIC_API_KEY` — console.anthropic.com
- `GOOGLE_AI_API_KEY` — aistudio.google.com

### WhatsApp Business (Meta)
- `WHATSAPP_PHONE_NUMBER_ID` — ID do número no Meta for Developers
- `WHATSAPP_ACCESS_TOKEN` — Token de sistema permanente
- `WHATSAPP_WEBHOOK_VERIFY_TOKEN` — Token que você define
- `WHATSAPP_APP_SECRET` — App Secret do app Meta

### Opcional
- `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` — Rate limiting
- `SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` — Monitoramento de erros

---

## Documentação Técnica

| Arquivo | Conteúdo |
|---|---|
| `docs/architecture.md` | Arquitetura geral, decisões técnicas, fluxo de dados |
| `docs/database.md` | Estratégia de banco, RLS, índices, filas |
| `docs/database-schema.md` | Schema SQL completo, 17 tabelas |
| `docs/business-rules.md` | Regras de negócio, deduplicação, LGPD |
| `docs/integrations.md` | Google Places, WhatsApp, PageSpeed, Supabase |
| `docs/ai-system.md` | Abstração de IA, agentes, prompts, custos |
| `docs/whatsapp.md` | Webhook, modos de operação, opt-in/out |
| `docs/security.md` | SSRF, RLS, secrets, LGPD, checklist |
| `docs/roadmap.md` | 6 sprints detalhados |
| `docs/progress.md` | Status atual de implementação |
