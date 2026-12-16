# Banco de Dados — LeadHunter AI

## Por que PostgreSQL com Supabase

PostgreSQL foi escolhido sobre bancos NoSQL pela natureza relacional dos dados do sistema. Empresas têm análises. Análises têm scores. Scores têm interações de IA. Scores de lead têm fatores. Propostas têm serviços. Esse grafo de relações é melhor representado com chaves estrangeiras, joins e constraints de integridade referencial do que com documentos aninhados.

O Supabase foi escolhido por entregar PostgreSQL gerenciado com Auth, Storage, Realtime, pgbouncer e extensões já instaladas em um único serviço. Para o volume do MVP (dezenas de usuários, milhares de registros), o plano Pro do Supabase é suficiente e cobre os requisitos de backup e alta disponibilidade sem operação manual.

---

## Extensões Utilizadas

Todas as extensões abaixo são habilitadas via migration inicial:

```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";      -- Geração de UUIDs v4
CREATE EXTENSION IF NOT EXISTS "pgcrypto";        -- Funções criptográficas (encrypt/decrypt)
CREATE EXTENSION IF NOT EXISTS "pg_trgm";         -- Busca por similaridade trigrama (deduplicação de nomes)
CREATE EXTENSION IF NOT EXISTS "unaccent";        -- Remoção de acentos para comparação de texto
CREATE EXTENSION IF NOT EXISTS "pgmq";            -- Filas de mensagens (Message Queue no PostgreSQL)
CREATE EXTENSION IF NOT EXISTS "pg_cron";         -- Agendamento de jobs SQL
```

### Uso de cada extensão

**uuid-ossp**: `DEFAULT gen_random_uuid()` em todas as colunas `id`. Garante IDs únicos globalmente sem sequência centralizada, essencial em ambiente serverless com múltiplas instâncias.

**pgcrypto**: Usada na coluna `config` da tabela `integration_settings` para cifrar chaves de API armazenadas no banco. As chaves nunca ficam em texto plano.

**pg_trgm**: Usada na função de deduplicação de empresas para calcular `similarity(name_a, name_b)` entre nomes normalizados. Permite identificar "Clínica Dental Santos" e "Clinica Santos" como possíveis duplicatas.

**unaccent**: Usada em conjunto com `pg_trgm` para normalizar texto antes da comparação de similaridade. "Clínica" e "Clinica" devem ter similarity 1.0.

**pgmq**: Implementa filas de jobs persistentes dentro do PostgreSQL. Elimina a necessidade de Redis externo para o volume do MVP.

**pg_cron**: Agenda workers que processam filas a cada 30 segundos. Configurado no painel Supabase em `Database > Extensions`.

---

## Estratégia de RLS (Row Level Security)

### Princípio fundamental

Nenhuma tabela de dados de negócio é acessível sem RLS ativo. O padrão é: **negar tudo por default, permitir explicitamente por política**.

```sql
-- Padrão aplicado em todas as tabelas
ALTER TABLE tabela ENABLE ROW LEVEL SECURITY;
-- Sem política = nenhuma linha retornada, mesmo para o dono da tabela
```

### Isolamento por usuário

A política mais comum no sistema:

```sql
-- Leitura: só o próprio usuário vê seus dados
CREATE POLICY "user_read_own" ON tabela
  FOR SELECT USING (user_id = auth.uid());

-- Inserção: só pode inserir com seu próprio user_id
CREATE POLICY "user_insert_own" ON tabela
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- Atualização: só pode atualizar seus próprios registros
CREATE POLICY "user_update_own" ON tabela
  FOR UPDATE USING (user_id = auth.uid());

-- Exclusão: só pode excluir seus próprios registros
CREATE POLICY "user_delete_own" ON tabela
  FOR DELETE USING (user_id = auth.uid());
```

### Service Role para Workers

Workers assíncronos (jobs que rodam no servidor) precisam acessar dados de qualquer usuário para processamento. Eles usam o cliente Supabase com `SUPABASE_SERVICE_ROLE_KEY`, que bypassa o RLS. 

