-- ============================================================
-- FUNÇÃO: normalize_phone
-- Strips non-digit characters and formats Brazilian phone numbers.
-- Brazilian mobile: 55 + DDD (2 digits) + 9 + 8 digits = 13 digits
-- Brazilian landline: 55 + DDD (2 digits) + 8 digits = 12 digits
-- ============================================================
CREATE OR REPLACE FUNCTION public.normalize_phone(raw_phone TEXT)
RETURNS TEXT AS $$
DECLARE
  digits TEXT;
BEGIN
  -- Remove everything except digits
  digits := regexp_replace(raw_phone, '[^0-9]', '', 'g');

  -- Empty or too short — return NULL
  IF length(digits) < 8 THEN
    RETURN NULL;
  END IF;

  -- Already has country code 55
  IF left(digits, 2) = '55' THEN
    RETURN '+' || digits;
  END IF;

  -- 11 digits: DDD + 9 + 8 digits (Brazilian mobile without country code)
  IF length(digits) = 11 THEN
    RETURN '+55' || digits;
  END IF;

  -- 10 digits: DDD + 8 digits (Brazilian landline without country code)
  IF length(digits) = 10 THEN
    RETURN '+55' || digits;
  END IF;

  -- 9 digits: mobile without DDD — return as-is with +55
  IF length(digits) = 9 THEN
    RETURN '+55' || digits;
  END IF;

  -- 8 digits: landline without DDD — return as-is with +55
  IF length(digits) = 8 THEN
    RETURN '+55' || digits;
  END IF;

  -- Fallback: prefix with +
  RETURN '+' || digits;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- ============================================================
-- TRIGGER: normalize phone on businesses insert/update
-- ============================================================
CREATE OR REPLACE FUNCTION public.set_normalized_phone()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.phone IS NOT NULL THEN
    NEW.normalized_phone := public.normalize_phone(NEW.phone);
  ELSE
    NEW.normalized_phone := NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_businesses_normalized_phone
  BEFORE INSERT OR UPDATE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.set_normalized_phone();

-- ============================================================
-- FILAS DE PROCESSAMENTO ASSÍNCRONO (pgmq)
-- NOTE: pgmq must be enabled in Supabase dashboard > Database > Extensions
-- ============================================================
DO $$
BEGIN
  PERFORM pgmq.create('business_discovery');
EXCEPTION WHEN OTHERS THEN
  NULL; -- Queue already exists or pgmq not available
END;
$$;

DO $$
BEGIN
  PERFORM pgmq.create('website_analysis');
EXCEPTION WHEN OTHERS THEN
  NULL;
END;
$$;

DO $$
BEGIN
  PERFORM pgmq.create('ai_qualification');
EXCEPTION WHEN OTHERS THEN
  NULL;
END;
$$;

DO $$
BEGIN
  PERFORM pgmq.create('message_processing');
EXCEPTION WHEN OTHERS THEN
  NULL;
END;
$$;

DO $$
BEGIN
  PERFORM pgmq.create('proposal_generation');
EXCEPTION WHEN OTHERS THEN
  NULL;
END;
$$;
