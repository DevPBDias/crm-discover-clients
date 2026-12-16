# Schema do Banco de Dados — LeadHunter AI

Schema SQL completo para uso direto em migrations do Supabase CLI.

---

## Extensões e Tipos Base

```sql
-- ============================================================
-- EXTENSÕES
-- ============================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "unaccent";
CREATE EXTENSION IF NOT EXISTS "pgmq";

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE public.crm_stage AS ENUM (
  'new',
  'analyzed',
  'qualified',
  'contact_authorized',
  'in_conversation',
  'in_negotiation',
  'proposal_sent',
  'closed_won',
  'closed_lost',
  'no_interest'
);

CREATE TYPE public.verification_status AS ENUM (
  'unverified',
  'verified',
  'failed'
);

CREATE TYPE public.opportunity_level AS ENUM (
  'low',
  'medium',
  'high'
);

CREATE TYPE public.website_status AS ENUM (
  'found',
  'not_found',
  'unverified',
  'unavailable'
);

CREATE TYPE public.search_status AS ENUM (
  'pending',
  'running',
  'completed',
  'failed',
  'cancelled'
);

CREATE TYPE public.note_type AS ENUM (
  'general',
  'call',
  'meeting',
  'email',
  'whatsapp',
  'system'
);

CREATE TYPE public.permission_type AS ENUM (
  'opt_in',
  'opt_out'
);

CREATE TYPE public.contact_channel AS ENUM (
  'whatsapp',
  'email',
  'phone',
  'sms'
);

CREATE TYPE public.conversation_mode AS ENUM (
  'manual',
  'assisted',
  'automatic'
);

CREATE TYPE public.conversation_status AS ENUM (
  'open',
  'closed',
  'waiting',
  'bot_active'
);

CREATE TYPE public.message_direction AS ENUM (
  'inbound',
  'outbound'
);

CREATE TYPE public.message_content_type AS ENUM (
  'text',
  'image',
  'document',
  'audio',
  'video',
  'template',
  'reaction'
);

CREATE TYPE public.message_status AS ENUM (
  'pending',
  'sent',
  'delivered',
  'read',
  'failed'
);

CREATE TYPE public.ai_interaction_type AS ENUM (
  'lead_qualification',
  'proposal_generation',
  'commercial_assistant',
  'website_analysis',
  'message_suggestion'
);

CREATE TYPE public.proposal_status AS ENUM (
  'draft',
  'pending_approval',
  'approved',
  'sent',
  'viewed',
  'accepted',
  'rejected',
  'expired'
);

CREATE TYPE public.activity_type AS ENUM (
  'call',
  'email',
  'whatsapp',
  'meeting',
  'follow_up',
  'task',
  'note'
);

CREATE TYPE public.activity_priority AS ENUM (
  'low',
  'medium',
  'high'
);

CREATE TYPE public.price_type AS ENUM (
  'fixed',
  'range',
  'custom'
);

CREATE TYPE public.knowledge_category AS ENUM (
  'about_company',
  'services',
  'pricing',
  'objections',
  'scripts',
  'market'
);

CREATE TYPE public.integration_provider AS ENUM (
  'google_places',
  'whatsapp',
  'openai',
  'anthropic',
  'google_ai',
  'pagespeed'
);

CREATE TYPE public.suppression_identifier_type AS ENUM (
  'phone',
  'email',
  'whatsapp_id'
);
```

---

## Funções de Trigger

