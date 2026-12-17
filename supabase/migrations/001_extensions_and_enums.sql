-- ============================================================
-- EXTENSÕES
-- ============================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "unaccent";

-- NOTE: pgmq must be enabled in the Supabase dashboard under
-- Database > Extensions before this line will succeed.
-- If pgmq is not found, enable it there first, then re-run this migration.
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
