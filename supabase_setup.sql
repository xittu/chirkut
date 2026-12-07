-- =====================================================================
-- Chirkut (চিরকুট) - Supabase Database Setup & 3-Day Auto-Expiry RPCs
-- Run this script once in Supabase Dashboard -> SQL Editor -> New Query
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Main table (locked down with RLS; zero direct client table access)
CREATE TABLE IF NOT EXISTS public.chirkut_gifts (
  id text PRIMARY KEY,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '3 days'),
  passcode_hash text NOT NULL,
  creator_token_hash text NOT NULL,
  reply_token_hash text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  replies jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chirkut_gifts_expires_at
  ON public.chirkut_gifts (expires_at);

ALTER TABLE public.chirkut_gifts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.chirkut_gifts FROM anon, authenticated;

-- 2. Create a new Draft or Published Gift (auto-expires in 3 days)
CREATE OR REPLACE FUNCTION public.create_chirkut_gift(
  p_status text,
  p_passcode text,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_status text;
  v_pin text;
  v_id text;
  v_creator_token text;
  v_now timestamptz := now();
  v_expires timestamptz := v_now + interval '3 days';
  v_clean_payload jsonb;
  v_unlock_at timestamptz;
BEGIN
  DELETE FROM public.chirkut_gifts WHERE expires_at <= v_now;

  v_status := CASE WHEN p_status = 'draft' THEN 'draft' ELSE 'published' END;
  v_pin := btrim(COALESCE(p_passcode, ''));
  IF v_pin !~ '^\d{4}$' THEN
    RAISE EXCEPTION 'INVALID_PIN';
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'INVALID_PAYLOAD';
  END IF;

  IF COALESCE((p_payload->>'unlockScheduleEnabled')::boolean, false)
     AND NULLIF(btrim(COALESCE(p_payload->>'unlockAt', '')), '') IS NOT NULL THEN
    BEGIN
      v_unlock_at := (p_payload->>'unlockAt')::timestamptz;
    EXCEPTION WHEN OTHERS THEN
      RAISE EXCEPTION 'INVALID_UNLOCK_TIME';
    END;
    IF v_unlock_at > v_expires THEN
      RAISE EXCEPTION 'UNLOCK_AFTER_EXPIRY';
    END IF;
  END IF;

  v_id := 'chk-' || encode(gen_random_bytes(4), 'hex');
  v_creator_token := encode(gen_random_bytes(16), 'hex');
  v_clean_payload := p_payload
    - 'passcode'
    - 'id'
    - 'createdAt'
    - 'creatorToken'
    - 'replyToken'
    - 'replies';

  INSERT INTO public.chirkut_gifts (
    id,
    status,
    expires_at,
    passcode_hash,
    creator_token_hash,
    payload,
    replies,
    created_at,
    updated_at
  ) VALUES (
    v_id,
    v_status,
    v_expires,
    crypt(v_pin, gen_salt('bf', 8)),
    encode(digest(v_creator_token, 'sha256'), 'hex'),
    v_clean_payload,
    '[]'::jsonb,
    v_now,
    v_now
  );

  RETURN jsonb_build_object(
    'id', v_id,
    'status', v_status,
    'createdAt', v_now,
    'updatedAt', v_now,
    'expiresAt', v_expires,
    'creatorToken', v_creator_token
  );
END;
$$;

-- 3. Fetch public lock screen metadata (never exposes letter/secrets)
CREATE OR REPLACE FUNCTION public.get_chirkut_lock_meta(p_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_id text := btrim(COALESCE(p_id, ''));
  v_rec public.chirkut_gifts%ROWTYPE;
BEGIN
  IF v_id !~ '^[a-z0-9-]{4,40}$' THEN
    RAISE EXCEPTION 'GIFT_NOT_FOUND';
  END IF;

  SELECT * INTO v_rec FROM public.chirkut_gifts WHERE id = v_id;

  IF NOT FOUND THEN
    DELETE FROM public.chirkut_gifts WHERE expires_at <= now();
    RAISE EXCEPTION 'GIFT_NOT_FOUND';
  END IF;

  IF v_rec.expires_at <= now() THEN
    DELETE FROM public.chirkut_gifts WHERE id = v_id OR expires_at <= now();
    RAISE EXCEPTION 'GIFT_EXPIRED';
  END IF;

  IF v_rec.status = 'draft' THEN
    RAISE EXCEPTION 'GIFT_DRAFT';
  END IF;

  RETURN jsonb_build_object(
    'id', v_rec.id,
    'occasion', COALESCE(v_rec.payload->>'occasion', 'birthday'),
    'customOccasionName', NULLIF(v_rec.payload->>'customOccasionName', ''),
    'theme', COALESCE(v_rec.payload->>'theme', 'rose'),
    'language', COALESCE(v_rec.payload->>'language', 'en'),
    'recipientName', COALESCE(v_rec.payload->>'recipientName', 'My Favorite Person'),
    'senderName', COALESCE(v_rec.payload->>'senderName', 'Yours Truly'),
    'lockTitle', COALESCE(v_rec.payload->>'lockTitle', 'Enter our secret code'),
    'lockSubtitle', COALESCE(v_rec.payload->>'lockSubtitle', ''),
    'passcodeHint', COALESCE(v_rec.payload->>'passcodeHint', ''),
    'unlockScheduleEnabled', COALESCE((v_rec.payload->>'unlockScheduleEnabled')::boolean, false)
      AND NULLIF(v_rec.payload->>'unlockAt', '') IS NOT NULL,
    'unlockAt', NULLIF(v_rec.payload->>'unlockAt', ''),
    'unlockScheduleNote', COALESCE(v_rec.payload->>'unlockScheduleNote', ''),
    'photoOneUrl', COALESCE(v_rec.payload->>'photoOneUrl', ''),
    'photoTwoUrl', COALESCE(v_rec.payload->>'photoTwoUrl', ''),
    'passcodeLength', 4
  );
END;
$$;

-- 4. Verify 4-digit PIN & unlock full gift experience
CREATE OR REPLACE FUNCTION public.unlock_chirkut_gift(
  p_id text,
  p_passcode text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_id text := btrim(COALESCE(p_id, ''));
  v_pin text := btrim(COALESCE(p_passcode, ''));
  v_rec public.chirkut_gifts%ROWTYPE;
  v_reply_token text;
  v_unlock_at timestamptz;
BEGIN
  IF v_id !~ '^[a-z0-9-]{4,40}$' THEN
    RAISE EXCEPTION 'GIFT_NOT_FOUND';
  END IF;

  SELECT * INTO v_rec FROM public.chirkut_gifts WHERE id = v_id;

  IF NOT FOUND THEN
    DELETE FROM public.chirkut_gifts WHERE expires_at <= now();
    RAISE EXCEPTION 'GIFT_NOT_FOUND';
  END IF;

  IF v_rec.expires_at <= now() THEN
    DELETE FROM public.chirkut_gifts WHERE id = v_id OR expires_at <= now();
    RAISE EXCEPTION 'GIFT_EXPIRED';
  END IF;

  IF v_rec.status = 'draft' THEN
    RAISE EXCEPTION 'GIFT_DRAFT';
  END IF;

  IF COALESCE((v_rec.payload->>'unlockScheduleEnabled')::boolean, false)
     AND NULLIF(v_rec.payload->>'unlockAt', '') IS NOT NULL THEN
    BEGIN
      v_unlock_at := (v_rec.payload->>'unlockAt')::timestamptz;
      IF v_unlock_at > now() THEN
        RAISE EXCEPTION 'GIFT_TIME_LOCKED';
      END IF;
    EXCEPTION
      WHEN SQLSTATE 'P0001' THEN
        RAISE;
      WHEN OTHERS THEN
        NULL;
    END;
  END IF;

  IF v_pin !~ '^\d{4}$' OR crypt(v_pin, v_rec.passcode_hash) <> v_rec.passcode_hash THEN
    RAISE EXCEPTION 'WRONG_PIN';
  END IF;

  v_reply_token := encode(gen_random_bytes(16), 'hex');
  UPDATE public.chirkut_gifts
  SET reply_token_hash = encode(digest(v_reply_token, 'sha256'), 'hex')
  WHERE id = v_id;

  RETURN (v_rec.payload - 'passcode')
    || jsonb_build_object(
      'id', v_rec.id,
      'createdAt', v_rec.created_at,
      'replyToken', v_reply_token
    );
END;
$$;

-- 5. Recipient submits a Thank-You reply using their reply token
CREATE OR REPLACE FUNCTION public.submit_chirkut_reply(
  p_id text,
  p_reply_token text,
  p_reaction text,
  p_message text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_id text := btrim(COALESCE(p_id, ''));
  v_token text := btrim(COALESCE(p_reply_token, ''));
  v_rec public.chirkut_gifts%ROWTYPE;
  v_msg text;
  v_reaction text;
  v_reply jsonb;
  v_next_replies jsonb;
BEGIN
  IF v_id !~ '^[a-z0-9-]{4,40}$' THEN
    RAISE EXCEPTION 'GIFT_NOT_FOUND';
  END IF;

  SELECT * INTO v_rec FROM public.chirkut_gifts WHERE id = v_id;

  IF NOT FOUND THEN
    DELETE FROM public.chirkut_gifts WHERE expires_at <= now();
    RAISE EXCEPTION 'GIFT_NOT_FOUND';
  END IF;

  IF v_rec.expires_at <= now() THEN
    DELETE FROM public.chirkut_gifts WHERE id = v_id OR expires_at <= now();
    RAISE EXCEPTION 'GIFT_EXPIRED';
  END IF;

  IF v_rec.status = 'draft' THEN
    RAISE EXCEPTION 'GIFT_NOT_FOUND';
  END IF;

  IF v_token = ''
     OR v_rec.reply_token_hash IS NULL
     OR encode(digest(v_token, 'sha256'), 'hex') <> v_rec.reply_token_hash THEN
    RAISE EXCEPTION 'UNAUTHORIZED_REPLY';
  END IF;

  v_msg := left(btrim(COALESCE(p_message, '')), 500);
  IF length(v_msg) = 0 THEN
    RAISE EXCEPTION 'EMPTY_MESSAGE';
  END IF;

  v_reaction := CASE
    WHEN p_reaction IN ('loved', 'teary', 'best', 'hug') THEN p_reaction
    ELSE 'loved'
  END;

  v_reply := jsonb_build_object(
    'id', encode(gen_random_bytes(4), 'hex'),
    'reaction', v_reaction,
    'message', v_msg,
    'createdAt', now()
  );

  SELECT COALESCE(jsonb_agg(elem ORDER BY ord), '[]'::jsonb)
  INTO v_next_replies
  FROM (
    SELECT elem, ord
    FROM jsonb_array_elements(COALESCE(v_rec.replies, '[]'::jsonb) || jsonb_build_array(v_reply)) WITH ORDINALITY AS t(elem, ord)
    ORDER BY ord DESC
    LIMIT 30
  ) sub;

  UPDATE public.chirkut_gifts
  SET replies = v_next_replies,
      updated_at = now()
  WHERE id = v_id;

  RETURN v_reply;
END;
$$;

-- 6. Sender Portal: open Draft for editing & inspect Replies using Temporary ID + PIN (or token)
CREATE OR REPLACE FUNCTION public.creator_access_chirkut(
  p_id text,
  p_creator_token text DEFAULT NULL,
  p_passcode text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_id text := btrim(COALESCE(p_id, ''));
  v_token text := btrim(COALESCE(p_creator_token, ''));
  v_pin text := btrim(COALESCE(p_passcode, ''));
  v_rec public.chirkut_gifts%ROWTYPE;
  v_token_ok boolean := false;
  v_pin_ok boolean := false;
  v_session_token text;
BEGIN
  IF v_id !~ '^[a-z0-9-]{4,40}$' THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  SELECT * INTO v_rec FROM public.chirkut_gifts WHERE id = v_id;

  IF NOT FOUND THEN
    DELETE FROM public.chirkut_gifts WHERE expires_at <= now();
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  IF v_rec.expires_at <= now() THEN
    DELETE FROM public.chirkut_gifts WHERE id = v_id OR expires_at <= now();
    RAISE EXCEPTION 'GIFT_EXPIRED';
  END IF;

  v_token_ok := (v_token <> '')
    AND (encode(digest(v_token, 'sha256'), 'hex') = v_rec.creator_token_hash);
  v_pin_ok := (v_pin ~ '^\d{4}$')
    AND (crypt(v_pin, v_rec.passcode_hash) = v_rec.passcode_hash);

  IF NOT (v_token_ok OR v_pin_ok) THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  IF v_token_ok THEN
    v_session_token := v_token;
  ELSE
    v_session_token := encode(gen_random_bytes(16), 'hex');
    UPDATE public.chirkut_gifts
    SET creator_token_hash = encode(digest(v_session_token, 'sha256'), 'hex')
    WHERE id = v_id;
  END IF;

  RETURN jsonb_build_object(
    'gift', (v_rec.payload - 'passcode') || jsonb_build_object(
      'id', v_rec.id,
      'createdAt', v_rec.created_at,
      'passcode', CASE WHEN v_pin_ok THEN v_pin ELSE '' END
    ),
    'status', v_rec.status,
    'createdAt', v_rec.created_at,
    'updatedAt', v_rec.updated_at,
    'expiresAt', v_rec.expires_at,
    'recipientName', COALESCE(v_rec.payload->>'recipientName', 'My Favorite Person'),
    'replies', COALESCE(v_rec.replies, '[]'::jsonb),
    'creatorToken', v_session_token
  );
END;
$$;

-- 7. Update an existing Draft or Published Gift
CREATE OR REPLACE FUNCTION public.update_chirkut_gift(
  p_id text,
  p_creator_token text DEFAULT NULL,
  p_passcode text DEFAULT NULL,
  p_status text DEFAULT NULL,
  p_payload jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_id text := btrim(COALESCE(p_id, ''));
  v_token text := btrim(COALESCE(p_creator_token, ''));
  v_pin text := btrim(COALESCE(p_passcode, ''));
  v_rec public.chirkut_gifts%ROWTYPE;
  v_token_ok boolean := false;
  v_pin_ok boolean := false;
  v_next_pin text;
  v_next_passcode_hash text;
  v_next_status text;
  v_clean_payload jsonb;
  v_unlock_at timestamptz;
  v_now timestamptz := now();
  v_session_token text;
BEGIN
  IF v_id !~ '^[a-z0-9-]{4,40}$' THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  SELECT * INTO v_rec FROM public.chirkut_gifts WHERE id = v_id;

  IF NOT FOUND THEN
    DELETE FROM public.chirkut_gifts WHERE expires_at <= v_now;
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  IF v_rec.expires_at <= v_now THEN
    DELETE FROM public.chirkut_gifts WHERE id = v_id OR expires_at <= v_now;
    RAISE EXCEPTION 'GIFT_EXPIRED';
  END IF;

  v_token_ok := (v_token <> '')
    AND (encode(digest(v_token, 'sha256'), 'hex') = v_rec.creator_token_hash);
  v_pin_ok := (v_pin ~ '^\d{4}$')
    AND (crypt(v_pin, v_rec.passcode_hash) = v_rec.passcode_hash);

  IF NOT (v_token_ok OR v_pin_ok) THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'INVALID_PAYLOAD';
  END IF;

  IF COALESCE((p_payload->>'unlockScheduleEnabled')::boolean, false)
     AND NULLIF(btrim(COALESCE(p_payload->>'unlockAt', '')), '') IS NOT NULL THEN
    BEGIN
      v_unlock_at := (p_payload->>'unlockAt')::timestamptz;
    EXCEPTION WHEN OTHERS THEN
      RAISE EXCEPTION 'INVALID_UNLOCK_TIME';
    END;
    IF v_unlock_at > v_rec.expires_at THEN
      RAISE EXCEPTION 'UNLOCK_AFTER_EXPIRY';
    END IF;
  END IF;

  v_next_pin := btrim(COALESCE(p_payload->>'passcode', v_pin));
  IF v_next_pin ~ '^\d{4}$' THEN
    v_next_passcode_hash := crypt(v_next_pin, gen_salt('bf', 8));
  ELSE
    v_next_passcode_hash := v_rec.passcode_hash;
  END IF;

  v_next_status := CASE
    WHEN p_status IN ('draft', 'published') THEN p_status
    ELSE v_rec.status
  END;

  v_clean_payload := p_payload
    - 'passcode'
    - 'id'
    - 'createdAt'
    - 'creatorToken'
    - 'replyToken'
    - 'replies';

  IF v_token_ok THEN
    v_session_token := v_token;
  ELSE
    v_session_token := encode(gen_random_bytes(16), 'hex');
  END IF;

  UPDATE public.chirkut_gifts
  SET status = v_next_status,
      payload = v_clean_payload,
      passcode_hash = v_next_passcode_hash,
      creator_token_hash = CASE
        WHEN v_token_ok THEN creator_token_hash
        ELSE encode(digest(v_session_token, 'sha256'), 'hex')
      END,
      updated_at = v_now
  WHERE id = v_id;

  RETURN jsonb_build_object(
    'id', v_id,
    'status', v_next_status,
    'createdAt', v_rec.created_at,
    'updatedAt', v_now,
    'expiresAt', v_rec.expires_at,
    'creatorToken', v_session_token
  );
END;
$$;

-- 8. Grant execute permissions on RPCs only (table remains locked)
GRANT EXECUTE ON FUNCTION public.create_chirkut_gift(text, text, jsonb) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_chirkut_lock_meta(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.unlock_chirkut_gift(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_chirkut_reply(text, text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.creator_access_chirkut(text, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_chirkut_gift(text, text, text, text, jsonb) TO anon, authenticated;

-- 9. Optional automatic 30-minute cleanup via pg_cron (safe if pg_cron is unavailable)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE jobname = 'chirkut_purge_expired_gifts';
    PERFORM cron.schedule(
      'chirkut_purge_expired_gifts',
      '*/30 * * * *',
      'DELETE FROM public.chirkut_gifts WHERE expires_at <= now();'
    );
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    NULL;
END;
$$;
