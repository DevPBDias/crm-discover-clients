-- ============================================================
-- TABELA: businesses
-- ============================================================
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

-- NOTE: The normalize_phone trigger (set_businesses_normalized_phone) is
-- created in migration 005 after the normalize_phone() function is defined.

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

-- ============================================================
-- TABELA: business_sources
-- ============================================================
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

-- ============================================================
-- TABELA: website_analyses
-- ============================================================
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

-- ============================================================
-- TABELA: lead_scores
-- ============================================================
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

-- ============================================================
-- TABELA: lead_notes
-- ============================================================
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

-- ============================================================
-- TABELA: contact_permissions
-- ============================================================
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

-- ============================================================
-- TABELA: activities (sem related_proposal_id FK — adicionada em 004)
-- ============================================================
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

  -- related_proposal_id FK is added via ALTER TABLE in migration 004
  -- after sales_proposals is created, to avoid circular dependency.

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

-- ============================================================
-- TABELA: suppression_list
-- ============================================================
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
