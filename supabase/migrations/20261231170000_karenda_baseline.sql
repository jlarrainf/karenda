-- Karenda baseline for Supabase (spec 009).
-- Generated from the production schema dump taken on 2026-12-08; it replaces
-- the 16 InsForge migrations that had been applied to production.
-- It contains structure and access rules only, never user data.

SET check_function_bodies = false;

CREATE FUNCTION public.update_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
BEGIN
  NEW.updated_at = pg_catalog.now();
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.apply_canvas_review(p_review_item_id uuid, p_decision text, p_target_id uuid DEFAULT NULL::uuid, p_overrides jsonb DEFAULT '{}'::jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
DECLARE
  request_owner_id UUID := auth.uid();
  review_record public.canvas_review_items%ROWTYPE;
  course_record public.canvas_course_links%ROWTYPE;
  event_record public.events%ROWTYPE;
  resolved_subject_id UUID;
  resolved_event_id UUID;
  merged_data JSONB;
  subject_payload JSONB;
  snapshot JSONB;
BEGIN
  IF request_owner_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Se requiere una sesión autenticada.';
  END IF;

  IF p_decision NOT IN (
    'link_existing', 'create_subject', 'create_event', 'apply_update', 'ignore'
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'La decisión de revisión no es válida.';
  END IF;

  SELECT * INTO review_record
  FROM public.canvas_review_items
  WHERE id = p_review_item_id
    AND owner_id = request_owner_id
    AND status = 'pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'No se encontró la revisión pendiente.';
  END IF;

  IF p_decision = 'ignore' THEN
    UPDATE public.canvas_review_items
    SET status = 'ignored', resolved_at = NOW()
    WHERE id = review_record.id;
    RETURN jsonb_build_object('review_item_id', review_record.id, 'status', 'ignored');
  END IF;

  IF review_record.review_kind = 'course_mapping' THEN
    IF p_decision = 'link_existing' THEN
      IF p_target_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.subjects
        WHERE id = p_target_id AND owner_id = request_owner_id
      ) THEN
        RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'La asignatura elegida no está disponible.';
      END IF;
      resolved_subject_id := p_target_id;
    ELSIF p_decision = 'create_subject' THEN
      subject_payload := review_record.proposed_data || COALESCE(p_overrides, '{}'::JSONB);
      INSERT INTO public.subjects (owner_id, name, code, abbreviation, color)
      VALUES (
        request_owner_id,
        btrim(subject_payload->>'name'),
        btrim(subject_payload->>'code'),
        btrim(subject_payload->>'abbreviation'),
        COALESCE(NULLIF(subject_payload->>'color', ''), '#2F625A')
      )
      RETURNING id INTO resolved_subject_id;
    ELSE
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'La decisión no corresponde a un curso.';
    END IF;

    INSERT INTO public.canvas_course_links (
      connection_id,
      owner_id,
      canvas_course_id,
      subject_id,
      canvas_name,
      canvas_code,
      canvas_term_name,
      canvas_color,
      source_snapshot,
      applied_subject_snapshot
    ) VALUES (
      review_record.connection_id,
      request_owner_id,
      review_record.canvas_course_id,
      resolved_subject_id,
      review_record.title,
      review_record.proposed_data->>'code',
      review_record.proposed_data->>'term_name',
      NULLIF(review_record.proposed_data->>'color', ''),
      review_record.proposed_data,
      (
        SELECT jsonb_build_object(
          'name', name,
          'code', code,
          'abbreviation', abbreviation,
          'color', color
        )
        FROM public.subjects
        WHERE id = resolved_subject_id AND owner_id = request_owner_id
      )
    )
    ON CONFLICT (connection_id, canvas_course_id) DO UPDATE
    SET subject_id = EXCLUDED.subject_id,
        canvas_name = EXCLUDED.canvas_name,
        canvas_code = EXCLUDED.canvas_code,
        canvas_term_name = EXCLUDED.canvas_term_name,
        canvas_color = EXCLUDED.canvas_color,
        source_snapshot = EXCLUDED.source_snapshot,
        applied_subject_snapshot = EXCLUDED.applied_subject_snapshot,
        last_seen_at = NOW()
    RETURNING id INTO resolved_event_id;

    UPDATE public.canvas_review_items
    SET course_link_id = resolved_event_id
    WHERE owner_id = request_owner_id
      AND connection_id = review_record.connection_id
      AND canvas_course_id = review_record.canvas_course_id
      AND status = 'pending';

    UPDATE public.canvas_review_items
    SET status = 'applied', resolved_at = NOW()
    WHERE id = review_record.id;

    RETURN jsonb_build_object(
      'review_item_id', review_record.id,
      'status', 'applied',
      'subject_id', resolved_subject_id,
      'course_link_id', resolved_event_id
    );
  END IF;

  IF review_record.course_link_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Vincula primero la asignatura de Canvas.';
  END IF;

  SELECT * INTO course_record
  FROM public.canvas_course_links
  WHERE id = review_record.course_link_id
    AND owner_id = request_owner_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'La asignatura vinculada no está disponible.';
  END IF;

  merged_data := COALESCE(review_record.proposed_data->'changes', review_record.proposed_data)
    || COALESCE(p_overrides, '{}'::JSONB);

  IF p_decision = 'link_existing' THEN
    IF p_target_id IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Elige un evento de Karenda.';
    END IF;

    SELECT * INTO event_record
    FROM public.events
    WHERE id = p_target_id
      AND owner_id = request_owner_id
      AND kind = 'academic'
      AND subject_id = course_record.subject_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'El evento elegido no está disponible.';
    END IF;
    resolved_event_id := event_record.id;

    UPDATE public.events
    SET academic_activity_type = COALESCE(
      NULLIF(p_overrides->>'academic_activity_type', ''),
      review_record.academic_activity_type,
      academic_activity_type
    )
    WHERE id = resolved_event_id;
  ELSIF p_decision = 'create_event' THEN
    IF NULLIF(merged_data->>'start_at', '') IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'La actividad necesita una fecha antes de crear el evento.';
    END IF;

    INSERT INTO public.events (
      owner_id,
      kind,
      title,
      subject_id,
      personal_group_id,
      start_at,
      end_at,
      is_all_day,
      status,
      location,
      description,
      academic_activity_type
    ) VALUES (
      request_owner_id,
      'academic',
      btrim(merged_data->>'title'),
      course_record.subject_id,
      NULL,
      (merged_data->>'start_at')::TIMESTAMPTZ,
      NULLIF(merged_data->>'end_at', '')::TIMESTAMPTZ,
      COALESCE((merged_data->>'is_all_day')::BOOLEAN, FALSE),
      CASE WHEN merged_data->>'status' = 'completed' THEN 'completed' ELSE 'pending' END,
      NULLIF(merged_data->>'location', ''),
      NULLIF(merged_data->>'description', ''),
      COALESCE(
        NULLIF(merged_data->>'academic_activity_type', ''),
        review_record.academic_activity_type,
        'other'
      )
    )
    RETURNING id INTO resolved_event_id;
  ELSIF p_decision = 'apply_update' THEN
    resolved_event_id := COALESCE(
      p_target_id,
      NULLIF(review_record.proposed_data->>'event_id', '')::UUID,
      (
        SELECT event_id
        FROM public.canvas_item_links
        WHERE connection_id = review_record.connection_id
          AND canvas_item_type = review_record.canvas_item_type
          AND canvas_item_id = review_record.canvas_item_id
      )
    );

    IF resolved_event_id IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'Elige el evento que debe actualizarse.';
    END IF;

    SELECT * INTO event_record
    FROM public.events
    WHERE id = resolved_event_id
      AND owner_id = request_owner_id
      AND kind = 'academic'
      AND subject_id = course_record.subject_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = '23503', MESSAGE = 'El evento que debe actualizarse no está disponible.';
    END IF;

    IF review_record.review_kind <> 'source_removed' THEN
      UPDATE public.events
      SET title = CASE WHEN merged_data ? 'title' THEN btrim(merged_data->>'title') ELSE title END,
          start_at = CASE WHEN merged_data ? 'start_at' THEN (merged_data->>'start_at')::TIMESTAMPTZ ELSE start_at END,
          end_at = CASE WHEN merged_data ? 'end_at' THEN NULLIF(merged_data->>'end_at', '')::TIMESTAMPTZ ELSE end_at END,
          is_all_day = CASE WHEN merged_data ? 'is_all_day' THEN (merged_data->>'is_all_day')::BOOLEAN ELSE is_all_day END,
          status = CASE
            WHEN status = 'completed' THEN 'completed'
            WHEN merged_data->>'status' = 'completed' THEN 'completed'
            ELSE status
          END,
          location = CASE WHEN merged_data ? 'location' THEN NULLIF(merged_data->>'location', '') ELSE location END,
          description = CASE WHEN merged_data ? 'description' THEN NULLIF(merged_data->>'description', '') ELSE description END,
          academic_activity_type = CASE
            WHEN merged_data ? 'academic_activity_type'
              THEN NULLIF(merged_data->>'academic_activity_type', '')
            ELSE COALESCE(review_record.academic_activity_type, academic_activity_type)
          END
      WHERE id = resolved_event_id;
    END IF;
  ELSE
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'La decisión no corresponde a una actividad.';
  END IF;

  SELECT jsonb_build_object(
    'title', title,
    'start_at', start_at,
    'end_at', end_at,
    'is_all_day', is_all_day,
    'status', status,
    'location', location,
    'description', description,
    'academic_activity_type', academic_activity_type
  ) INTO snapshot
  FROM public.events
  WHERE id = resolved_event_id AND owner_id = request_owner_id;

  INSERT INTO public.canvas_item_links (
    connection_id,
    owner_id,
    course_link_id,
    canvas_item_type,
    canvas_item_id,
    event_id,
    source_url,
    academic_activity_type,
    source_snapshot,
    applied_event_snapshot,
    last_source_hash,
    last_seen_at
  ) VALUES (
    review_record.connection_id,
    request_owner_id,
    review_record.course_link_id,
    review_record.canvas_item_type,
    review_record.canvas_item_id,
    resolved_event_id,
    review_record.source_url,
    COALESCE(
      NULLIF(merged_data->>'academic_activity_type', ''),
      review_record.academic_activity_type
    ),
    COALESCE(review_record.proposed_data->'remote', review_record.proposed_data),
    snapshot,
    review_record.source_hash,
    NOW()
  )
  ON CONFLICT (connection_id, canvas_item_type, canvas_item_id) DO UPDATE
  SET course_link_id = EXCLUDED.course_link_id,
      event_id = EXCLUDED.event_id,
      source_url = EXCLUDED.source_url,
      academic_activity_type = EXCLUDED.academic_activity_type,
      source_snapshot = EXCLUDED.source_snapshot,
      applied_event_snapshot = EXCLUDED.applied_event_snapshot,
      last_source_hash = EXCLUDED.last_source_hash,
      last_seen_at = NOW();

  UPDATE public.canvas_review_items
  SET status = 'applied', resolved_at = NOW()
  WHERE id = review_record.id;

  RETURN jsonb_build_object(
    'review_item_id', review_record.id,
    'status', 'applied',
    'event_id', resolved_event_id
  );
END;
$$;

CREATE FUNCTION public.canvas_course_links_activate_on_subject_change() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.subject_id IS DISTINCT FROM OLD.subject_id THEN
    NEW.active := TRUE;
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.capture_ignored_canvas_review_baseline() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
  IF OLD.status = 'pending'
     AND NEW.status = 'ignored'
     AND NEW.canvas_item_type IS NOT NULL
     AND NEW.canvas_item_id IS NOT NULL THEN
    UPDATE public.canvas_item_links AS item_link
    SET source_snapshot = COALESCE(NEW.proposed_data->'remote', NEW.proposed_data),
        applied_event_snapshot = CASE
          WHEN item_link.event_id IS NULL THEN item_link.applied_event_snapshot
          ELSE COALESCE(
            (
              SELECT jsonb_build_object(
                'title', event.title,
                'start_at', event.start_at,
                'end_at', event.end_at,
                'is_all_day', event.is_all_day,
                'status', event.status,
                'location', event.location,
                'description', event.description,
                'academic_activity_type', event.academic_activity_type
              )
              FROM public.events AS event
              WHERE event.id = item_link.event_id
                AND event.owner_id = NEW.owner_id
            ),
            item_link.applied_event_snapshot
          )
        END,
        last_source_hash = COALESCE(NEW.source_hash, item_link.last_source_hash),
        last_seen_at = NOW()
    WHERE item_link.connection_id = NEW.connection_id
      AND item_link.owner_id = NEW.owner_id
      AND item_link.canvas_item_type = NEW.canvas_item_type
      AND item_link.canvas_item_id = NEW.canvas_item_id;
  END IF;

  RETURN NEW;
END;
$$;

CREATE FUNCTION public.consume_device_pairing_attempt(p_rate_key_hash text, p_limit integer DEFAULT 12, p_window_seconds integer DEFAULT 60) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $_$
DECLARE
  allowed BOOLEAN;
BEGIN
  IF p_rate_key_hash IS NULL
     OR p_rate_key_hash !~ '^[0-9a-f]{64}$'
     OR p_limit < 1
     OR p_window_seconds < 1 THEN
    RETURN FALSE;
  END IF;

  DELETE FROM public.device_pairing_rate_limits
  WHERE updated_at < NOW() - INTERVAL '1 day';

  INSERT INTO public.device_pairing_rate_limits (
    rate_key_hash,
    window_started_at,
    attempt_count,
    updated_at
  )
  VALUES (p_rate_key_hash, NOW(), 1, NOW())
  ON CONFLICT (rate_key_hash) DO UPDATE
  SET
    window_started_at = CASE
      WHEN NOW() >= device_pairing_rate_limits.window_started_at
        + (p_window_seconds * INTERVAL '1 second')
        THEN NOW()
      ELSE device_pairing_rate_limits.window_started_at
    END,
    attempt_count = CASE
      WHEN NOW() >= device_pairing_rate_limits.window_started_at
        + (p_window_seconds * INTERVAL '1 second')
        THEN 1
      ELSE device_pairing_rate_limits.attempt_count + 1
    END,
    updated_at = NOW()
  RETURNING attempt_count <= p_limit INTO allowed;

  RETURN COALESCE(allowed, FALSE);
END;
$_$;

CREATE FUNCTION public.mcp_claim_idempotency(p_key_hash text, p_owner_id uuid, p_grant_id uuid, p_tool_name text, p_request_hash text) RETURNS TABLE(claim_state text, cached_response jsonb)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $_$
DECLARE
  v_receipt public.mcp_idempotency_receipts%ROWTYPE;
BEGIN
  IF p_key_hash IS NULL OR p_key_hash !~ '^[0-9a-f]{64}$'
     OR p_request_hash IS NULL OR p_request_hash !~ '^[0-9a-f]{64}$'
     OR p_owner_id IS NULL OR p_grant_id IS NULL
     OR p_tool_name IS NULL OR length(p_tool_name) NOT BETWEEN 1 AND 120 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid idempotency parameters.';
  END IF;

  DELETE FROM public.mcp_idempotency_receipts AS expired
  WHERE expired.key_hash = p_key_hash AND expired.expires_at <= NOW();

  INSERT INTO public.mcp_idempotency_receipts (
    key_hash, owner_id, grant_id, tool_name, request_hash,
    status, response, expires_at
  ) VALUES (
    p_key_hash, p_owner_id, p_grant_id, p_tool_name, p_request_hash,
    'in_progress', NULL, NOW() + INTERVAL '30 days'
  )
  ON CONFLICT (key_hash) DO NOTHING;

  IF FOUND THEN
    RETURN QUERY SELECT 'claimed'::TEXT, NULL::JSONB;
    RETURN;
  END IF;

  SELECT receipt.* INTO v_receipt
  FROM public.mcp_idempotency_receipts AS receipt
  WHERE receipt.key_hash = p_key_hash
  FOR UPDATE;

  IF NOT FOUND OR v_receipt.owner_id <> p_owner_id
     OR v_receipt.grant_id <> p_grant_id
     OR v_receipt.tool_name <> p_tool_name
     OR v_receipt.request_hash <> p_request_hash THEN
    RETURN QUERY SELECT 'conflict'::TEXT, NULL::JSONB;
    RETURN;
  END IF;

  IF v_receipt.status = 'completed' THEN
    RETURN QUERY SELECT 'replay'::TEXT, v_receipt.response;
    RETURN;
  END IF;

  RETURN QUERY SELECT 'in_progress'::TEXT, NULL::JSONB;
END;
$_$;

CREATE FUNCTION public.mcp_complete_idempotency(p_key_hash text, p_request_hash text, p_response jsonb) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $_$
DECLARE
  v_updated INTEGER;
BEGIN
  IF p_key_hash IS NULL OR p_key_hash !~ '^[0-9a-f]{64}$'
     OR p_request_hash IS NULL OR p_request_hash !~ '^[0-9a-f]{64}$'
     OR p_response IS NULL OR octet_length(p_response::TEXT) > 65536 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid idempotency response.';
  END IF;

  UPDATE public.mcp_idempotency_receipts
  SET status = 'completed', response = p_response
  WHERE key_hash = p_key_hash
    AND request_hash = p_request_hash
    AND status = 'in_progress'
    AND expires_at > NOW();
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$_$;

CREATE FUNCTION public.mcp_consume_rate_limit(p_bucket_key text, p_window_seconds integer, p_limit integer) RETURNS TABLE(allowed boolean, remaining integer, reset_at timestamp with time zone)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $_$
DECLARE
  v_window_started_at TIMESTAMPTZ;
  v_request_count INTEGER;
BEGIN
  IF p_bucket_key IS NULL OR p_bucket_key !~ '^[0-9a-f]{64}$'
     OR p_window_seconds NOT BETWEEN 1 AND 3600
     OR p_limit NOT BETWEEN 1 AND 10000 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid rate limit parameters.';
  END IF;

  v_window_started_at := to_timestamp(
    floor(extract(epoch FROM NOW()) / p_window_seconds) * p_window_seconds
  );

  INSERT INTO public.mcp_rate_limit_buckets AS bucket (
    bucket_key, window_started_at, request_count, updated_at
  ) VALUES (
    p_bucket_key, v_window_started_at, 1, NOW()
  )
  ON CONFLICT (bucket_key, window_started_at)
  DO UPDATE SET
    request_count = bucket.request_count + 1,
    updated_at = NOW()
  RETURNING request_count INTO v_request_count;

  DELETE FROM public.mcp_rate_limit_buckets
  WHERE window_started_at < NOW() - INTERVAL '2 days';

  RETURN QUERY SELECT
    v_request_count <= p_limit,
    greatest(p_limit - v_request_count, 0),
    v_window_started_at + make_interval(secs => p_window_seconds);
END;
$_$;

CREATE FUNCTION public.prevent_owner_change() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id THEN
    RAISE EXCEPTION USING MESSAGE = 'El propietario no puede cambiarse.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE FUNCTION public.prevent_personal_group_delete_with_notes() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.notes
    WHERE target_type = 'personal_group'
      AND target_id = OLD.id
  ) THEN
    RAISE EXCEPTION USING MESSAGE =
      'No se puede eliminar el grupo personal porque tiene notas asociadas.';
  END IF;

  RETURN OLD;