```sql
-- ============================================================
-- FUNÇÃO: updated_at automático
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- FUNÇÃO: criação automática de perfil após signup
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger em auth.users
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

---

## Tabela 1: profiles

```sql
CREATE TABLE public.profiles (
  id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email           TEXT NOT NULL,
  full_name       TEXT,
  avatar_url      TEXT,
  phone           TEXT,
  company_name    TEXT,
  city            TEXT,
  state           TEXT,
  plan            TEXT NOT NULL DEFAULT 'free',
  onboarding_complete BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Índices
CREATE INDEX idx_profiles_email ON public.profiles(email);

-- RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (id = auth.uid());

CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (id = auth.uid());
```

---

## Tabela 2: businesses

```sql
CREATE TABLE public.businesses (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- Dados da empresa
  name                TEXT NOT NULL,
  slug                TEXT,
  category            TEXT,
  description         TEXT,

  -- Localização
  city                TEXT,
  state               TEXT,
  country             TEXT NOT NULL DEFAULT 'BR',
  full_address        TEXT,
  latitude            NUMERIC(10, 7),
  longitude           NUMERIC(10, 7),

  -- Contato
  phone               TEXT,
  normalized_phone    TEXT,
  email               TEXT,

  -- Presença digital
  website             TEXT,
  website_domain      TEXT,
  instagram_url       TEXT,
  facebook_url        TEXT,
  linkedin_url        TEXT,

  -- Dados do Google Places (referência temporária, respeitando termos)
  google_place_id     TEXT,
  google_maps_url     TEXT,

  -- Origem dos dados
  data_source         TEXT,
  data_source_detail  TEXT,

  -- Status e qualificação
  verification_status public.verification_status NOT NULL DEFAULT 'unverified',
  crm_stage           public.crm_stage NOT NULL DEFAULT 'new',
  opportunity_score   INTEGER CHECK (opportunity_score BETWEEN 0 AND 100),
  opportunity_level   public.opportunity_level,

  -- Deduplicação
  is_duplicate_of     UUID REFERENCES public.businesses(id) ON DELETE SET NULL,
  review_needed       BOOLEAN NOT NULL DEFAULT FALSE,

  -- Notas gerais
  notes               TEXT,

  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_businesses_updated_at
  BEFORE UPDATE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Índices
CREATE INDEX idx_businesses_user_id ON public.businesses(user_id);
CREATE INDEX idx_businesses_crm_stage ON public.businesses(user_id, crm_stage);
CREATE INDEX idx_businesses_location ON public.businesses(state, city);
CREATE INDEX idx_businesses_opportunity ON public.businesses(user_id, opportunity_level, opportunity_score DESC);
CREATE INDEX idx_businesses_name_trgm ON public.businesses USING gin(name gin_trgm_ops);
CREATE INDEX idx_businesses_review ON public.businesses(user_id, review_needed) WHERE review_needed = TRUE;

CREATE UNIQUE INDEX idx_businesses_domain_user ON public.businesses(website_domain, user_id)
  WHERE website_domain IS NOT NULL AND website_domain != '';

CREATE INDEX idx_businesses_normalized_phone ON public.businesses(normalized_phone, user_id)
  WHERE normalized_phone IS NOT NULL;

CREATE UNIQUE INDEX idx_businesses_place_id_user ON public.businesses(google_place_id, user_id)
  WHERE google_place_id IS NOT NULL;

-- RLS
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "businesses_select_own" ON public.businesses
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "businesses_insert_own" ON public.businesses
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "businesses_update_own" ON public.businesses
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "businesses_delete_own" ON public.businesses
  FOR DELETE USING (user_id = auth.uid());
```

---

## Tabela 3: search_jobs

```sql
CREATE TABLE public.search_jobs (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                 UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- Status
  status                  public.search_status NOT NULL DEFAULT 'pending',

  -- Parâmetros da pesquisa
  source                  TEXT NOT NULL DEFAULT 'google_places',
  country                 TEXT NOT NULL DEFAULT 'BR',
  state                   TEXT,
  city                    TEXT NOT NULL,
  segment                 TEXT NOT NULL,
  keyword                 TEXT,
  radius_km               INTEGER,
  max_results             INTEGER NOT NULL DEFAULT 20,
  qualification_criteria  JSONB,

  -- Resultado
  results_count           INTEGER,
  error_message           TEXT,
  attempt_count           INTEGER NOT NULL DEFAULT 0,

  -- Timestamps de execução
  started_at              TIMESTAMPTZ,
  completed_at            TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_search_jobs_updated_at
  BEFORE UPDATE ON public.search_jobs
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Índices
CREATE INDEX idx_search_jobs_user_id ON public.search_jobs(user_id);
CREATE INDEX idx_search_jobs_status ON public.search_jobs(user_id, status);
CREATE INDEX idx_search_jobs_created_at ON public.search_jobs(user_id, created_at DESC);

-- RLS
ALTER TABLE public.search_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "search_jobs_select_own" ON public.search_jobs
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "search_jobs_insert_own" ON public.search_jobs
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "search_jobs_update_own" ON public.search_jobs
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "search_jobs_delete_own" ON public.search_jobs
  FOR DELETE USING (user_id = auth.uid());
```

---

## Tabela 4: business_sources

```sql
CREATE TABLE public.business_sources (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id   UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,

  source_type   TEXT NOT NULL,
  source_id     TEXT,
  source_url    TEXT,
  raw_data      JSONB,
  collected_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_business_sources_business_id ON public.business_sources(business_id);
CREATE INDEX idx_business_sources_source_type ON public.business_sources(source_type, source_id);

-- RLS (acesso via businesses)
ALTER TABLE public.business_sources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "business_sources_select_own" ON public.business_sources
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_sources.business_id AND b.user_id = auth.uid()
    )
  );

CREATE POLICY "business_sources_insert_own" ON public.business_sources
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_sources.business_id AND b.user_id = auth.uid()
    )
  );

