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

-- ============================================================
-- TABELA: profiles
-- ============================================================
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

-- ============================================================
-- TABELA: services
-- ============================================================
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

-- ============================================================
-- TABELA: ai_knowledge
-- ============================================================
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

-- ============================================================
-- TABELA: integration_settings
-- ============================================================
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