END;
$$;

CREATE FUNCTION public.prevent_subject_delete_with_notes() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.notes
    WHERE target_type = 'subject'
      AND target_id = OLD.id
  ) THEN
    RAISE EXCEPTION USING MESSAGE =
      'No se puede eliminar la asignatura porque tiene notas asociadas.';
  END IF;

  RETURN OLD;
END;
$$;

CREATE FUNCTION public.redeem_device_pairing_code(p_code_hash text, p_token_hash text) RETURNS TABLE(id uuid, label text, scopes text[], created_at timestamp with time zone, updated_at timestamp with time zone, last_used_at timestamp with time zone, revoked_at timestamp with time zone, expires_at timestamp with time zone)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $_$
DECLARE
  pairing_id UUID;
  pairing_owner_id UUID;
  pairing_label TEXT;
  pairing_scopes TEXT[];
BEGIN
  IF p_code_hash IS NULL
     OR p_code_hash !~ '^[0-9a-f]{64}$'
     OR p_token_hash IS NULL
     OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0002',
      MESSAGE = 'El código de emparejamiento no es válido.';
  END IF;

  SELECT d.id, d.owner_id, d.label, d.scopes
  INTO pairing_id, pairing_owner_id, pairing_label, pairing_scopes
  FROM public.device_pairing_codes AS d
  WHERE d.code_hash = p_code_hash
    AND d.consumed_at IS NULL
    AND d.expires_at > NOW()
  ORDER BY d.created_at DESC, d.id DESC
  LIMIT 1
  FOR UPDATE;

  IF pairing_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0002',
      MESSAGE = 'El código de emparejamiento no es válido o ya venció.';
  END IF;

  UPDATE public.device_pairing_codes
  SET consumed_at = NOW()
  WHERE device_pairing_codes.id = pairing_id;

  RETURN QUERY
  INSERT INTO public.device_tokens (owner_id, token_hash, label, scopes)
  VALUES (pairing_owner_id, p_token_hash, pairing_label, pairing_scopes)
  RETURNING
    device_tokens.id,
    device_tokens.label,
    device_tokens.scopes,
    device_tokens.created_at,
    device_tokens.updated_at,
    device_tokens.last_used_at,
    device_tokens.revoked_at,
    device_tokens.expires_at;
END;
$_$;

CREATE FUNCTION public.rotate_device_token(p_token_id uuid, p_token_hash text, p_label text, p_scopes text[]) RETURNS TABLE(id uuid, label text, scopes text[], created_at timestamp with time zone, updated_at timestamp with time zone, last_used_at timestamp with time zone, revoked_at timestamp with time zone, expires_at timestamp with time zone)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
DECLARE
  request_owner_id UUID := auth.uid();
BEGIN
  IF request_owner_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'Se requiere una sesión autenticada.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.device_tokens
    WHERE device_tokens.id = p_token_id
      AND device_tokens.owner_id = request_owner_id
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0002',
      MESSAGE = 'No se encontró el dispositivo.';
  END IF;

  UPDATE public.device_tokens
  SET revoked_at = COALESCE(revoked_at, NOW())
  WHERE device_tokens.id = p_token_id
    AND device_tokens.owner_id = request_owner_id;

  RETURN QUERY
  INSERT INTO public.device_tokens (owner_id, token_hash, label, scopes)
  VALUES (request_owner_id, p_token_hash, p_label, p_scopes)
  RETURNING
    device_tokens.id,
    device_tokens.label,
    device_tokens.scopes,
    device_tokens.created_at,
    device_tokens.updated_at,
    device_tokens.last_used_at,
    device_tokens.revoked_at,
    device_tokens.expires_at;
END;
$$;



SET default_tablespace = '';

SET default_table_access_method = heap;

CREATE TABLE public.koreader_habit_links (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    habit_id uuid NOT NULL,
    device_token_id uuid NOT NULL,
    metric_key text NOT NULL,
    source_unit text NOT NULL,
    target_unit text NOT NULL,
    conversion_factor numeric DEFAULT 1 NOT NULL,
    timezone text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    auto_created boolean DEFAULT false NOT NULL,
    last_synced_at timestamp with time zone,
    revoked_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT koreader_habit_links_conversion_factor_check CHECK ((conversion_factor > (0)::numeric)),
    CONSTRAINT koreader_habit_links_metric_key_check CHECK ((metric_key = ANY (ARRAY['reading_pages'::text, 'reading_minutes'::text, 'books_completed'::text, 'anki_cards_reviewed'::text]))),
    CONSTRAINT koreader_habit_links_metric_unit_check CHECK ((((metric_key = 'reading_pages'::text) AND (source_unit = 'pages'::text)) OR ((metric_key = 'reading_minutes'::text) AND (source_unit = 'minutes'::text)) OR ((metric_key = 'books_completed'::text) AND (source_unit = 'books'::text)) OR ((metric_key = 'anki_cards_reviewed'::text) AND (source_unit = 'cards'::text)))),
    CONSTRAINT koreader_habit_links_revoked_at_check CHECK ((((status = 'revoked'::text) AND (revoked_at IS NOT NULL)) OR (status <> 'revoked'::text))),
    CONSTRAINT koreader_habit_links_source_unit_check CHECK ((source_unit = ANY (ARRAY['pages'::text, 'minutes'::text, 'books'::text, 'cards'::text]))),
    CONSTRAINT koreader_habit_links_status_check CHECK ((status = ANY (ARRAY['active'::text, 'paused'::text, 'revoked'::text]))),
    CONSTRAINT koreader_habit_links_target_unit_check CHECK (((length(btrim(target_unit)) >= 1) AND (length(btrim(target_unit)) <= 80))),
    CONSTRAINT koreader_habit_links_timezone_check CHECK (((length(btrim(timezone)) >= 1) AND (length(btrim(timezone)) <= 80)))
);

CREATE FUNCTION public.setup_koreader_habit_links(p_device_token_id uuid, p_timezone text, p_links jsonb) RETURNS SETOF public.koreader_habit_links
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $_$
DECLARE
  request_owner_id UUID := auth.uid();
  item JSONB;
  created_habit_id UUID;
  habit_row public.habits%ROWTYPE;
  link_row public.koreader_habit_links%ROWTYPE;
  schedule_value JSONB := '{"unit":"day","interval":1,"weekdays":[],"dayOfMonth":null,"anchorDate":null}'::JSONB;
