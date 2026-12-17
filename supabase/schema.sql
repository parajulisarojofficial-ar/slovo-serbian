-- ==============================================================================
-- Slovo (Слово) Serbian Learning PWA — Hardened Auth & Progress Schema
-- Mirrors Super Typist security architecture:
--   Tables: slovo_users, slovo_verification_codes, slovo_sessions,
--           slovo_progress, slovo_rate_limits
--   Security: RLS enabled + ALL privileges revoked from PUBLIC/anon/authenticated.
--             Only serverless backend APIs via service_role may read/write.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Registered Slovo Learners
CREATE TABLE IF NOT EXISTS public.slovo_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (
    length(email) >= 5
    AND length(email) <= 254
    AND email = lower(trim(email))
  ),
  display_name text NOT NULL CHECK (
    length(trim(display_name)) >= 1
    AND length(trim(display_name)) <= 80
  ),
  password_hash text NOT NULL CHECK (length(password_hash) >= 60),
  is_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz
);

-- 2. Hashed 6-Digit Email Verification & Password Reset Codes
CREATE TABLE IF NOT EXISTS public.slovo_verification_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (email = lower(trim(email))),
  purpose text NOT NULL CHECK (purpose IN ('signup', 'reset')),
  code_hash text NOT NULL CHECK (length(code_hash) = 64),
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts >= 0 AND attempts <= 10),
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_slovo_verification_email_purpose
  ON public.slovo_verification_codes (email, purpose, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_slovo_verification_expires
  ON public.slovo_verification_codes (expires_at);

-- 3. Server-Side Revocable Sessions (Token Stored Only as HMAC SHA-256 Hash)
CREATE TABLE IF NOT EXISTS public.slovo_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.slovo_users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE CHECK (length(token_hash) = 64),
  user_agent text,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_slovo_sessions_user
  ON public.slovo_sessions (user_id);

CREATE INDEX IF NOT EXISTS idx_slovo_sessions_expires
  ON public.slovo_sessions (expires_at);

-- 4. Per-User Slovo A0-C1 Learning Progress
CREATE TABLE IF NOT EXISTS public.slovo_progress (
  user_id uuid PRIMARY KEY REFERENCES public.slovo_users(id) ON DELETE CASCADE,
  xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  streak_days integer NOT NULL DEFAULT 0 CHECK (streak_days >= 0),
  last_practice_date date,
  script_mode text NOT NULL DEFAULT 'dual' CHECK (script_mode IN ('cyrillic', 'latin', 'dual')),
  last_unit_id text,
  last_item_index integer NOT NULL DEFAULT 0 CHECK (last_item_index >= 0),
  completed_units jsonb NOT NULL DEFAULT '{}'::jsonb,
  completed_items jsonb NOT NULL DEFAULT '{}'::jsonb,
  weak_items jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.set_slovo_progress_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  new.updated_at = now();
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS trg_slovo_progress_updated_at ON public.slovo_progress;
CREATE TRIGGER trg_slovo_progress_updated_at
BEFORE UPDATE ON public.slovo_progress
FOR EACH ROW
EXECUTE FUNCTION public.set_slovo_progress_updated_at();

CREATE INDEX IF NOT EXISTS idx_slovo_progress_updated_at
  ON public.slovo_progress (updated_at DESC);

-- 5. Distributed Rate-Limit Buckets (Safe Across Serverless Cold Starts)
CREATE TABLE IF NOT EXISTS public.slovo_rate_limits (
  bucket_key text PRIMARY KEY,
  hits integer NOT NULL DEFAULT 1 CHECK (hits >= 0),
  reset_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_slovo_rate_limits_reset
  ON public.slovo_rate_limits (reset_at);

-- 6. Atomic Rate-Limit Check RPC (Callable ONLY by service_role)
CREATE OR REPLACE FUNCTION public.slovo_check_rate_limit(
  p_bucket text,
  p_limit integer,
  p_window_seconds integer
)
RETURNS TABLE(allowed boolean, remaining integer, retry_after integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := now();
  v_hits integer;
  v_reset timestamptz;
BEGIN
  DELETE FROM public.slovo_rate_limits WHERE reset_at < v_now - interval '1 hour';

  INSERT INTO public.slovo_rate_limits (bucket_key, hits, reset_at)
  VALUES (p_bucket, 1, v_now + make_interval(secs => p_window_seconds))
  ON CONFLICT (bucket_key) DO UPDATE SET
    hits = CASE
      WHEN public.slovo_rate_limits.reset_at <= v_now THEN 1
      ELSE public.slovo_rate_limits.hits + 1
    END,
    reset_at = CASE
      WHEN public.slovo_rate_limits.reset_at <= v_now THEN v_now + make_interval(secs => p_window_seconds)
      ELSE public.slovo_rate_limits.reset_at
    END
  RETURNING public.slovo_rate_limits.hits, public.slovo_rate_limits.reset_at
  INTO v_hits, v_reset;

  allowed := (v_hits <= p_limit);
  remaining := GREATEST(0, p_limit - v_hits);
  retry_after := GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_reset - v_now)))::integer);
  RETURN NEXT;
END;
$$;

-- 7. Strict RLS & Privilege Lockdown (Zero Public / Anon Access)
ALTER TABLE public.slovo_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slovo_verification_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slovo_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slovo_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.slovo_rate_limits ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.slovo_users FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.slovo_verification_codes FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.slovo_sessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.slovo_progress FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.slovo_rate_limits FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.slovo_users TO service_role;
GRANT ALL ON TABLE public.slovo_verification_codes TO service_role;
GRANT ALL ON TABLE public.slovo_sessions TO service_role;
GRANT ALL ON TABLE public.slovo_progress TO service_role;
GRANT ALL ON TABLE public.slovo_rate_limits TO service_role;

REVOKE ALL ON FUNCTION public.slovo_check_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.slovo_check_rate_limit(text, integer, integer) TO service_role;
