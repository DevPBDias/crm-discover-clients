-- ============================================================
-- TABELA: search_jobs
-- ============================================================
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

-- ============================================================
-- TABELA: conversations
-- ============================================================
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

-- ============================================================
-- TABELA: messages
-- ============================================================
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

-- ============================================================
-- TABELA: ai_interactions
-- ============================================================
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

-- ============================================================
-- TABELA: sales_proposals
-- ============================================================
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

-- ============================================================
-- Close the deferred FK from migration 003
-- ============================================================
ALTER TABLE public.activities
  ADD COLUMN related_proposal_id UUID REFERENCES public.sales_proposals(id) ON DELETE SET NULL;

-- Index for pending activities (requires both activities columns including related_proposal_id)
CREATE INDEX idx_activities_pending ON public.activities(user_id, is_completed, due_at);