BEGIN
  IF request_owner_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Se requiere una sesión autenticada.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.device_tokens
    WHERE id = p_device_token_id
      AND owner_id = request_owner_id
      AND revoked_at IS NULL
      AND (expires_at IS NULL OR expires_at > NOW())
      AND 'write:habit_logs' = ANY(scopes)
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'El dispositivo no está habilitado para sincronizar hábitos.';
  END IF;

  IF p_timezone IS NULL OR length(btrim(p_timezone)) = 0
     OR jsonb_typeof(p_links) <> 'array'
     OR jsonb_array_length(p_links) < 1
     OR jsonb_array_length(p_links) > 4 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'La configuración de estadísticas no es válida.';
  END IF;

  FOR item IN SELECT value FROM jsonb_array_elements(p_links)
  LOOP
    IF jsonb_typeof(item) <> 'object'
       OR item->>'metric_key' IS NULL
       OR item->>'metric_key' NOT IN (
         'reading_pages',
         'reading_minutes',
         'books_completed',
         'anki_cards_reviewed'
       )
       OR item->>'source_unit' IS NULL
       OR item->>'source_unit' NOT IN ('pages', 'minutes', 'books', 'cards')
       OR COALESCE(length(btrim(item->>'target_unit')), 0) NOT BETWEEN 1 AND 80
       OR (
         item->>'metric_key' = 'reading_pages'
         AND item->>'source_unit' <> 'pages'
       )
       OR (
         item->>'metric_key' = 'reading_minutes'
         AND item->>'source_unit' <> 'minutes'
       )
       OR (
         item->>'metric_key' = 'books_completed'
         AND item->>'source_unit' <> 'books'
       )
       OR (
         item->>'metric_key' = 'anki_cards_reviewed'
         AND item->>'source_unit' <> 'cards'
       )
       OR (
         NULLIF(item->>'habit_id', '') IS NOT NULL
         AND NULLIF(item->>'habit_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
       ) THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'La configuración de estadísticas no es válida.';
    END IF;

    created_habit_id := NULLIF(item->>'habit_id', '')::UUID;

    IF created_habit_id IS NULL THEN
      IF COALESCE(length(btrim(item->>'name')), 0) = 0
         OR item->>'goal_value' IS NULL
         OR (item->>'goal_value')::NUMERIC <= 0
         OR item->>'start_date' IS NULL
         OR item->>'start_date' !~ '^\d{4}-\d{2}-\d{2}$' THEN
        RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'La meta del hábito es obligatoria.';
      END IF;

      INSERT INTO public.habits (
        owner_id, name, description, tracking_type, unit, goal_value,
        evaluation_mode, quota_period, miss_policy, schedule, start_date,
        lifecycle_status, stats_enabled, note_policy, calendar_enabled
      )
      VALUES (
        request_owner_id,
        btrim(item->>'name'),
        NULLIF(btrim(item->>'description'), ''),
        CASE WHEN item->>'metric_key' = 'reading_minutes' THEN 'duration' ELSE 'count' END,
        btrim(item->>'target_unit'),
        (item->>'goal_value')::NUMERIC,
        'scheduled_occurrence', NULL, 'mark_missed', schedule_value,
        (item->>'start_date')::DATE, 'active', TRUE, 'none', FALSE
      )
      RETURNING id INTO created_habit_id;

      INSERT INTO public.habit_schedule_versions (
        owner_id, habit_id, schedule, evaluation_mode, goal_value,
        quota_period, miss_policy, effective_from
      )
      VALUES (
        request_owner_id, created_habit_id, schedule_value,
        'scheduled_occurrence', (item->>'goal_value')::NUMERIC,
        NULL, 'mark_missed', (item->>'start_date')::DATE
      );
    END IF;

    SELECT * INTO habit_row
    FROM public.habits
    WHERE id = created_habit_id AND owner_id = request_owner_id;

    IF NOT FOUND OR habit_row.tracking_type = 'boolean' THEN
      RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'El hábito no admite una métrica cuantitativa.';
    END IF;

    INSERT INTO public.koreader_habit_links (
      owner_id, habit_id, device_token_id, metric_key, source_unit,
      target_unit, conversion_factor, timezone, auto_created
    )
    VALUES (
      request_owner_id,
      created_habit_id,
      p_device_token_id,
      item->>'metric_key',
      item->>'source_unit',
      btrim(item->>'target_unit'),
      COALESCE((item->>'conversion_factor')::NUMERIC, 1),
      btrim(p_timezone),
      NULLIF(item->>'habit_id', '') IS NULL
    )
    RETURNING * INTO link_row;

    RETURN NEXT link_row;
  END LOOP;
END;
$_$;

CREATE FUNCTION public.unlink_canvas_course_link(p_course_link_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
DECLARE
  request_owner_id UUID := auth.uid();
  link_record public.canvas_course_links%ROWTYPE;
BEGIN
  IF request_owner_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Se requiere una sesión autenticada.';
  END IF;

  SELECT * INTO link_record
  FROM public.canvas_course_links
  WHERE id = p_course_link_id
    AND owner_id = request_owner_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'No se encontró el vínculo de Canvas.';
  END IF;

  UPDATE public.canvas_course_links
  SET active = FALSE
  WHERE id = link_record.id;

  RETURN jsonb_build_object(
    'course_link_id', link_record.id,
    'status', 'unlinked',
    'canvas_course_id', link_record.canvas_course_id,
    'subject_id', link_record.subject_id
  );
END;
$$;

CREATE FUNCTION public.validate_event_references() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
  IF NEW.subject_id IS NOT NULL
     AND NOT EXISTS (
       SELECT 1
       FROM public.subjects
       WHERE id = NEW.subject_id
         AND owner_id = NEW.owner_id
     ) THEN
    RAISE EXCEPTION USING MESSAGE =
      'La asignatura del evento no existe o no pertenece a la cuenta.';
  END IF;

  IF NEW.personal_group_id IS NOT NULL
     AND NOT EXISTS (
       SELECT 1
       FROM public.personal_groups
       WHERE id = NEW.personal_group_id
         AND owner_id = NEW.owner_id
     ) THEN
    RAISE EXCEPTION USING MESSAGE =
      'El grupo personal del evento no existe o no pertenece a la cuenta.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE FUNCTION public.validate_habit_references() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
  IF NEW.subject_id IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM public.subjects
       WHERE id = NEW.subject_id AND owner_id = NEW.owner_id
     ) THEN
    RAISE EXCEPTION USING MESSAGE =
      'La asignatura del hábito no existe o no pertenece a la cuenta.';
  END IF;

  IF NEW.personal_group_id IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM public.personal_groups
       WHERE id = NEW.personal_group_id AND owner_id = NEW.owner_id
     ) THEN
    RAISE EXCEPTION USING MESSAGE =
      'El grupo del hábito no existe o no pertenece a la cuenta.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE FUNCTION public.validate_koreader_habit_link_references() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM public.device_tokens
    WHERE id = NEW.device_token_id
      AND owner_id = NEW.owner_id
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23503',
      MESSAGE = 'El dispositivo no pertenece a la cuenta.';
  END IF;

  IF NEW.status = 'revoked' AND NEW.revoked_at IS NULL THEN
    NEW.revoked_at := NOW();
  END IF;

  RETURN NEW;
END;
$$;

CREATE FUNCTION public.validate_note_target() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
  IF NEW.target_type = 'subject'
     AND NOT EXISTS (
       SELECT 1
       FROM public.subjects
       WHERE id = NEW.target_id
         AND owner_id = NEW.owner_id
     ) THEN
    RAISE EXCEPTION USING MESSAGE =
      'El destino de la nota no existe o no pertenece a la cuenta.';
  END IF;

  IF NEW.target_type = 'personal_group'
     AND NOT EXISTS (
       SELECT 1
       FROM public.personal_groups
       WHERE id = NEW.target_id
         AND owner_id = NEW.owner_id
     ) THEN
    RAISE EXCEPTION USING MESSAGE =
      'El destino de la nota no existe o no pertenece a la cuenta.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE FUNCTION public.validate_recurring_task_references() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog', 'public', 'pg_temp'
    AS $$
BEGIN
  IF NEW.subject_id IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM public.subjects
       WHERE id = NEW.subject_id AND owner_id = NEW.owner_id
     ) THEN
    RAISE EXCEPTION USING MESSAGE =
      'La asignatura de la tarea no existe o no pertenece a la cuenta.';
  END IF;

  IF NEW.personal_group_id IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM public.personal_groups
       WHERE id = NEW.personal_group_id AND owner_id = NEW.owner_id
     ) THEN
    RAISE EXCEPTION USING MESSAGE =
      'El grupo de la tarea no existe o no pertenece a la cuenta.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TABLE public.canvas_connections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    canvas_base_url text DEFAULT 'https://cursos.canvas.uc.cl'::text NOT NULL,
    auth_mode text DEFAULT 'personal_access_token'::text NOT NULL,
    status text DEFAULT 'connected'::text NOT NULL,
    time_zone text DEFAULT 'America/Santiago'::text NOT NULL,
    token_expires_at timestamp with time zone NOT NULL,
    last_sync_at timestamp with time zone,
    next_sync_at timestamp with time zone,
    content_cursor_at timestamp with time zone,
    sync_lock_expires_at timestamp with time zone,
    last_error_code text,
    last_error_message text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    content_lookback_days integer DEFAULT 30 NOT NULL,
    CONSTRAINT canvas_connections_auth_mode_check CHECK ((auth_mode = ANY (ARRAY['personal_access_token'::text, 'oauth'::text]))),
    CONSTRAINT canvas_connections_canvas_base_url_check CHECK ((canvas_base_url = 'https://cursos.canvas.uc.cl'::text)),
    CONSTRAINT canvas_connections_content_lookback_days_check CHECK (((content_lookback_days >= 7) AND (content_lookback_days <= 365))),
    CONSTRAINT canvas_connections_error_length_check CHECK (((last_error_code IS NULL) OR (length(last_error_code) <= 80))),
    CONSTRAINT canvas_connections_message_length_check CHECK (((last_error_message IS NULL) OR (length(last_error_message) <= 500))),
    CONSTRAINT canvas_connections_status_check CHECK ((status = ANY (ARRAY['connected'::text, 'expired'::text, 'error'::text, 'disabled'::text]))),
    CONSTRAINT canvas_connections_time_zone_check CHECK ((time_zone = 'America/Santiago'::text))
);

CREATE TABLE public.canvas_course_links (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    connection_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    canvas_course_id text NOT NULL,
    subject_id uuid NOT NULL,
    canvas_name text NOT NULL,
    canvas_code text,
    canvas_term_name text,
    canvas_color text,
    source_snapshot jsonb DEFAULT '{}'::jsonb NOT NULL,
    applied_subject_snapshot jsonb DEFAULT '{}'::jsonb NOT NULL,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    active boolean DEFAULT true NOT NULL,
    CONSTRAINT canvas_course_links_applied_subject_snapshot_check CHECK ((jsonb_typeof(applied_subject_snapshot) = 'object'::text)),
    CONSTRAINT canvas_course_links_canvas_color_check CHECK (((canvas_color IS NULL) OR (canvas_color ~ '^#[0-9A-Fa-f]{6}$'::text))),
    CONSTRAINT canvas_course_links_canvas_course_id_check CHECK (((length(btrim(canvas_course_id)) >= 1) AND (length(btrim(canvas_course_id)) <= 120))),
    CONSTRAINT canvas_course_links_canvas_name_check CHECK (((length(btrim(canvas_name)) >= 1) AND (length(btrim(canvas_name)) <= 240))),
    CONSTRAINT canvas_course_links_source_snapshot_check CHECK ((jsonb_typeof(source_snapshot) = 'object'::text))
);

CREATE TABLE public.canvas_credentials (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    connection_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    token_ciphertext text NOT NULL,
    token_iv text NOT NULL,
    key_version integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT canvas_credentials_key_version_check CHECK ((key_version > 0)),
    CONSTRAINT canvas_credentials_token_ciphertext_check CHECK (((length(token_ciphertext) >= 24) AND (length(token_ciphertext) <= 4096))),
    CONSTRAINT canvas_credentials_token_iv_check CHECK (((length(token_iv) >= 16) AND (length(token_iv) <= 64)))
);