**Regra crítica**: a `service_role` key **nunca** é exposta no browser. Ela existe apenas em variáveis de ambiente do servidor (sem prefixo `NEXT_PUBLIC_`), usada exclusivamente em Route Handlers, Server Actions e workers.

### Verificação das políticas

Periodicamente (Sprint 6), executar auditoria:

```sql
-- Listar todas as tabelas sem RLS habilitado
SELECT schemaname, tablename 
FROM pg_tables 
WHERE schemaname = 'public' 
  AND tablename NOT IN (
    SELECT tablename FROM pg_policies WHERE schemaname = 'public'
  );

-- Listar políticas ativas
SELECT * FROM pg_policies WHERE schemaname = 'public';
```

---

## Enums e Tipos Customizados

### Lista completa de enums

```sql
-- Estágio no funil CRM
CREATE TYPE crm_stage AS ENUM (
  'new', 'analyzed', 'qualified', 'contact_authorized',
  'in_conversation', 'in_negotiation', 'proposal_sent',
  'closed_won', 'closed_lost', 'no_interest'
);

-- Status de verificação da empresa
CREATE TYPE verification_status AS ENUM ('unverified', 'verified', 'failed');

-- Nível de oportunidade
CREATE TYPE opportunity_level AS ENUM ('low', 'medium', 'high');

-- Status do site
CREATE TYPE website_status AS ENUM ('found', 'not_found', 'unverified', 'unavailable');

-- Status do job de pesquisa
CREATE TYPE search_status AS ENUM ('pending', 'running', 'completed', 'failed', 'cancelled');

-- Tipo de nota
CREATE TYPE note_type AS ENUM ('general', 'call', 'meeting', 'email', 'whatsapp', 'system');

-- Tipo de permissão de contato
CREATE TYPE permission_type AS ENUM ('opt_in', 'opt_out');

-- Canal de contato
CREATE TYPE contact_channel AS ENUM ('whatsapp', 'email', 'phone', 'sms');

-- Modo da conversa WhatsApp
CREATE TYPE conversation_mode AS ENUM ('manual', 'assisted', 'automatic');

-- Status da conversa
CREATE TYPE conversation_status AS ENUM ('open', 'closed', 'waiting', 'bot_active');

-- Direção da mensagem
CREATE TYPE message_direction AS ENUM ('inbound', 'outbound');

-- Tipo de conteúdo da mensagem
CREATE TYPE message_content_type AS ENUM (
  'text', 'image', 'document', 'audio', 'video', 'template', 'reaction'
);

-- Status da mensagem
CREATE TYPE message_status AS ENUM ('pending', 'sent', 'delivered', 'read', 'failed');

-- Tipo de interação com IA
CREATE TYPE ai_interaction_type AS ENUM (
  'lead_qualification', 'proposal_generation',
  'commercial_assistant', 'website_analysis', 'message_suggestion'
);

-- Status de proposta
CREATE TYPE proposal_status AS ENUM (
  'draft', 'pending_approval', 'approved', 'sent',
  'viewed', 'accepted', 'rejected', 'expired'
);

-- Tipo de atividade
CREATE TYPE activity_type AS ENUM (
  'call', 'email', 'whatsapp', 'meeting', 'follow_up', 'task', 'note'
);

-- Prioridade de atividade
CREATE TYPE activity_priority AS ENUM ('low', 'medium', 'high');

-- Tipo de preço de serviço
CREATE TYPE price_type AS ENUM ('fixed', 'range', 'custom');

-- Categoria de base de conhecimento
CREATE TYPE knowledge_category AS ENUM (
  'about_company', 'services', 'pricing', 'objections', 'scripts', 'market'
);

-- Provedor de integração
CREATE TYPE integration_provider AS ENUM (
  'google_places', 'whatsapp', 'openai', 'anthropic', 'google_ai', 'pagespeed'
);

-- Tipo de identificador de supressão
CREATE TYPE suppression_identifier_type AS ENUM ('phone', 'email', 'whatsapp_id');
```

---

## Estratégia de Filas com pgmq

### Criação das filas

```sql
-- Executado na migration inicial
SELECT pgmq.create('business_discovery');
SELECT pgmq.create('website_analysis');
SELECT pgmq.create('ai_qualification');
SELECT pgmq.create('message_processing');
SELECT pgmq.create('proposal_generation');
```

