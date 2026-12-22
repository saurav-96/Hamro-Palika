-- 0005_system_maintenance.sql
-- Hamro Palika: Lightweight Supabase Free Plan inactivity-monitoring & maintenance system
-- Dedicated table + atomic idempotent insert & cleanup functions (max 5-6 rows retained).
-- Never touches profiles, complaints, notifications, or any citizen/application table.

-- ============================================================================
-- 1. Dedicated Maintenance Table
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.system_maintenance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL DEFAULT 'scheduled_heartbeat',
  run_key TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  metadata JSONB
);

COMMENT ON TABLE public.system_maintenance_logs IS
  'Dedicated lightweight table for scheduled maintenance heartbeats. Retained at <= 6 rows. Never stores citizen or application data.';

-- ============================================================================
-- 2. Row-Level Security & Minimum Privileges
-- ============================================================================
ALTER TABLE public.system_maintenance_logs ENABLE ROW LEVEL SECURITY;

-- Revoke all default public/anon/authenticated privileges
REVOKE ALL ON TABLE public.system_maintenance_logs FROM PUBLIC, anon, authenticated;

-- Allow read-only inspection for super_admin via RLS; citizens and staff have zero access
GRANT SELECT ON TABLE public.system_maintenance_logs TO authenticated;

CREATE POLICY "system_maintenance_logs_select_super_admin"
  ON public.system_maintenance_logs FOR SELECT
  TO authenticated
  USING (private.is_super_admin());

-- ============================================================================
-- 3. Cleanup Function (retains latest 5-6 rows in system_maintenance_logs only)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.cleanup_system_maintenance_logs(
  p_keep_count INT DEFAULT 5
)
RETURNS INT
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_keep INT;
  v_deleted INT := 0;
BEGIN
  -- Clamp retention strictly between 1 and 6 records (default 5)
  v_keep := GREATEST(1, LEAST(COALESCE(p_keep_count, 5), 6));

  DELETE FROM public.system_maintenance_logs
  WHERE id NOT IN (
    SELECT id
    FROM public.system_maintenance_logs
    ORDER BY created_at DESC, id DESC
    LIMIT v_keep
  );

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$;

-- ============================================================================
-- 4. Atomic Idempotent Maintenance Function (Insert + Cleanup in one call)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.record_system_maintenance(
  p_event_type TEXT DEFAULT 'scheduled_heartbeat',
  p_run_key TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb,
  p_keep_count INT DEFAULT 5
)
RETURNS TABLE (
  log_id UUID,
  inserted BOOLEAN,
  deleted_count INT,
  recorded_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id UUID;
  v_created_at TIMESTAMPTZ;
  v_inserted BOOLEAN := false;
  v_deleted INT := 0;
BEGIN
  IF p_run_key IS NOT NULL AND btrim(p_run_key) <> '' THEN
    INSERT INTO public.system_maintenance_logs (event_type, run_key, metadata)
    VALUES (
      COALESCE(NULLIF(btrim(p_event_type), ''), 'scheduled_heartbeat'),
      btrim(p_run_key),
      p_metadata
    )
    ON CONFLICT (run_key) DO NOTHING
    RETURNING id, created_at INTO v_id, v_created_at;

    IF v_id IS NOT NULL THEN
      v_inserted := true;
    ELSE
      SELECT s.id, s.created_at
      INTO v_id, v_created_at
      FROM public.system_maintenance_logs s
      WHERE s.run_key = btrim(p_run_key);
      v_inserted := false;
    END IF;
  ELSE
    INSERT INTO public.system_maintenance_logs (event_type, metadata)
    VALUES (
      COALESCE(NULLIF(btrim(p_event_type), ''), 'scheduled_heartbeat'),
      p_metadata
    )
    RETURNING id, created_at INTO v_id, v_created_at;
    v_inserted := true;
  END IF;

  v_deleted := public.cleanup_system_maintenance_logs(p_keep_count);

  RETURN QUERY SELECT v_id, v_inserted, v_deleted, v_created_at;
END;
$$;

-- Restrict execution exclusively to service_role (never callable by anon or authenticated)
REVOKE ALL ON FUNCTION public.cleanup_system_maintenance_logs(INT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_system_maintenance(TEXT, TEXT, JSONB, INT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.cleanup_system_maintenance_logs(INT) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_system_maintenance(TEXT, TEXT, JSONB, INT) TO service_role;