CREATE TABLE public.canvas_item_links (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    connection_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    course_link_id uuid NOT NULL,
    canvas_item_type text NOT NULL,
    canvas_item_id text NOT NULL,
    event_id uuid,
    source_url text,
    academic_activity_type text,
    source_snapshot jsonb DEFAULT '{}'::jsonb NOT NULL,
    applied_event_snapshot jsonb DEFAULT '{}'::jsonb NOT NULL,
    last_source_hash text,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT canvas_item_links_academic_activity_type_check CHECK (((academic_activity_type IS NULL) OR (academic_activity_type = ANY (ARRAY['control'::text, 'assignment'::text, 'activity'::text, 'project'::text, 'submission'::text, 'test'::text, 'exam'::text, 'seminar'::text, 'graded_discussion'::text, 'quiz'::text, 'oral_assessment'::text, 'other'::text])))),
    CONSTRAINT canvas_item_links_applied_event_snapshot_check CHECK ((jsonb_typeof(applied_event_snapshot) = 'object'::text)),
    CONSTRAINT canvas_item_links_canvas_item_id_check CHECK (((length(btrim(canvas_item_id)) >= 1) AND (length(btrim(canvas_item_id)) <= 240))),
    CONSTRAINT canvas_item_links_canvas_item_type_check CHECK ((canvas_item_type = ANY (ARRAY['assignment'::text, 'quiz'::text, 'discussion_topic'::text, 'calendar_event'::text, 'announcement'::text, 'wiki_page'::text]))),
    CONSTRAINT canvas_item_links_last_source_hash_check CHECK (((last_source_hash IS NULL) OR (last_source_hash ~ '^[0-9a-f]{64}$'::text))),
    CONSTRAINT canvas_item_links_source_snapshot_check CHECK ((jsonb_typeof(source_snapshot) = 'object'::text))
);

CREATE TABLE public.canvas_review_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    connection_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    course_link_id uuid,
    canvas_course_id text NOT NULL,
    canvas_item_type text,
    canvas_item_id text,
    review_kind text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    title text NOT NULL,
    source_url text,
    source_excerpt text,
    academic_activity_type text,
    proposed_data jsonb DEFAULT '{}'::jsonb NOT NULL,
    candidate_event_ids uuid[] DEFAULT ARRAY[]::uuid[] NOT NULL,
    source_hash text,
    resolved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT canvas_review_items_academic_activity_type_check CHECK (((academic_activity_type IS NULL) OR (academic_activity_type = ANY (ARRAY['control'::text, 'assignment'::text, 'activity'::text, 'project'::text, 'submission'::text, 'test'::text, 'exam'::text, 'seminar'::text, 'graded_discussion'::text, 'quiz'::text, 'oral_assessment'::text, 'other'::text])))),
    CONSTRAINT canvas_review_items_canvas_course_id_check CHECK (((length(btrim(canvas_course_id)) >= 1) AND (length(btrim(canvas_course_id)) <= 120))),
    CONSTRAINT canvas_review_items_item_identity_check CHECK ((((review_kind = 'course_mapping'::text) AND (canvas_item_type IS NULL) AND (canvas_item_id IS NULL)) OR ((review_kind <> 'course_mapping'::text) AND (canvas_item_type IS NOT NULL) AND (canvas_item_id IS NOT NULL)))),
    CONSTRAINT canvas_review_items_proposed_data_check CHECK ((jsonb_typeof(proposed_data) = 'object'::text)),
    CONSTRAINT canvas_review_items_review_kind_check CHECK ((review_kind = ANY (ARRAY['course_mapping'::text, 'event_create'::text, 'event_update'::text, 'conflict'::text, 'source_removed'::text, 'undated'::text]))),
    CONSTRAINT canvas_review_items_source_excerpt_check CHECK (((source_excerpt IS NULL) OR (length(source_excerpt) <= 2000))),
    CONSTRAINT canvas_review_items_source_hash_check CHECK (((source_hash IS NULL) OR (source_hash ~ '^[0-9a-f]{64}$'::text))),
    CONSTRAINT canvas_review_items_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'applied'::text, 'ignored'::text]))),
    CONSTRAINT canvas_review_items_title_check CHECK (((length(btrim(title)) >= 1) AND (length(btrim(title)) <= 240)))
);

CREATE TABLE public.canvas_sync_runs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    connection_id uuid NOT NULL,
    owner_id uuid NOT NULL,
    trigger_type text NOT NULL,
    status text DEFAULT 'running'::text NOT NULL,
    counts jsonb DEFAULT '{}'::jsonb NOT NULL,
    error_code text,
    error_message text,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    finished_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT canvas_sync_runs_counts_check CHECK ((jsonb_typeof(counts) = 'object'::text)),
    CONSTRAINT canvas_sync_runs_error_code_check CHECK (((error_code IS NULL) OR (length(error_code) <= 80))),
    CONSTRAINT canvas_sync_runs_error_message_check CHECK (((error_message IS NULL) OR (length(error_message) <= 500))),
    CONSTRAINT canvas_sync_runs_status_check CHECK ((status = ANY (ARRAY['running'::text, 'completed'::text, 'partial'::text, 'failed'::text]))),
    CONSTRAINT canvas_sync_runs_trigger_type_check CHECK ((trigger_type = ANY (ARRAY['manual'::text, 'scheduled'::text])))
);

CREATE TABLE public.device_pairing_codes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    code_hash text NOT NULL,
    label text DEFAULT 'Kindle'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    consumed_at timestamp with time zone,
    scopes text[] DEFAULT ARRAY['read:snapshot'::text] NOT NULL,
    CONSTRAINT device_pairing_codes_code_hash_check CHECK ((code_hash ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT device_pairing_codes_expiry_check CHECK ((expires_at > created_at)),
    CONSTRAINT device_pairing_codes_label_check CHECK (((length(btrim(label)) >= 1) AND (length(btrim(label)) <= 120))),
    CONSTRAINT device_pairing_codes_scopes_check CHECK (((cardinality(scopes) > 0) AND ('read:snapshot'::text = ANY (scopes)) AND (scopes <@ ARRAY['read:snapshot'::text, 'write:events'::text, 'write:habit_logs'::text])))
);

CREATE TABLE public.device_pairing_rate_limits (
    rate_key_hash text NOT NULL,
    window_started_at timestamp with time zone NOT NULL,
    attempt_count integer DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT device_pairing_rate_limits_attempt_count_check CHECK ((attempt_count >= 0)),
    CONSTRAINT device_pairing_rate_limits_rate_key_hash_check CHECK ((rate_key_hash ~ '^[0-9a-f]{64}$'::text))
);

CREATE TABLE public.device_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    token_hash text NOT NULL,
    label text DEFAULT 'Kindle'::text NOT NULL,
    scopes text[] DEFAULT ARRAY['read:snapshot'::text] NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    last_used_at timestamp with time zone,
    revoked_at timestamp with time zone,
    expires_at timestamp with time zone,
    CONSTRAINT device_tokens_label_check CHECK (((length(btrim(label)) >= 1) AND (length(btrim(label)) <= 120))),
    CONSTRAINT device_tokens_scopes_check CHECK (((cardinality(scopes) > 0) AND ('read:snapshot'::text = ANY (scopes)) AND (scopes <@ ARRAY['read:snapshot'::text, 'write:events'::text, 'write:habit_logs'::text, 'write:event_status'::text]))),
    CONSTRAINT device_tokens_token_hash_check CHECK ((token_hash ~ '^[0-9a-f]{64}$'::text))
);

CREATE TABLE public.events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    kind text NOT NULL,
    title text NOT NULL,
    subject_id uuid,
    personal_group_id uuid,
    start_at timestamp with time zone NOT NULL,
    end_at timestamp with time zone,
    is_all_day boolean DEFAULT false NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    location text,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    academic_activity_type text,
    late_submission_days integer,
    late_submission_penalty_description text,
    CONSTRAINT events_academic_activity_type_check CHECK (((academic_activity_type IS NULL) OR ((kind = 'academic'::text) AND (academic_activity_type = ANY (ARRAY['control'::text, 'assignment'::text, 'activity'::text, 'project'::text, 'submission'::text, 'test'::text, 'exam'::text, 'seminar'::text, 'graded_discussion'::text, 'quiz'::text, 'oral_assessment'::text, 'other'::text]))))),
    CONSTRAINT events_end_after_start_check CHECK (((end_at IS NULL) OR (end_at > start_at))),
    CONSTRAINT events_kind_check CHECK ((kind = ANY (ARRAY['academic'::text, 'personal'::text]))),
    CONSTRAINT events_kind_relations_check CHECK ((((kind = 'academic'::text) AND (subject_id IS NOT NULL) AND (personal_group_id IS NULL)) OR ((kind = 'personal'::text) AND (subject_id IS NULL)))),
    CONSTRAINT events_late_submission_days_check CHECK (((late_submission_days IS NULL) OR ((kind = 'academic'::text) AND (late_submission_days > 0)))),
    CONSTRAINT events_late_submission_penalty_check CHECK (((late_submission_penalty_description IS NULL) OR ((late_submission_days IS NOT NULL) AND (char_length(late_submission_penalty_description) <= 1000) AND (btrim(late_submission_penalty_description) <> ''::text)))),
    CONSTRAINT events_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'completed'::text]))),
    CONSTRAINT events_title_check CHECK ((length(btrim(title)) > 0))
);

CREATE TABLE public.habit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    habit_id uuid NOT NULL,
    local_date date NOT NULL,
    value numeric NOT NULL,
    status text NOT NULL,
    source text DEFAULT 'manual'::text NOT NULL,
    external_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    koreader_link_id uuid,
    CONSTRAINT habit_logs_source_check CHECK ((source = ANY (ARRAY['manual'::text, 'koreader'::text]))),
    CONSTRAINT habit_logs_source_external_check CHECK (((source = 'manual'::text) OR (external_id IS NOT NULL))),
    CONSTRAINT habit_logs_source_link_check CHECK ((((source = 'manual'::text) AND (koreader_link_id IS NULL)) OR ((source = 'koreader'::text) AND (koreader_link_id IS NOT NULL)))),
    CONSTRAINT habit_logs_status_check CHECK ((status = ANY (ARRAY['completed'::text, 'partial'::text, 'skipped'::text]))),
    CONSTRAINT habit_logs_value_check CHECK ((value >= (0)::numeric))
);

CREATE TABLE public.habit_notes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    habit_id uuid NOT NULL,
    entry_date date,
    title text NOT NULL,
    content_markdown text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT habit_notes_content_markdown_check CHECK ((length(btrim(content_markdown)) > 0)),
    CONSTRAINT habit_notes_title_check CHECK ((length(btrim(title)) > 0))
);

CREATE TABLE public.habit_schedule_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    habit_id uuid NOT NULL,
    schedule jsonb NOT NULL,
    evaluation_mode text NOT NULL,
    goal_value numeric NOT NULL,
    quota_period text,
    miss_policy text NOT NULL,
    effective_from date NOT NULL,
    effective_to date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT habit_schedule_versions_dates_check CHECK (((effective_to IS NULL) OR (effective_to >= effective_from))),
    CONSTRAINT habit_schedule_versions_evaluation_mode_check CHECK ((evaluation_mode = ANY (ARRAY['scheduled_occurrence'::text, 'period_quota'::text]))),
    CONSTRAINT habit_schedule_versions_goal_value_check CHECK ((goal_value > (0)::numeric)),
    CONSTRAINT habit_schedule_versions_miss_policy_check CHECK ((miss_policy = ANY (ARRAY['mark_missed'::text, 'keep_pending'::text]))),
    CONSTRAINT habit_schedule_versions_quota_check CHECK ((((evaluation_mode = 'period_quota'::text) AND (quota_period IS NOT NULL)) OR ((evaluation_mode = 'scheduled_occurrence'::text) AND (quota_period IS NULL)))),
    CONSTRAINT habit_schedule_versions_quota_period_check CHECK (((quota_period IS NULL) OR (quota_period = ANY (ARRAY['day'::text, 'week'::text, 'month'::text])))),
    CONSTRAINT habit_schedule_versions_schedule_check CHECK ((jsonb_typeof(schedule) = 'object'::text))
);