### Ciclo de vida de uma mensagem

1. **Enqueue**: produtor chama `pgmq.send(queue_name, payload::jsonb)`
2. **Dequeue**: worker chama `pgmq.read(queue_name, vt_seconds, count)` — retorna mensagens e as bloqueia por `vt_seconds`
3. **Acknowledge**: após processamento bem-sucedido, worker chama `pgmq.delete(queue_name, msg_id)`
4. **Retry automático**: se o worker não confirmar antes de `vt_seconds`, a mensagem fica visível novamente para outro worker
5. **Dead letter**: após `max_retries` tentativas sem confirmação, considerar mensagem morta e mover para tabela de auditoria

### Monitoramento de filas

```sql
-- Ver mensagens pendentes por fila
SELECT queue_name, msg_count FROM pgmq.metrics();

-- Ver mensagens bloqueadas (em processamento)
SELECT * FROM pgmq.read_with_poll('business_discovery', 0, 100)
WHERE enqueued_at < NOW() - INTERVAL '5 minutes';
```

### Configuração do pg_cron

```sql
-- Worker de descoberta a cada 2 minutos
SELECT cron.schedule(
  'business-discovery-worker',
  '*/2 * * * *',
  $$ SELECT net.http_post(url := 'https://app.com/api/jobs/business-discovery', ...) $$
);
```

No MVP, os workers são acionados por endpoints de cron da Vercel (`/api/cron/...`) chamados pelo pg_cron ou pelo scheduler nativo da Vercel.

---

## Indexação

### Índices críticos por tabela

**businesses**
```sql
-- Busca por usuário (query mais frequente)
CREATE INDEX idx_businesses_user_id ON businesses(user_id);

-- Deduplicação por domínio
CREATE UNIQUE INDEX idx_businesses_domain_user ON businesses(website_domain, user_id)
  WHERE website_domain IS NOT NULL;

-- Deduplicação por telefone normalizado
CREATE INDEX idx_businesses_normalized_phone ON businesses(normalized_phone, user_id)
  WHERE normalized_phone IS NOT NULL;

-- Busca por estágio CRM (Kanban)
CREATE INDEX idx_businesses_crm_stage ON businesses(user_id, crm_stage);

-- Busca por cidade e estado (filtros de prospecção)
CREATE INDEX idx_businesses_location ON businesses(state, city);

-- Similaridade de nomes (pg_trgm, para deduplicação)
CREATE INDEX idx_businesses_name_trgm ON businesses USING gin(name gin_trgm_ops);

-- Oportunidades de alta prioridade (dashboard)
CREATE INDEX idx_businesses_opportunity ON businesses(user_id, opportunity_level, opportunity_score DESC);
```

**website_analyses**
```sql
-- Análises por empresa
CREATE INDEX idx_website_analyses_business_id ON website_analyses(business_id);

-- Análises recentes
CREATE INDEX idx_website_analyses_analyzed_at ON website_analyses(analyzed_at DESC);
```

**messages**
```sql
-- Mensagens por conversa, ordenadas por data
CREATE INDEX idx_messages_conversation_id ON messages(conversation_id, created_at DESC);

-- Deduplicação por wa_message_id (idempotência do webhook)
CREATE UNIQUE INDEX idx_messages_wa_id ON messages(wa_message_id)
  WHERE wa_message_id IS NOT NULL;
```

**activities**
```sql
-- Follow-ups por prazo
CREATE INDEX idx_activities_due_at ON activities(user_id, due_at)
  WHERE is_completed = FALSE;
```

**ai_interactions**
```sql
-- Custo por usuário e período (relatório de custos)
CREATE INDEX idx_ai_interactions_user_created ON ai_interactions(user_id, created_at DESC);
```

**contact_permissions**
```sql
-- Consulta de permissão antes de qualquer contato
CREATE INDEX idx_contact_permissions_business_channel ON contact_permissions(business_id, channel);
```

**suppression_list**
```sql
-- Consulta de supressão por identificador
CREATE INDEX idx_suppression_identifier ON suppression_list(user_id, identifier_type, identifier_value);
```