CREATE POLICY "business_sources_delete_own" ON public.business_sources
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.businesses b
      WHERE b.id = business_sources.business_id AND b.user_id = auth.uid()
    )
  );
```

---

## Tabela 5: website_analyses

```sql
CREATE TABLE public.website_analyses (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id           UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id               UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- URL analisada
  url_analyzed          TEXT NOT NULL,

  -- Status HTTP
  http_status           INTEGER,
  is_https              BOOLEAN,
  has_valid_ssl         BOOLEAN,
  final_url             TEXT,
  redirect_chain        JSONB,

  -- Responsividade e performance
  is_responsive         BOOLEAN,
  performance_score     INTEGER CHECK (performance_score BETWEEN 0 AND 100),
  seo_score             INTEGER CHECK (seo_score BETWEEN 0 AND 100),
  accessibility_score   INTEGER CHECK (accessibility_score BETWEEN 0 AND 100),
  best_practices_score  INTEGER CHECK (best_practices_score BETWEEN 0 AND 100),

  -- SEO básico
  page_title            TEXT,
  meta_description      TEXT,
  has_meta_description  BOOLEAN,
  has_og_tags           BOOLEAN,
  has_structured_data   BOOLEAN,

  -- Elementos de contato
  has_contact_form      BOOLEAN,
  has_whatsapp_link     BOOLEAN,
  has_phone_visible     BOOLEAN,
  has_address_visible   BOOLEAN,

  -- Tecnologias detectadas
  technologies          JSONB,

  -- Problemas e oportunidades identificadas
  issues                JSONB,
  opportunities         JSONB,

  -- Status geral do site
  website_status        public.website_status NOT NULL DEFAULT 'unverified',

  -- Dados brutos do PageSpeed para referência
  raw_pagespeed_data    JSONB,

  analyzed_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_website_analyses_business_id ON public.website_analyses(business_id);
CREATE INDEX idx_website_analyses_user_id ON public.website_analyses(user_id);
CREATE INDEX idx_website_analyses_analyzed_at ON public.website_analyses(analyzed_at DESC);

-- RLS
ALTER TABLE public.website_analyses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "website_analyses_select_own" ON public.website_analyses
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "website_analyses_insert_own" ON public.website_analyses
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "website_analyses_update_own" ON public.website_analyses
  FOR UPDATE USING (user_id = auth.uid());
```

---

## Tabela 6: lead_scores

```sql
CREATE TABLE public.lead_scores (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id       UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id           UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- Score geral
  total_score       INTEGER NOT NULL CHECK (total_score BETWEEN 0 AND 100),
  opportunity_level public.opportunity_level NOT NULL,

  -- Scores por dimensão
  website_score     INTEGER CHECK (website_score BETWEEN 0 AND 30),
  seo_score         INTEGER CHECK (seo_score BETWEEN 0 AND 10),
  mobile_score      INTEGER CHECK (mobile_score BETWEEN 0 AND 10),
  contact_score     INTEGER CHECK (contact_score BETWEEN 0 AND 10),
  social_score      INTEGER CHECK (social_score BETWEEN 0 AND 10),
  market_score      INTEGER CHECK (market_score BETWEEN 0 AND 10),

  -- Raciocínio e fatores
  factors           JSONB,
  ai_reasoning      TEXT,

  -- Metadados da chamada IA
  ai_model          TEXT,
  ai_tokens_used    INTEGER,
  ai_cost_usd       NUMERIC(10, 6),

  scored_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_lead_scores_business_id ON public.lead_scores(business_id);
CREATE INDEX idx_lead_scores_user_id ON public.lead_scores(user_id);
CREATE INDEX idx_lead_scores_total_score ON public.lead_scores(user_id, total_score DESC);

-- RLS
ALTER TABLE public.lead_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "lead_scores_select_own" ON public.lead_scores
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "lead_scores_insert_own" ON public.lead_scores
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "lead_scores_update_own" ON public.lead_scores
  FOR UPDATE USING (user_id = auth.uid());
```

---

## Tabela 7: lead_notes

```sql
CREATE TABLE public.lead_notes (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id   UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  content       TEXT NOT NULL,
  note_type     public.note_type NOT NULL DEFAULT 'general',
  is_pinned     BOOLEAN NOT NULL DEFAULT FALSE,

  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_lead_notes_updated_at
  BEFORE UPDATE ON public.lead_notes
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Índices
CREATE INDEX idx_lead_notes_business_id ON public.lead_notes(business_id);
CREATE INDEX idx_lead_notes_user_id ON public.lead_notes(user_id);
CREATE INDEX idx_lead_notes_pinned ON public.lead_notes(business_id, is_pinned) WHERE is_pinned = TRUE;

-- RLS
ALTER TABLE public.lead_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "lead_notes_select_own" ON public.lead_notes
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "lead_notes_insert_own" ON public.lead_notes
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "lead_notes_update_own" ON public.lead_notes
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "lead_notes_delete_own" ON public.lead_notes
  FOR DELETE USING (user_id = auth.uid());
```

---

## Tabela 8: contact_permissions

```sql
CREATE TABLE public.contact_permissions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id     UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  permission_type public.permission_type NOT NULL,
  channel         public.contact_channel NOT NULL,

  granted_at      TIMESTAMPTZ,
  revoked_at      TIMESTAMPTZ,

  -- Origem do consentimento
  source          TEXT NOT NULL,
  source_detail   TEXT,

  -- Dados de auditoria
  ip_address      INET,
  user_agent      TEXT,

  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_contact_permissions_business_channel
  ON public.contact_permissions(business_id, channel);

CREATE INDEX idx_contact_permissions_user_id
  ON public.contact_permissions(user_id);

CREATE INDEX idx_contact_permissions_type
  ON public.contact_permissions(business_id, permission_type, channel);

-- RLS
ALTER TABLE public.contact_permissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "contact_permissions_select_own" ON public.contact_permissions
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "contact_permissions_insert_own" ON public.contact_permissions
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- Permissões não podem ser alteradas ou excluídas manualmente
-- Apenas service_role (workers) pode inserir opt_out programático
```

---

## Tabela 9: conversations

```sql
CREATE TABLE public.conversations (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id           UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id               UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- Dados do contato WhatsApp
  whatsapp_contact_id   TEXT,
  whatsapp_phone        TEXT NOT NULL,
  contact_name          TEXT,

  -- Dados da conversa na Meta
  wa_conversation_id    TEXT,

  -- Modo e status
  mode                  public.conversation_mode NOT NULL DEFAULT 'manual',
  status                public.conversation_status NOT NULL DEFAULT 'open',

  -- Timestamps
  last_message_at       TIMESTAMPTZ,
  session_expires_at    TIMESTAMPTZ,

  -- Métricas
  unread_count          INTEGER NOT NULL DEFAULT 0,

  -- Contexto para o assistente de IA
  ai_context            JSONB,

  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_conversations_updated_at
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Índices
CREATE INDEX idx_conversations_user_id ON public.conversations(user_id);
CREATE INDEX idx_conversations_business_id ON public.conversations(business_id);
CREATE INDEX idx_conversations_status ON public.conversations(user_id, status);
CREATE INDEX idx_conversations_last_message ON public.conversations(user_id, last_message_at DESC);
CREATE INDEX idx_conversations_phone ON public.conversations(whatsapp_phone);

-- RLS
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "conversations_select_own" ON public.conversations
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "conversations_insert_own" ON public.conversations
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "conversations_update_own" ON public.conversations
  FOR UPDATE USING (user_id = auth.uid());
```

---

## Tabela 10: messages

```sql
CREATE TABLE public.messages (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id   UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id           UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- ID da mensagem na Meta (para idempotência)
  wa_message_id     TEXT,

  -- Conteúdo
  direction         public.message_direction NOT NULL,
  content_type      public.message_content_type NOT NULL DEFAULT 'text',
  text_content      TEXT,
  media_url         TEXT,
  media_mime_type   TEXT,
  media_filename    TEXT,

  -- Templates
  template_name     TEXT,
  template_params   JSONB,

  -- Status de entrega
  status            public.message_status NOT NULL DEFAULT 'pending',
  error_message     TEXT,

  -- Timestamps de rastreamento
  sent_at           TIMESTAMPTZ,
  delivered_at      TIMESTAMPTZ,
  read_at           TIMESTAMPTZ,

  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_messages_conversation_id ON public.messages(conversation_id, created_at DESC);
CREATE INDEX idx_messages_user_id ON public.messages(user_id);
CREATE INDEX idx_messages_status ON public.messages(status) WHERE status IN ('pending', 'failed');

CREATE UNIQUE INDEX idx_messages_wa_id ON public.messages(wa_message_id)
  WHERE wa_message_id IS NOT NULL;

-- RLS
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "messages_select_own" ON public.messages
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "messages_insert_own" ON public.messages
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "messages_update_own" ON public.messages
  FOR UPDATE USING (user_id = auth.uid());
```

---

## Tabela 11: ai_interactions

```sql
CREATE TABLE public.ai_interactions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  business_id       UUID REFERENCES public.businesses(id) ON DELETE SET NULL,

  -- Classificação
  interaction_type  public.ai_interaction_type NOT NULL,

  -- Metadados do modelo
  provider          TEXT NOT NULL,
  model             TEXT NOT NULL,

  -- Uso de tokens
  prompt_tokens     INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  total_tokens      INTEGER NOT NULL DEFAULT 0,
  cost_usd          NUMERIC(10, 6) NOT NULL DEFAULT 0,

  -- Dados de entrada e saída (para auditoria e debugging)
  input_data        JSONB,
  output_data       JSONB,

  -- Métricas de execução
  duration_ms       INTEGER,
  success           BOOLEAN NOT NULL DEFAULT TRUE,
  error_message     TEXT,

  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_ai_interactions_user_created ON public.ai_interactions(user_id, created_at DESC);
CREATE INDEX idx_ai_interactions_type ON public.ai_interactions(user_id, interaction_type);
CREATE INDEX idx_ai_interactions_cost ON public.ai_interactions(user_id, cost_usd);
CREATE INDEX idx_ai_interactions_business ON public.ai_interactions(business_id)
  WHERE business_id IS NOT NULL;

-- RLS
ALTER TABLE public.ai_interactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ai_interactions_select_own" ON public.ai_interactions
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "ai_interactions_insert_own" ON public.ai_interactions
  FOR INSERT WITH CHECK (user_id = auth.uid());
```

---

## Tabela 12: sales_proposals

```sql
CREATE TABLE public.sales_proposals (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id       UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id           UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- Conteúdo
  title             TEXT NOT NULL,
  status            public.proposal_status NOT NULL DEFAULT 'draft',
  services          JSONB NOT NULL DEFAULT '[]',
  total_value       NUMERIC(12, 2),
  currency          TEXT NOT NULL DEFAULT 'BRL',
  valid_until       DATE,
  notes             TEXT,

  -- Controle de IA e aprovação
  ai_generated      BOOLEAN NOT NULL DEFAULT FALSE,
  approved_by_user  BOOLEAN NOT NULL DEFAULT FALSE,
  approved_at       TIMESTAMPTZ,

  -- Timestamps de rastreamento
  sent_at           TIMESTAMPTZ,
  viewed_at         TIMESTAMPTZ,
  accepted_at       TIMESTAMPTZ,
  rejected_at       TIMESTAMPTZ,
  rejection_reason  TEXT,

  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_sales_proposals_updated_at
  BEFORE UPDATE ON public.sales_proposals
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Índices
CREATE INDEX idx_sales_proposals_user_id ON public.sales_proposals(user_id);
CREATE INDEX idx_sales_proposals_business_id ON public.sales_proposals(business_id);
CREATE INDEX idx_sales_proposals_status ON public.sales_proposals(user_id, status);

-- RLS
ALTER TABLE public.sales_proposals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sales_proposals_select_own" ON public.sales_proposals
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "sales_proposals_insert_own" ON public.sales_proposals
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "sales_proposals_update_own" ON public.sales_proposals
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "sales_proposals_delete_own" ON public.sales_proposals
  FOR DELETE USING (user_id = auth.uid());
```

---

## Tabela 13: activities

```sql
CREATE TABLE public.activities (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id           UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id               UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  type                  public.activity_type NOT NULL,
  title                 TEXT NOT NULL,
  description           TEXT,

  due_at                TIMESTAMPTZ,
  completed_at          TIMESTAMPTZ,
  is_completed          BOOLEAN NOT NULL DEFAULT FALSE,
  priority              public.activity_priority NOT NULL DEFAULT 'medium',

  -- Relacionamento opcional com proposta
  related_proposal_id   UUID REFERENCES public.sales_proposals(id) ON DELETE SET NULL,

  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_activities_updated_at
  BEFORE UPDATE ON public.activities
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Índices
CREATE INDEX idx_activities_user_id ON public.activities(user_id);
CREATE INDEX idx_activities_business_id ON public.activities(business_id);
CREATE INDEX idx_activities_due_at ON public.activities(user_id, due_at)
  WHERE is_completed = FALSE;
CREATE INDEX idx_activities_pending ON public.activities(user_id, is_completed, due_at);

-- RLS
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "activities_select_own" ON public.activities
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "activities_insert_own" ON public.activities
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "activities_update_own" ON public.activities
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "activities_delete_own" ON public.activities
  FOR DELETE USING (user_id = auth.uid());
```

---

## Tabela 14: services

```sql
CREATE TABLE public.services (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  name          TEXT NOT NULL,
  description   TEXT,
  category      TEXT,
  base_price    NUMERIC(12, 2),
  price_type    public.price_type NOT NULL DEFAULT 'fixed',
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,

  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_services_updated_at
  BEFORE UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Índices
CREATE INDEX idx_services_user_id ON public.services(user_id);
CREATE INDEX idx_services_active ON public.services(user_id, is_active) WHERE is_active = TRUE;

-- RLS
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "services_select_own" ON public.services
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "services_insert_own" ON public.services
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "services_update_own" ON public.services
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "services_delete_own" ON public.services
  FOR DELETE USING (user_id = auth.uid());
```

---

## Tabela 15: ai_knowledge

```sql
CREATE TABLE public.ai_knowledge (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  category    public.knowledge_category NOT NULL,
  title       TEXT NOT NULL,
  content     TEXT NOT NULL,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,

  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_ai_knowledge_updated_at
  BEFORE UPDATE ON public.ai_knowledge
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Índices
CREATE INDEX idx_ai_knowledge_user_id ON public.ai_knowledge(user_id);
CREATE INDEX idx_ai_knowledge_category ON public.ai_knowledge(user_id, category);
CREATE INDEX idx_ai_knowledge_active ON public.ai_knowledge(user_id, is_active) WHERE is_active = TRUE;

-- RLS
ALTER TABLE public.ai_knowledge ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ai_knowledge_select_own" ON public.ai_knowledge
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "ai_knowledge_insert_own" ON public.ai_knowledge
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "ai_knowledge_update_own" ON public.ai_knowledge
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "ai_knowledge_delete_own" ON public.ai_knowledge
  FOR DELETE USING (user_id = auth.uid());
```

---

## Tabela 16: integration_settings

```sql
CREATE TABLE public.integration_settings (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  provider    public.integration_provider NOT NULL,
  is_active   BOOLEAN NOT NULL DEFAULT FALSE,

  -- Configuração cifrada com pgcrypto (nunca armazenar chaves em texto plano)
  -- Uso: pgp_sym_encrypt(config::TEXT, app_secret)
  config      BYTEA,

  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER set_integration_settings_updated_at
  BEFORE UPDATE ON public.integration_settings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Índices
CREATE UNIQUE INDEX idx_integration_settings_user_provider
  ON public.integration_settings(user_id, provider);

-- RLS
ALTER TABLE public.integration_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "integration_settings_select_own" ON public.integration_settings
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "integration_settings_insert_own" ON public.integration_settings
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "integration_settings_update_own" ON public.integration_settings
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "integration_settings_delete_own" ON public.integration_settings
  FOR DELETE USING (user_id = auth.uid());
```

---

## Tabela 17: suppression_list

```sql
CREATE TABLE public.suppression_list (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  identifier_type   public.suppression_identifier_type NOT NULL,
  identifier_value  TEXT NOT NULL,
  reason            TEXT,

  added_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices
CREATE INDEX idx_suppression_list_user_id ON public.suppression_list(user_id);
CREATE UNIQUE INDEX idx_suppression_identifier
  ON public.suppression_list(user_id, identifier_type, identifier_value);

-- RLS
ALTER TABLE public.suppression_list ENABLE ROW LEVEL SECURITY;

CREATE POLICY "suppression_list_select_own" ON public.suppression_list
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "suppression_list_insert_own" ON public.suppression_list
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- Registros de supressão não podem ser excluídos manualmente
-- Apenas via processo documentado de conformidade LGPD
```

---

## Inicialização das Filas pgmq

```sql
-- ============================================================
-- FILAS DE PROCESSAMENTO ASSÍNCRONO
-- ============================================================
SELECT pgmq.create('business_discovery');
SELECT pgmq.create('website_analysis');
SELECT pgmq.create('ai_qualification');
SELECT pgmq.create('message_processing');
SELECT pgmq.create('proposal_generation');
```

---

## Resumo de Tabelas

| # | Tabela | Linhas aproximadas | Observações |
|---|---|---|---|
| 1 | profiles | 1 (MVP) | Extensão de auth.users |
| 2 | businesses | Centenas–milhares | Tabela central do sistema |
| 3 | search_jobs | Dezenas | Jobs de prospecção |
| 4 | business_sources | 1+ por business | Origem dos dados |
| 5 | website_analyses | 1+ por business | Histórico de análises |
| 6 | lead_scores | 1+ por business | Scores de IA |
| 7 | lead_notes | Variável | Anotações manuais |
| 8 | contact_permissions | 1+ por business | LGPD |
| 9 | conversations | Dezenas–centenas | Conversas WhatsApp |
| 10 | messages | Milhares | Mensagens individuais |
| 11 | ai_interactions | Centenas | Auditoria de custos IA |
| 12 | sales_proposals | Dezenas | Propostas comerciais |
| 13 | activities | Centenas | Follow-ups e tarefas |
| 14 | services | ~10 | Catálogo do profissional |
| 15 | ai_knowledge | ~20–50 | Base de conhecimento |
| 16 | integration_settings | ~6 | Uma por provedor |
| 17 | suppression_list | Variável | Lista de supressão LGPD |