CREATE TABLE public.habits (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    color text,
    subject_id uuid,
    personal_group_id uuid,
    tracking_type text NOT NULL,
    unit text,
    goal_value numeric NOT NULL,
    evaluation_mode text NOT NULL,
    quota_period text,
    miss_policy text NOT NULL,
    schedule jsonb NOT NULL,
    start_date date NOT NULL,
    end_date date,
    lifecycle_status text DEFAULT 'active'::text NOT NULL,
    stats_enabled boolean DEFAULT true NOT NULL,
    note_policy text DEFAULT 'none'::text NOT NULL,
    calendar_enabled boolean DEFAULT false NOT NULL,
    calendar_schedule jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT habits_calendar_schedule_check CHECK (((calendar_schedule IS NULL) OR (jsonb_typeof(calendar_schedule) = 'object'::text))),
    CONSTRAINT habits_color_check CHECK (((color IS NULL) OR (color ~ '^#[0-9A-Fa-f]{6}$'::text))),
    CONSTRAINT habits_dates_check CHECK (((end_date IS NULL) OR (end_date >= start_date))),
    CONSTRAINT habits_evaluation_mode_check CHECK ((evaluation_mode = ANY (ARRAY['scheduled_occurrence'::text, 'period_quota'::text]))),
    CONSTRAINT habits_goal_value_check CHECK ((goal_value >= (0)::numeric)),
    CONSTRAINT habits_lifecycle_status_check CHECK ((lifecycle_status = ANY (ARRAY['active'::text, 'paused'::text, 'archived'::text]))),
    CONSTRAINT habits_measurement_check CHECK ((((tracking_type = 'boolean'::text) AND (unit IS NULL) AND (goal_value = (1)::numeric)) OR ((tracking_type = ANY (ARRAY['count'::text, 'duration'::text])) AND (length(btrim(unit)) > 0) AND (goal_value > (0)::numeric)))),
    CONSTRAINT habits_miss_policy_check CHECK ((miss_policy = ANY (ARRAY['mark_missed'::text, 'keep_pending'::text]))),
    CONSTRAINT habits_name_check CHECK ((length(btrim(name)) > 0)),
    CONSTRAINT habits_note_policy_check CHECK ((note_policy = ANY (ARRAY['none'::text, 'general'::text, 'daily'::text, 'both'::text]))),
    CONSTRAINT habits_quota_check CHECK ((((evaluation_mode = 'period_quota'::text) AND (quota_period IS NOT NULL)) OR ((evaluation_mode = 'scheduled_occurrence'::text) AND (quota_period IS NULL)))),
    CONSTRAINT habits_quota_period_check CHECK (((quota_period IS NULL) OR (quota_period = ANY (ARRAY['day'::text, 'week'::text, 'month'::text])))),
    CONSTRAINT habits_relations_check CHECK ((NOT ((subject_id IS NOT NULL) AND (personal_group_id IS NOT NULL)))),
    CONSTRAINT habits_schedule_check CHECK ((jsonb_typeof(schedule) = 'object'::text)),
    CONSTRAINT habits_tracking_type_check CHECK ((tracking_type = ANY (ARRAY['boolean'::text, 'count'::text, 'duration'::text])))
);

CREATE TABLE public.mcp_access_tokens (
    token_hash text NOT NULL,
    grant_id uuid NOT NULL,
    resource_uri text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    revoked_at timestamp with time zone,
    CONSTRAINT mcp_access_tokens_expiry_check CHECK ((expires_at > created_at)),
    CONSTRAINT mcp_access_tokens_resource_uri_check CHECK (((length(resource_uri) >= 1) AND (length(resource_uri) <= 2048))),
    CONSTRAINT mcp_access_tokens_token_hash_check CHECK ((token_hash ~ '^[A-Za-z0-9_-]{43}$'::text))
);

ALTER TABLE ONLY public.mcp_access_tokens FORCE ROW LEVEL SECURITY;

CREATE TABLE public.mcp_audit_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    grant_id uuid,
    operation text NOT NULL,
    outcome text NOT NULL,
    duration_ms integer,
    correlation_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT mcp_audit_events_duration_ms_check CHECK (((duration_ms IS NULL) OR ((duration_ms >= 0) AND (duration_ms <= 600000)))),
    CONSTRAINT mcp_audit_events_operation_check CHECK (((length(operation) >= 1) AND (length(operation) <= 80))),
    CONSTRAINT mcp_audit_events_outcome_check CHECK ((outcome = ANY (ARRAY['success'::text, 'denied'::text, 'error'::text])))
);

ALTER TABLE ONLY public.mcp_audit_events FORCE ROW LEVEL SECURITY;

CREATE TABLE public.mcp_authorization_codes (
    code_hash text NOT NULL,
    grant_id uuid NOT NULL,
    client_id text NOT NULL,
    redirect_uri text NOT NULL,
    code_challenge text NOT NULL,
    resource_uri text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    used_at timestamp with time zone,
    CONSTRAINT mcp_authorization_codes_code_challenge_check CHECK ((code_challenge ~ '^[A-Za-z0-9_-]{43}$'::text)),
    CONSTRAINT mcp_authorization_codes_code_hash_check CHECK ((code_hash ~ '^[A-Za-z0-9_-]{43}$'::text)),
    CONSTRAINT mcp_authorization_codes_expiry_check CHECK ((expires_at > created_at)),
    CONSTRAINT mcp_authorization_codes_redirect_uri_check CHECK (((length(redirect_uri) >= 1) AND (length(redirect_uri) <= 2048))),
    CONSTRAINT mcp_authorization_codes_resource_uri_check CHECK (((length(resource_uri) >= 1) AND (length(resource_uri) <= 2048)))
);

ALTER TABLE ONLY public.mcp_authorization_codes FORCE ROW LEVEL SECURITY;

CREATE TABLE public.mcp_authorization_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    client_id text NOT NULL,
    redirect_uri text NOT NULL,
    requested_scopes text[] DEFAULT ARRAY[]::text[] NOT NULL,
    state text NOT NULL,
    code_challenge text NOT NULL,
    resource_uri text NOT NULL,
    owner_id uuid,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    consumed_at timestamp with time zone,
    CONSTRAINT mcp_authorization_requests_code_challenge_check CHECK ((code_challenge ~ '^[A-Za-z0-9_-]{43}$'::text)),
    CONSTRAINT mcp_authorization_requests_expiry_check CHECK ((expires_at > created_at)),
    CONSTRAINT mcp_authorization_requests_redirect_uri_check CHECK (((length(redirect_uri) >= 1) AND (length(redirect_uri) <= 2048))),
    CONSTRAINT mcp_authorization_requests_resource_uri_check CHECK (((length(resource_uri) >= 1) AND (length(resource_uri) <= 2048))),
    CONSTRAINT mcp_authorization_requests_scopes_check CHECK ((requested_scopes <@ ARRAY['profile:read'::text, 'events:read'::text, 'events:write'::text, 'events:delete'::text, 'notes:read'::text, 'notes:write'::text, 'notes:delete'::text, 'habits:read'::text, 'habits:write'::text, 'habits:delete'::text, 'recurring:read'::text, 'recurring:write'::text, 'catalogs:read'::text, 'catalogs:write'::text, 'catalogs:delete'::text, 'canvas:read'::text, 'canvas:sync'::text, 'canvas:review'::text, 'ai:draft'::text])),
    CONSTRAINT mcp_authorization_requests_state_check CHECK (((length(state) >= 1) AND (length(state) <= 512)))
);

ALTER TABLE ONLY public.mcp_authorization_requests FORCE ROW LEVEL SECURITY;