---

## Triggers

### Trigger `updated_at` automático

```sql
CREATE OR REPLACE FUNCTION handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Aplicado em todas as tabelas com updated_at
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON businesses
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();
-- Repetir para: profiles, search_jobs, website_analyses, ...
```

### Trigger de criação de perfil

```sql
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
```

---

## Performance em Ambiente Serverless

### Pool de Conexões com pgbouncer

A Vercel cria uma nova instância de Node.js para cada requisição em ambiente serverless. Sem pool de conexões, cada request abre e fecha uma conexão com o PostgreSQL, o que é lento e pode atingir o limite máximo de conexões do Supabase.

A solução é usar a **Transaction Mode** do pgbouncer do Supabase:

```
# .env.local
# Usar a URL com porta 6543 (pgbouncer) para serverless
DATABASE_URL=postgres://...@db.supabase.co:6543/postgres?pgbouncer=true

# Manter a URL direta na porta 5432 apenas para migrations
DIRECT_URL=postgres://...@db.supabase.co:5432/postgres
```

O Supabase Client SDK usa HTTP/REST por padrão, que não mantém conexões abertas — adequado para serverless. Use o `DATABASE_URL` com pgbouncer apenas se usar Prisma ou Drizzle ORM diretamente.

### Queries Lentas

Configurar logging de queries lentas no Supabase:

```sql
-- Ver queries lentas no pg_stat_statements
SELECT query, calls, mean_exec_time, total_exec_time
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 20;
```

---

## Backup e Retenção

### Backup do Supabase Cloud

| Plano | Frequência | Retenção |
|---|---|---|
| Free | Diário | 1 dia |
| Pro | Diário | 7 dias |
| Team | Diário | 14 dias |

Para o MVP, o plano Pro com 7 dias de retenção é suficiente. Em produção, avaliar exportações manuais semanais para storage externo.

### Política de Retenção de Dados do Sistema

| Tipo de dado | Retenção | Motivo |
|---|---|---|
| `ai_interactions` | 90 dias | Auditoria de custos e qualidade |
| `messages` (WhatsApp) | 1 ano | Conformidade LGPD (registro de comunicações) |
| `contact_permissions` | Permanente | Prova de consentimento |
| `suppression_list` | Permanente | Nunca remover sem processo documentado |
| `website_analyses` antigas | 180 dias | Substituídas por análises mais recentes |
| `search_jobs` | 90 dias | Histórico de prospecção |

### Exclusão de dados (direito ao esquecimento LGPD)

Quando um usuário solicitar exclusão de seus dados:
1. Anonimizar `profiles` (nome → "Usuário removido", email → hash)
2. Excluir `businesses`, `leads`, `conversations`, `messages` vinculados
3. Reter `contact_permissions` e `suppression_list` como exigido pela regulamentação
4. Registrar a solicitação com timestamp

---

## Migrations com Supabase CLI

### Fluxo de trabalho

```bash
# Criar nova migration
supabase migration new nome_da_migration

# Editar o arquivo gerado em supabase/migrations/
# Exemplo: supabase/migrations/20240101000000_create_initial_schema.sql

# Aplicar localmente (dev)
supabase db reset

# Verificar diff antes de aplicar
supabase db diff

# Aplicar em produção
supabase db push
```

### Convenções de nomenclatura

```
supabase/migrations/
  20240101000000_create_extensions.sql
  20240101000001_create_enums.sql
  20240101000002_create_profiles.sql
  20240101000003_create_businesses.sql
  20240101000004_create_search_jobs.sql
  ...
  20240101000020_create_indexes.sql
  20240101000021_create_triggers.sql
  20240101000022_create_rls_policies.sql
  20240101000023_create_pgmq_queues.sql
```

### Regras de migration

- Nunca editar uma migration já aplicada em produção
- Criar uma migration nova para qualquer alteração de schema
- Testar localmente com `supabase db reset` antes de fazer push
- Migrations são aplicadas em ordem de timestamp — cuidar com dependências
- Para dados de seed (serviços padrão, categorias), usar `supabase/seed.sql`