CREATE TABLE public.mcp_idempotency_receipts (
    key_hash text NOT NULL,
    owner_id uuid NOT NULL,
    grant_id uuid NOT NULL,
    tool_name text NOT NULL,
    request_hash text NOT NULL,
    status text NOT NULL,
    response jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    CONSTRAINT mcp_idempotency_receipts_expiry_check CHECK ((expires_at > created_at)),
    CONSTRAINT mcp_idempotency_receipts_key_hash_check CHECK ((key_hash ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT mcp_idempotency_receipts_request_hash_check CHECK ((request_hash ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT mcp_idempotency_receipts_response_check CHECK ((((status = 'in_progress'::text) AND (response IS NULL)) OR ((status = 'completed'::text) AND (response IS NOT NULL)))),
    CONSTRAINT mcp_idempotency_receipts_status_check CHECK ((status = ANY (ARRAY['in_progress'::text, 'completed'::text]))),
    CONSTRAINT mcp_idempotency_receipts_tool_name_check CHECK (((length(tool_name) >= 1) AND (length(tool_name) <= 120)))
);

ALTER TABLE ONLY public.mcp_idempotency_receipts FORCE ROW LEVEL SECURITY;

CREATE TABLE public.mcp_oauth_clients (
    client_id text NOT NULL,
    client_name text NOT NULL,
    redirect_uris text[] NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT mcp_oauth_clients_client_id_check CHECK (((length(client_id) >= 1) AND (length(client_id) <= 255))),
    CONSTRAINT mcp_oauth_clients_client_name_check CHECK (((length(btrim(client_name)) >= 1) AND (length(btrim(client_name)) <= 120))),
    CONSTRAINT mcp_oauth_clients_redirect_uris_check CHECK (((cardinality(redirect_uris) >= 1) AND (cardinality(redirect_uris) <= 20)))
);

ALTER TABLE ONLY public.mcp_oauth_clients FORCE ROW LEVEL SECURITY;

CREATE TABLE public.mcp_oauth_grants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    client_id text NOT NULL,
    scopes text[] DEFAULT ARRAY[]::text[] NOT NULL,
    insforge_access_token_ciphertext text NOT NULL,
    insforge_access_token_iv text NOT NULL,
    insforge_access_expires_at timestamp with time zone NOT NULL,
    granted_at timestamp with time zone DEFAULT now() NOT NULL,
    last_used_at timestamp with time zone,
    revoked_at timestamp with time zone,
    CONSTRAINT mcp_oauth_grants_insforge_access_token_ciphertext_check CHECK (((length(insforge_access_token_ciphertext) >= 24) AND (length(insforge_access_token_ciphertext) <= 8192))),
    CONSTRAINT mcp_oauth_grants_insforge_access_token_iv_check CHECK (((length(insforge_access_token_iv) >= 16) AND (length(insforge_access_token_iv) <= 64))),
    CONSTRAINT mcp_oauth_grants_insforge_expiry_check CHECK ((insforge_access_expires_at > granted_at)),
    CONSTRAINT mcp_oauth_grants_scopes_check CHECK ((scopes <@ ARRAY['profile:read'::text, 'events:read'::text, 'events:write'::text, 'events:delete'::text, 'notes:read'::text, 'notes:write'::text, 'notes:delete'::text, 'habits:read'::text, 'habits:write'::text, 'habits:delete'::text, 'recurring:read'::text, 'recurring:write'::text, 'catalogs:read'::text, 'catalogs:write'::text, 'catalogs:delete'::text, 'canvas:read'::text, 'canvas:sync'::text, 'canvas:review'::text, 'ai:draft'::text]))
);

ALTER TABLE ONLY public.mcp_oauth_grants FORCE ROW LEVEL SECURITY;

CREATE TABLE public.mcp_rate_limit_buckets (
    bucket_key text NOT NULL,
    window_started_at timestamp with time zone NOT NULL,
    request_count integer NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT mcp_rate_limit_buckets_bucket_key_check CHECK ((bucket_key ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT mcp_rate_limit_buckets_request_count_check CHECK ((request_count > 0))
);

ALTER TABLE ONLY public.mcp_rate_limit_buckets FORCE ROW LEVEL SECURITY;

CREATE TABLE public.mcp_refresh_tokens (
    token_hash text NOT NULL,
    grant_id uuid NOT NULL,
    family_id uuid NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    used_at timestamp with time zone,
    revoked_at timestamp with time zone,
    CONSTRAINT mcp_refresh_tokens_expiry_check CHECK ((expires_at > created_at)),
    CONSTRAINT mcp_refresh_tokens_token_hash_check CHECK ((token_hash ~ '^[A-Za-z0-9_-]{43}$'::text))
);

ALTER TABLE ONLY public.mcp_refresh_tokens FORCE ROW LEVEL SECURITY;

CREATE TABLE public.notes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    target_type text NOT NULL,
    target_id uuid NOT NULL,
    title text NOT NULL,
    content_markdown text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT notes_content_markdown_check CHECK ((length(btrim(content_markdown)) > 0)),
    CONSTRAINT notes_target_type_check CHECK ((target_type = ANY (ARRAY['subject'::text, 'personal_group'::text]))),
    CONSTRAINT notes_title_check CHECK ((length(btrim(title)) > 0))
);

CREATE TABLE public.personal_groups (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    name text NOT NULL,
    color text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT personal_groups_color_check CHECK (((color IS NULL) OR (color ~ '^#[0-9A-Fa-f]{6}$'::text))),
    CONSTRAINT personal_groups_name_check CHECK ((length(btrim(name)) > 0))
);

CREATE TABLE public.recurring_task_occurrences (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    recurring_task_id uuid NOT NULL,
    due_date date NOT NULL,
    status text NOT NULL,
    completed_at timestamp with time zone,
    rescheduled_to date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT recurring_task_occurrences_status_check CHECK ((((status = 'completed'::text) AND (completed_at IS NOT NULL) AND (rescheduled_to IS NULL)) OR ((status = 'rescheduled'::text) AND (completed_at IS NULL) AND (rescheduled_to IS NOT NULL))))
);

CREATE TABLE public.recurring_task_schedule_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    recurring_task_id uuid NOT NULL,
    schedule jsonb NOT NULL,
    effective_from date NOT NULL,
    effective_to date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT recurring_task_schedule_versions_dates_check CHECK (((effective_to IS NULL) OR (effective_to >= effective_from))),
    CONSTRAINT recurring_task_schedule_versions_schedule_check CHECK ((jsonb_typeof(schedule) = 'object'::text))
);

CREATE TABLE public.recurring_tasks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    color text,
    subject_id uuid,
    personal_group_id uuid,
    schedule jsonb NOT NULL,
    start_date date NOT NULL,
    end_date date,
    next_due_date date NOT NULL,
    due_time time without time zone,
    duration_minutes integer,
    status text DEFAULT 'active'::text NOT NULL,
    calendar_enabled boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT recurring_tasks_color_check CHECK (((color IS NULL) OR (color ~ '^#[0-9A-Fa-f]{6}$'::text))),
    CONSTRAINT recurring_tasks_dates_check CHECK (((end_date IS NULL) OR (end_date >= start_date))),
    CONSTRAINT recurring_tasks_duration_minutes_check CHECK (((duration_minutes IS NULL) OR (duration_minutes > 0))),
    CONSTRAINT recurring_tasks_next_date_check CHECK ((next_due_date >= start_date)),
    CONSTRAINT recurring_tasks_relations_check CHECK ((NOT ((subject_id IS NOT NULL) AND (personal_group_id IS NOT NULL)))),
    CONSTRAINT recurring_tasks_schedule_check CHECK ((jsonb_typeof(schedule) = 'object'::text)),
    CONSTRAINT recurring_tasks_status_check CHECK ((status = ANY (ARRAY['active'::text, 'paused'::text, 'archived'::text]))),
    CONSTRAINT recurring_tasks_title_check CHECK ((length(btrim(title)) > 0))
);

CREATE TABLE public.subjects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    name text NOT NULL,
    code text NOT NULL,
    abbreviation text NOT NULL,
    color text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT subjects_abbreviation_check CHECK ((length(btrim(abbreviation)) > 0)),
    CONSTRAINT subjects_code_check CHECK ((length(btrim(code)) > 0)),
    CONSTRAINT subjects_color_check CHECK ((color ~ '^#[0-9A-Fa-f]{6}$'::text)),
    CONSTRAINT subjects_name_check CHECK ((length(btrim(name)) > 0))
);

ALTER TABLE ONLY public.canvas_connections
    ADD CONSTRAINT canvas_connections_owner_id_key UNIQUE (owner_id);

ALTER TABLE ONLY public.canvas_connections
    ADD CONSTRAINT canvas_connections_owner_identity_unique UNIQUE (id, owner_id);

ALTER TABLE ONLY public.canvas_connections
    ADD CONSTRAINT canvas_connections_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.canvas_course_links
    ADD CONSTRAINT canvas_course_links_external_unique UNIQUE (connection_id, canvas_course_id);

ALTER TABLE ONLY public.canvas_course_links
    ADD CONSTRAINT canvas_course_links_owner_identity_unique UNIQUE (id, owner_id);

ALTER TABLE ONLY public.canvas_course_links
    ADD CONSTRAINT canvas_course_links_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.canvas_credentials
    ADD CONSTRAINT canvas_credentials_connection_id_key UNIQUE (connection_id);

ALTER TABLE ONLY public.canvas_credentials
    ADD CONSTRAINT canvas_credentials_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.canvas_item_links
    ADD CONSTRAINT canvas_item_links_external_unique UNIQUE (connection_id, canvas_item_type, canvas_item_id);

ALTER TABLE ONLY public.canvas_item_links
    ADD CONSTRAINT canvas_item_links_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.canvas_review_items
    ADD CONSTRAINT canvas_review_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.canvas_sync_runs
    ADD CONSTRAINT canvas_sync_runs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.device_pairing_codes
    ADD CONSTRAINT device_pairing_codes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.device_pairing_rate_limits
    ADD CONSTRAINT device_pairing_rate_limits_pkey PRIMARY KEY (rate_key_hash);

ALTER TABLE ONLY public.device_tokens
    ADD CONSTRAINT device_tokens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.device_tokens
    ADD CONSTRAINT device_tokens_token_hash_key UNIQUE (token_hash);

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_owner_identity_unique UNIQUE (id, owner_id);

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.habit_logs
    ADD CONSTRAINT habit_logs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.habit_notes
    ADD CONSTRAINT habit_notes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.habit_schedule_versions
    ADD CONSTRAINT habit_schedule_versions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.habits
    ADD CONSTRAINT habits_owner_identity_unique UNIQUE (id, owner_id);

ALTER TABLE ONLY public.habits
    ADD CONSTRAINT habits_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.koreader_habit_links
    ADD CONSTRAINT koreader_habit_links_owner_identity_unique UNIQUE (id, owner_id);

ALTER TABLE ONLY public.koreader_habit_links
    ADD CONSTRAINT koreader_habit_links_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mcp_access_tokens
    ADD CONSTRAINT mcp_access_tokens_pkey PRIMARY KEY (token_hash);

ALTER TABLE ONLY public.mcp_audit_events
    ADD CONSTRAINT mcp_audit_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mcp_authorization_codes
    ADD CONSTRAINT mcp_authorization_codes_pkey PRIMARY KEY (code_hash);

ALTER TABLE ONLY public.mcp_authorization_requests
    ADD CONSTRAINT mcp_authorization_requests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mcp_idempotency_receipts
    ADD CONSTRAINT mcp_idempotency_receipts_pkey PRIMARY KEY (key_hash);

ALTER TABLE ONLY public.mcp_oauth_clients
    ADD CONSTRAINT mcp_oauth_clients_pkey PRIMARY KEY (client_id);

ALTER TABLE ONLY public.mcp_oauth_grants
    ADD CONSTRAINT mcp_oauth_grants_id_client_unique UNIQUE (id, client_id);

ALTER TABLE ONLY public.mcp_oauth_grants
    ADD CONSTRAINT mcp_oauth_grants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.mcp_rate_limit_buckets
    ADD CONSTRAINT mcp_rate_limit_buckets_pkey PRIMARY KEY (bucket_key, window_started_at);

ALTER TABLE ONLY public.mcp_refresh_tokens
    ADD CONSTRAINT mcp_refresh_tokens_pkey PRIMARY KEY (token_hash);

ALTER TABLE ONLY public.notes
    ADD CONSTRAINT notes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.personal_groups
    ADD CONSTRAINT personal_groups_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.recurring_task_occurrences
    ADD CONSTRAINT recurring_task_occurrences_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.recurring_task_occurrences
    ADD CONSTRAINT recurring_task_occurrences_unique UNIQUE (recurring_task_id, due_date);

ALTER TABLE ONLY public.recurring_task_schedule_versions
    ADD CONSTRAINT recurring_task_schedule_versions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.recurring_tasks
    ADD CONSTRAINT recurring_tasks_owner_identity_unique UNIQUE (id, owner_id);

ALTER TABLE ONLY public.recurring_tasks
    ADD CONSTRAINT recurring_tasks_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_owner_identity_unique UNIQUE (id, owner_id);

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_pkey PRIMARY KEY (id);

CREATE INDEX canvas_connections_owner_status_idx ON public.canvas_connections USING btree (owner_id, status, next_sync_at);

CREATE INDEX canvas_course_links_owner_active_idx ON public.canvas_course_links USING btree (owner_id, active, canvas_name);

CREATE INDEX canvas_course_links_owner_subject_idx ON public.canvas_course_links USING btree (owner_id, subject_id);

CREATE INDEX canvas_credentials_owner_idx ON public.canvas_credentials USING btree (owner_id);

CREATE INDEX canvas_item_links_owner_event_idx ON public.canvas_item_links USING btree (owner_id, event_id);

CREATE INDEX canvas_item_links_seen_idx ON public.canvas_item_links USING btree (connection_id, last_seen_at);

CREATE INDEX canvas_review_items_owner_queue_idx ON public.canvas_review_items USING btree (owner_id, status, review_kind, created_at);

CREATE UNIQUE INDEX canvas_review_items_pending_source_idx ON public.canvas_review_items USING btree (connection_id, canvas_course_id, COALESCE(canvas_item_type, ''::text), COALESCE(canvas_item_id, ''::text), review_kind) WHERE (status = 'pending'::text);

CREATE UNIQUE INDEX canvas_sync_runs_one_running_idx ON public.canvas_sync_runs USING btree (connection_id) WHERE (status = 'running'::text);

CREATE INDEX canvas_sync_runs_owner_started_idx ON public.canvas_sync_runs USING btree (owner_id, started_at DESC);

CREATE UNIQUE INDEX device_pairing_codes_active_hash_idx ON public.device_pairing_codes USING btree (code_hash) WHERE (consumed_at IS NULL);

CREATE INDEX device_pairing_codes_owner_id_idx ON public.device_pairing_codes USING btree (owner_id, created_at DESC);

CREATE INDEX device_pairing_rate_limits_updated_at_idx ON public.device_pairing_rate_limits USING btree (updated_at);

CREATE INDEX device_tokens_owner_active_idx ON public.device_tokens USING btree (owner_id, revoked_at, expires_at);

CREATE INDEX device_tokens_owner_id_idx ON public.device_tokens USING btree (owner_id);

CREATE INDEX events_owner_id_idx ON public.events USING btree (owner_id);

CREATE INDEX events_owner_kind_status_idx ON public.events USING btree (owner_id, kind, status);

CREATE INDEX events_owner_personal_group_idx ON public.events USING btree (owner_id, personal_group_id);

CREATE INDEX events_owner_start_idx ON public.events USING btree (owner_id, start_at);

CREATE INDEX events_owner_subject_idx ON public.events USING btree (owner_id, subject_id);

CREATE UNIQUE INDEX habit_logs_external_id_idx ON public.habit_logs USING btree (owner_id, source, external_id) WHERE (external_id IS NOT NULL);

CREATE UNIQUE INDEX habit_logs_koreader_day_idx ON public.habit_logs USING btree (koreader_link_id, local_date) WHERE (koreader_link_id IS NOT NULL);

CREATE INDEX habit_logs_lookup_idx ON public.habit_logs USING btree (owner_id, habit_id, local_date);

CREATE UNIQUE INDEX habit_logs_one_source_per_date_idx ON public.habit_logs USING btree (habit_id, local_date, source);

CREATE INDEX habit_notes_lookup_idx ON public.habit_notes USING btree (owner_id, habit_id, entry_date);

CREATE INDEX habit_schedule_versions_lookup_idx ON public.habit_schedule_versions USING btree (owner_id, habit_id, effective_from);

CREATE INDEX habits_owner_dates_idx ON public.habits USING btree (owner_id, start_date, end_date);

CREATE INDEX habits_owner_group_idx ON public.habits USING btree (owner_id, personal_group_id);

CREATE INDEX habits_owner_status_idx ON public.habits USING btree (owner_id, lifecycle_status);

CREATE INDEX habits_owner_subject_idx ON public.habits USING btree (owner_id, subject_id);

CREATE UNIQUE INDEX koreader_habit_links_active_metric_idx ON public.koreader_habit_links USING btree (owner_id, metric_key) WHERE (status = 'active'::text);

CREATE INDEX koreader_habit_links_device_idx ON public.koreader_habit_links USING btree (device_token_id, status, metric_key);

CREATE INDEX koreader_habit_links_owner_idx ON public.koreader_habit_links USING btree (owner_id, status, metric_key);

CREATE INDEX mcp_access_tokens_grant_expiry_idx ON public.mcp_access_tokens USING btree (grant_id, expires_at);

CREATE INDEX mcp_audit_events_created_idx ON public.mcp_audit_events USING btree (created_at DESC);

CREATE INDEX mcp_audit_events_grant_idx ON public.mcp_audit_events USING btree (grant_id, created_at DESC);

CREATE INDEX mcp_authorization_codes_expiry_idx ON public.mcp_authorization_codes USING btree (expires_at);

CREATE INDEX mcp_authorization_requests_expiry_idx ON public.mcp_authorization_requests USING btree (expires_at);

CREATE INDEX mcp_authorization_requests_owner_idx ON public.mcp_authorization_requests USING btree (owner_id, created_at DESC) WHERE (owner_id IS NOT NULL);

CREATE INDEX mcp_idempotency_receipts_expiry_idx ON public.mcp_idempotency_receipts USING btree (expires_at);

CREATE INDEX mcp_idempotency_receipts_grant_idx ON public.mcp_idempotency_receipts USING btree (grant_id, created_at DESC);

CREATE INDEX mcp_oauth_clients_created_idx ON public.mcp_oauth_clients USING btree (created_at DESC);

CREATE INDEX mcp_oauth_grants_active_idx ON public.mcp_oauth_grants USING btree (owner_id, last_used_at DESC) WHERE (revoked_at IS NULL);

CREATE INDEX mcp_oauth_grants_owner_idx ON public.mcp_oauth_grants USING btree (owner_id, granted_at DESC);

CREATE INDEX mcp_refresh_tokens_grant_idx ON public.mcp_refresh_tokens USING btree (grant_id, created_at DESC);

CREATE INDEX notes_owner_id_idx ON public.notes USING btree (owner_id);

CREATE INDEX notes_owner_target_idx ON public.notes USING btree (owner_id, target_type, target_id);

CREATE INDEX personal_groups_owner_id_idx ON public.personal_groups USING btree (owner_id);

CREATE INDEX recurring_task_occurrences_lookup_idx ON public.recurring_task_occurrences USING btree (owner_id, recurring_task_id, due_date);

CREATE INDEX recurring_task_schedule_versions_lookup_idx ON public.recurring_task_schedule_versions USING btree (owner_id, recurring_task_id, effective_from);

CREATE INDEX recurring_tasks_owner_group_idx ON public.recurring_tasks USING btree (owner_id, personal_group_id);

CREATE INDEX recurring_tasks_owner_status_idx ON public.recurring_tasks USING btree (owner_id, status, next_due_date);

CREATE INDEX recurring_tasks_owner_subject_idx ON public.recurring_tasks USING btree (owner_id, subject_id);

CREATE INDEX subjects_owner_id_idx ON public.subjects USING btree (owner_id);

CREATE TRIGGER canvas_connections_prevent_owner_change BEFORE UPDATE ON public.canvas_connections FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER canvas_connections_set_updated_at BEFORE UPDATE ON public.canvas_connections FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER canvas_course_links_activate_on_subject_change BEFORE UPDATE OF subject_id ON public.canvas_course_links FOR EACH ROW EXECUTE FUNCTION public.canvas_course_links_activate_on_subject_change();

CREATE TRIGGER canvas_course_links_prevent_owner_change BEFORE UPDATE ON public.canvas_course_links FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER canvas_course_links_set_updated_at BEFORE UPDATE ON public.canvas_course_links FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER canvas_credentials_prevent_owner_change BEFORE UPDATE ON public.canvas_credentials FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER canvas_credentials_set_updated_at BEFORE UPDATE ON public.canvas_credentials FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER canvas_item_links_prevent_owner_change BEFORE UPDATE ON public.canvas_item_links FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER canvas_item_links_set_updated_at BEFORE UPDATE ON public.canvas_item_links FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER canvas_review_items_capture_ignored_baseline AFTER UPDATE OF status ON public.canvas_review_items FOR EACH ROW WHEN ((old.status IS DISTINCT FROM new.status)) EXECUTE FUNCTION public.capture_ignored_canvas_review_baseline();

CREATE TRIGGER canvas_review_items_prevent_owner_change BEFORE UPDATE ON public.canvas_review_items FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER canvas_review_items_set_updated_at BEFORE UPDATE ON public.canvas_review_items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER device_tokens_prevent_owner_change BEFORE UPDATE ON public.device_tokens FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER device_tokens_set_updated_at BEFORE UPDATE ON public.device_tokens FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER events_prevent_owner_change BEFORE UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER events_set_updated_at BEFORE UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER events_validate_references BEFORE INSERT OR UPDATE OF owner_id, subject_id, personal_group_id ON public.events FOR EACH ROW EXECUTE FUNCTION public.validate_event_references();

CREATE TRIGGER habit_logs_prevent_owner_change BEFORE UPDATE ON public.habit_logs FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER habit_logs_set_updated_at BEFORE UPDATE ON public.habit_logs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER habit_notes_prevent_owner_change BEFORE UPDATE ON public.habit_notes FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER habit_notes_set_updated_at BEFORE UPDATE ON public.habit_notes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER habit_schedule_versions_prevent_owner_change BEFORE UPDATE ON public.habit_schedule_versions FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER habit_schedule_versions_set_updated_at BEFORE UPDATE ON public.habit_schedule_versions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER habits_prevent_owner_change BEFORE UPDATE ON public.habits FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER habits_set_updated_at BEFORE UPDATE ON public.habits FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER habits_validate_references BEFORE INSERT OR UPDATE OF owner_id, subject_id, personal_group_id ON public.habits FOR EACH ROW EXECUTE FUNCTION public.validate_habit_references();

CREATE TRIGGER koreader_habit_links_prevent_owner_change BEFORE UPDATE ON public.koreader_habit_links FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER koreader_habit_links_set_updated_at BEFORE UPDATE ON public.koreader_habit_links FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER koreader_habit_links_validate_references BEFORE INSERT OR UPDATE OF owner_id, habit_id, device_token_id, status ON public.koreader_habit_links FOR EACH ROW EXECUTE FUNCTION public.validate_koreader_habit_link_references();

CREATE TRIGGER notes_prevent_owner_change BEFORE UPDATE ON public.notes FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER notes_set_updated_at BEFORE UPDATE ON public.notes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER notes_validate_target BEFORE INSERT OR UPDATE OF owner_id, target_type, target_id ON public.notes FOR EACH ROW EXECUTE FUNCTION public.validate_note_target();

CREATE TRIGGER personal_groups_prevent_delete_with_notes BEFORE DELETE ON public.personal_groups FOR EACH ROW EXECUTE FUNCTION public.prevent_personal_group_delete_with_notes();

CREATE TRIGGER personal_groups_prevent_owner_change BEFORE UPDATE ON public.personal_groups FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER personal_groups_set_updated_at BEFORE UPDATE ON public.personal_groups FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER recurring_task_occurrences_prevent_owner_change BEFORE UPDATE ON public.recurring_task_occurrences FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER recurring_task_schedule_versions_prevent_owner_change BEFORE UPDATE ON public.recurring_task_schedule_versions FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER recurring_task_schedule_versions_set_updated_at BEFORE UPDATE ON public.recurring_task_schedule_versions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER recurring_tasks_prevent_owner_change BEFORE UPDATE ON public.recurring_tasks FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER recurring_tasks_set_updated_at BEFORE UPDATE ON public.recurring_tasks FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE TRIGGER recurring_tasks_validate_references BEFORE INSERT OR UPDATE OF owner_id, subject_id, personal_group_id ON public.recurring_tasks FOR EACH ROW EXECUTE FUNCTION public.validate_recurring_task_references();

CREATE TRIGGER subjects_prevent_delete_with_notes BEFORE DELETE ON public.subjects FOR EACH ROW EXECUTE FUNCTION public.prevent_subject_delete_with_notes();

CREATE TRIGGER subjects_prevent_owner_change BEFORE UPDATE ON public.subjects FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_change();

CREATE TRIGGER subjects_set_updated_at BEFORE UPDATE ON public.subjects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE ONLY public.canvas_connections
    ADD CONSTRAINT canvas_connections_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.canvas_course_links
    ADD CONSTRAINT canvas_course_links_connection_fk FOREIGN KEY (connection_id, owner_id) REFERENCES public.canvas_connections(id, owner_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.canvas_course_links
    ADD CONSTRAINT canvas_course_links_subject_fk FOREIGN KEY (subject_id, owner_id) REFERENCES public.subjects(id, owner_id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.canvas_credentials
    ADD CONSTRAINT canvas_credentials_connection_fk FOREIGN KEY (connection_id, owner_id) REFERENCES public.canvas_connections(id, owner_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.canvas_item_links
    ADD CONSTRAINT canvas_item_links_connection_fk FOREIGN KEY (connection_id, owner_id) REFERENCES public.canvas_connections(id, owner_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.canvas_item_links
    ADD CONSTRAINT canvas_item_links_course_fk FOREIGN KEY (course_link_id, owner_id) REFERENCES public.canvas_course_links(id, owner_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.canvas_item_links
    ADD CONSTRAINT canvas_item_links_event_fk FOREIGN KEY (event_id, owner_id) REFERENCES public.events(id, owner_id) ON DELETE SET NULL (event_id);

ALTER TABLE ONLY public.canvas_review_items
    ADD CONSTRAINT canvas_review_items_connection_fk FOREIGN KEY (connection_id, owner_id) REFERENCES public.canvas_connections(id, owner_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.canvas_review_items
    ADD CONSTRAINT canvas_review_items_course_fk FOREIGN KEY (course_link_id, owner_id) REFERENCES public.canvas_course_links(id, owner_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.canvas_sync_runs
    ADD CONSTRAINT canvas_sync_runs_connection_fk FOREIGN KEY (connection_id, owner_id) REFERENCES public.canvas_connections(id, owner_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.device_pairing_codes
    ADD CONSTRAINT device_pairing_codes_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.device_tokens
    ADD CONSTRAINT device_tokens_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_personal_group_id_fkey FOREIGN KEY (personal_group_id) REFERENCES public.personal_groups(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.events
    ADD CONSTRAINT events_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.habit_logs
    ADD CONSTRAINT habit_logs_habit_fk FOREIGN KEY (habit_id, owner_id) REFERENCES public.habits(id, owner_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.habit_logs
    ADD CONSTRAINT habit_logs_koreader_link_fk FOREIGN KEY (koreader_link_id, owner_id) REFERENCES public.koreader_habit_links(id, owner_id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.habit_notes
    ADD CONSTRAINT habit_notes_habit_fk FOREIGN KEY (habit_id, owner_id) REFERENCES public.habits(id, owner_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.habit_schedule_versions
    ADD CONSTRAINT habit_schedule_versions_habit_fk FOREIGN KEY (habit_id, owner_id) REFERENCES public.habits(id, owner_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.habits
    ADD CONSTRAINT habits_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.habits
    ADD CONSTRAINT habits_personal_group_id_fkey FOREIGN KEY (personal_group_id) REFERENCES public.personal_groups(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.habits
    ADD CONSTRAINT habits_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.koreader_habit_links
    ADD CONSTRAINT koreader_habit_links_device_fk FOREIGN KEY (device_token_id) REFERENCES public.device_tokens(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.koreader_habit_links
    ADD CONSTRAINT koreader_habit_links_habit_fk FOREIGN KEY (habit_id, owner_id) REFERENCES public.habits(id, owner_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.koreader_habit_links
    ADD CONSTRAINT koreader_habit_links_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mcp_access_tokens
    ADD CONSTRAINT mcp_access_tokens_grant_id_fkey FOREIGN KEY (grant_id) REFERENCES public.mcp_oauth_grants(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mcp_audit_events
    ADD CONSTRAINT mcp_audit_events_grant_id_fkey FOREIGN KEY (grant_id) REFERENCES public.mcp_oauth_grants(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.mcp_authorization_codes
    ADD CONSTRAINT mcp_authorization_codes_client_grant_fk FOREIGN KEY (grant_id, client_id) REFERENCES public.mcp_oauth_grants(id, client_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mcp_authorization_codes
    ADD CONSTRAINT mcp_authorization_codes_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.mcp_oauth_clients(client_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mcp_authorization_codes
    ADD CONSTRAINT mcp_authorization_codes_grant_id_fkey FOREIGN KEY (grant_id) REFERENCES public.mcp_oauth_grants(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mcp_authorization_requests
    ADD CONSTRAINT mcp_authorization_requests_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.mcp_oauth_clients(client_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mcp_authorization_requests
    ADD CONSTRAINT mcp_authorization_requests_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mcp_idempotency_receipts
    ADD CONSTRAINT mcp_idempotency_receipts_grant_id_fkey FOREIGN KEY (grant_id) REFERENCES public.mcp_oauth_grants(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mcp_idempotency_receipts
    ADD CONSTRAINT mcp_idempotency_receipts_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mcp_oauth_grants
    ADD CONSTRAINT mcp_oauth_grants_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.mcp_oauth_clients(client_id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.mcp_oauth_grants
    ADD CONSTRAINT mcp_oauth_grants_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.mcp_refresh_tokens
    ADD CONSTRAINT mcp_refresh_tokens_grant_id_fkey FOREIGN KEY (grant_id) REFERENCES public.mcp_oauth_grants(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.notes
    ADD CONSTRAINT notes_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.personal_groups
    ADD CONSTRAINT personal_groups_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.recurring_task_occurrences
    ADD CONSTRAINT recurring_task_occurrences_task_fk FOREIGN KEY (recurring_task_id, owner_id) REFERENCES public.recurring_tasks(id, owner_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.recurring_task_schedule_versions
    ADD CONSTRAINT recurring_task_schedule_versions_task_fk FOREIGN KEY (recurring_task_id, owner_id) REFERENCES public.recurring_tasks(id, owner_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.recurring_tasks
    ADD CONSTRAINT recurring_tasks_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.recurring_tasks
    ADD CONSTRAINT recurring_tasks_personal_group_id_fkey FOREIGN KEY (personal_group_id) REFERENCES public.personal_groups(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.recurring_tasks
    ADD CONSTRAINT recurring_tasks_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE public.canvas_connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY canvas_connections_select_own ON public.canvas_connections FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.canvas_course_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY canvas_course_links_select_own ON public.canvas_course_links FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.canvas_credentials ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.canvas_item_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY canvas_item_links_select_own ON public.canvas_item_links FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.canvas_review_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY canvas_review_items_select_own ON public.canvas_review_items FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.canvas_sync_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY canvas_sync_runs_select_own ON public.canvas_sync_runs FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.device_pairing_codes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.device_pairing_rate_limits ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

CREATE POLICY events_delete_own ON public.events FOR DELETE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY events_insert_own ON public.events FOR INSERT TO authenticated WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY events_select_own ON public.events FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY events_update_own ON public.events FOR UPDATE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.habit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY habit_logs_delete_manual_own ON public.habit_logs FOR DELETE TO authenticated USING (((owner_id = ( SELECT auth.uid() AS uid)) AND (source = 'manual'::text)));

CREATE POLICY habit_logs_insert_manual_own ON public.habit_logs FOR INSERT TO authenticated WITH CHECK (((owner_id = ( SELECT auth.uid() AS uid)) AND (source = 'manual'::text)));

CREATE POLICY habit_logs_select_own ON public.habit_logs FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY habit_logs_update_manual_own ON public.habit_logs FOR UPDATE TO authenticated USING (((owner_id = ( SELECT auth.uid() AS uid)) AND (source = 'manual'::text))) WITH CHECK (((owner_id = ( SELECT auth.uid() AS uid)) AND (source = 'manual'::text)));

ALTER TABLE public.habit_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY habit_notes_delete_own ON public.habit_notes FOR DELETE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY habit_notes_insert_own ON public.habit_notes FOR INSERT TO authenticated WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY habit_notes_select_own ON public.habit_notes FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY habit_notes_update_own ON public.habit_notes FOR UPDATE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.habit_schedule_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY habit_schedule_versions_delete_own ON public.habit_schedule_versions FOR DELETE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY habit_schedule_versions_insert_own ON public.habit_schedule_versions FOR INSERT TO authenticated WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY habit_schedule_versions_select_own ON public.habit_schedule_versions FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY habit_schedule_versions_update_own ON public.habit_schedule_versions FOR UPDATE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.habits ENABLE ROW LEVEL SECURITY;

CREATE POLICY habits_delete_own ON public.habits FOR DELETE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY habits_insert_own ON public.habits FOR INSERT TO authenticated WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY habits_select_own ON public.habits FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY habits_update_own ON public.habits FOR UPDATE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.koreader_habit_links ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mcp_access_tokens ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mcp_audit_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mcp_authorization_codes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mcp_authorization_requests ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mcp_idempotency_receipts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mcp_oauth_clients ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mcp_oauth_grants ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mcp_rate_limit_buckets ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mcp_refresh_tokens ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY notes_delete_own ON public.notes FOR DELETE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY notes_insert_own ON public.notes FOR INSERT TO authenticated WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY notes_select_own ON public.notes FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY notes_update_own ON public.notes FOR UPDATE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.personal_groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY personal_groups_delete_own ON public.personal_groups FOR DELETE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY personal_groups_insert_own ON public.personal_groups FOR INSERT TO authenticated WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY personal_groups_select_own ON public.personal_groups FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY personal_groups_update_own ON public.personal_groups FOR UPDATE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.recurring_task_occurrences ENABLE ROW LEVEL SECURITY;

CREATE POLICY recurring_task_occurrences_delete_own ON public.recurring_task_occurrences FOR DELETE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY recurring_task_occurrences_insert_own ON public.recurring_task_occurrences FOR INSERT TO authenticated WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY recurring_task_occurrences_select_own ON public.recurring_task_occurrences FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY recurring_task_occurrences_update_own ON public.recurring_task_occurrences FOR UPDATE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.recurring_task_schedule_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY recurring_task_schedule_versions_delete_own ON public.recurring_task_schedule_versions FOR DELETE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY recurring_task_schedule_versions_insert_own ON public.recurring_task_schedule_versions FOR INSERT TO authenticated WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY recurring_task_schedule_versions_select_own ON public.recurring_task_schedule_versions FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY recurring_task_schedule_versions_update_own ON public.recurring_task_schedule_versions FOR UPDATE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.recurring_tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY recurring_tasks_delete_own ON public.recurring_tasks FOR DELETE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY recurring_tasks_insert_own ON public.recurring_tasks FOR INSERT TO authenticated WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY recurring_tasks_select_own ON public.recurring_tasks FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY recurring_tasks_update_own ON public.recurring_tasks FOR UPDATE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;

CREATE POLICY subjects_delete_own ON public.subjects FOR DELETE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY subjects_insert_own ON public.subjects FOR INSERT TO authenticated WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY subjects_select_own ON public.subjects FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY subjects_update_own ON public.subjects FOR UPDATE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

-- Supabase grants broad default privileges on public objects. Start from zero
-- and re-create exactly the privileges that production had.

REVOKE ALL ON TABLE public.koreader_habit_links FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.canvas_connections FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.canvas_course_links FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.canvas_credentials FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.canvas_item_links FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.canvas_review_items FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.canvas_sync_runs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.device_pairing_codes FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.device_pairing_rate_limits FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.device_tokens FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.events FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.habit_logs FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.habit_notes FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.habit_schedule_versions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.habits FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.mcp_access_tokens FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.mcp_audit_events FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.mcp_authorization_codes FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.mcp_authorization_requests FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.mcp_idempotency_receipts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.mcp_oauth_clients FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.mcp_oauth_grants FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.mcp_rate_limit_buckets FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.mcp_refresh_tokens FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.notes FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.personal_groups FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.recurring_task_occurrences FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.recurring_task_schedule_versions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.recurring_tasks FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.subjects FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.koreader_habit_links TO service_role;
GRANT ALL ON TABLE public.canvas_connections TO service_role;
GRANT ALL ON TABLE public.canvas_course_links TO service_role;
GRANT ALL ON TABLE public.canvas_credentials TO service_role;
GRANT ALL ON TABLE public.canvas_item_links TO service_role;
GRANT ALL ON TABLE public.canvas_review_items TO service_role;
GRANT ALL ON TABLE public.canvas_sync_runs TO service_role;
GRANT ALL ON TABLE public.device_pairing_codes TO service_role;
GRANT ALL ON TABLE public.device_pairing_rate_limits TO service_role;
GRANT ALL ON TABLE public.device_tokens TO service_role;
GRANT ALL ON TABLE public.events TO service_role;
GRANT ALL ON TABLE public.habit_logs TO service_role;
GRANT ALL ON TABLE public.habit_notes TO service_role;
GRANT ALL ON TABLE public.habit_schedule_versions TO service_role;
GRANT ALL ON TABLE public.habits TO service_role;
GRANT ALL ON TABLE public.mcp_access_tokens TO service_role;
GRANT ALL ON TABLE public.mcp_audit_events TO service_role;
GRANT ALL ON TABLE public.mcp_authorization_codes TO service_role;
GRANT ALL ON TABLE public.mcp_authorization_requests TO service_role;
GRANT ALL ON TABLE public.mcp_idempotency_receipts TO service_role;
GRANT ALL ON TABLE public.mcp_oauth_clients TO service_role;
GRANT ALL ON TABLE public.mcp_oauth_grants TO service_role;
GRANT ALL ON TABLE public.mcp_rate_limit_buckets TO service_role;
GRANT ALL ON TABLE public.mcp_refresh_tokens TO service_role;
GRANT ALL ON TABLE public.notes TO service_role;
GRANT ALL ON TABLE public.personal_groups TO service_role;
GRANT ALL ON TABLE public.recurring_task_occurrences TO service_role;
GRANT ALL ON TABLE public.recurring_task_schedule_versions TO service_role;
GRANT ALL ON TABLE public.recurring_tasks TO service_role;
GRANT ALL ON TABLE public.subjects TO service_role;
REVOKE ALL ON FUNCTION public.update_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.apply_canvas_review(p_review_item_id uuid, p_decision text, p_target_id uuid, p_overrides jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_canvas_review(p_review_item_id uuid, p_decision text, p_target_id uuid, p_overrides jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.canvas_course_links_activate_on_subject_change() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.canvas_course_links_activate_on_subject_change() TO service_role;
REVOKE ALL ON FUNCTION public.capture_ignored_canvas_review_baseline() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.capture_ignored_canvas_review_baseline() TO service_role;
REVOKE ALL ON FUNCTION public.consume_device_pairing_attempt(p_rate_key_hash text, p_limit integer, p_window_seconds integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_device_pairing_attempt(p_rate_key_hash text, p_limit integer, p_window_seconds integer) TO service_role;
REVOKE ALL ON FUNCTION public.mcp_claim_idempotency(p_key_hash text, p_owner_id uuid, p_grant_id uuid, p_tool_name text, p_request_hash text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mcp_claim_idempotency(p_key_hash text, p_owner_id uuid, p_grant_id uuid, p_tool_name text, p_request_hash text) TO service_role;
REVOKE ALL ON FUNCTION public.mcp_complete_idempotency(p_key_hash text, p_request_hash text, p_response jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mcp_complete_idempotency(p_key_hash text, p_request_hash text, p_response jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.mcp_consume_rate_limit(p_bucket_key text, p_window_seconds integer, p_limit integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mcp_consume_rate_limit(p_bucket_key text, p_window_seconds integer, p_limit integer) TO service_role;
REVOKE ALL ON FUNCTION public.prevent_owner_change() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prevent_owner_change() TO service_role;
REVOKE ALL ON FUNCTION public.prevent_personal_group_delete_with_notes() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prevent_personal_group_delete_with_notes() TO service_role;
REVOKE ALL ON FUNCTION public.prevent_subject_delete_with_notes() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prevent_subject_delete_with_notes() TO service_role;
REVOKE ALL ON FUNCTION public.redeem_device_pairing_code(p_code_hash text, p_token_hash text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_device_pairing_code(p_code_hash text, p_token_hash text) TO service_role;
REVOKE ALL ON FUNCTION public.rotate_device_token(p_token_id uuid, p_token_hash text, p_label text, p_scopes text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rotate_device_token(p_token_id uuid, p_token_hash text, p_label text, p_scopes text[]) TO service_role;
REVOKE ALL ON FUNCTION public.setup_koreader_habit_links(p_device_token_id uuid, p_timezone text, p_links jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.setup_koreader_habit_links(p_device_token_id uuid, p_timezone text, p_links jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.unlink_canvas_course_link(p_course_link_id uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.unlink_canvas_course_link(p_course_link_id uuid) TO service_role;
REVOKE ALL ON FUNCTION public.validate_event_references() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_event_references() TO service_role;
REVOKE ALL ON FUNCTION public.validate_habit_references() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_habit_references() TO service_role;
REVOKE ALL ON FUNCTION public.validate_koreader_habit_link_references() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_koreader_habit_link_references() TO service_role;
REVOKE ALL ON FUNCTION public.validate_note_target() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_note_target() TO service_role;
REVOKE ALL ON FUNCTION public.validate_recurring_task_references() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_recurring_task_references() TO service_role;
GRANT EXECUTE ON FUNCTION public.apply_canvas_review(p_review_item_id uuid, p_decision text, p_target_id uuid, p_overrides jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.rotate_device_token(p_token_id uuid, p_token_hash text, p_label text, p_scopes text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.setup_koreader_habit_links(p_device_token_id uuid, p_timezone text, p_links jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unlink_canvas_course_link(p_course_link_id uuid) TO authenticated;
GRANT SELECT ON TABLE public.canvas_connections TO authenticated;
GRANT SELECT ON TABLE public.canvas_course_links TO authenticated;
GRANT SELECT ON TABLE public.canvas_item_links TO authenticated;
GRANT SELECT ON TABLE public.canvas_review_items TO authenticated;
GRANT SELECT ON TABLE public.canvas_sync_runs TO authenticated;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.events TO authenticated;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.habit_logs TO authenticated;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.habit_notes TO authenticated;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.habit_schedule_versions TO authenticated;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.habits TO authenticated;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.notes TO authenticated;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.personal_groups TO authenticated;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.recurring_task_occurrences TO authenticated;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.recurring_task_schedule_versions TO authenticated;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.recurring_tasks TO authenticated;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.subjects TO authenticated;
