-- 0006_app_settings.sql
-- Hamro Palika: Super-Admin editable application settings (branding, menus, sections, categories, ward count)

-- ============================================================================
-- 1. Widen ward_number constraints (1..35) so any Palika ward count works
-- ============================================================================
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS chk_profiles_ward_number;
ALTER TABLE public.profiles
  ADD CONSTRAINT chk_profiles_ward_number
  CHECK (ward_number IS NULL OR ward_number BETWEEN 1 AND 35);

ALTER TABLE public.complaints DROP CONSTRAINT IF EXISTS chk_complaints_ward_number;
ALTER TABLE public.complaints
  ADD CONSTRAINT chk_complaints_ward_number
  CHECK (ward_number BETWEEN 1 AND 35);

ALTER TABLE public.staff_permissions DROP CONSTRAINT IF EXISTS chk_staff_permissions_ward_number;
ALTER TABLE public.staff_permissions
  ADD CONSTRAINT chk_staff_permissions_ward_number
  CHECK (ward_number IS NULL OR ward_number BETWEEN 1 AND 35);

-- ============================================================================
-- 2. app_settings table
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.app_settings IS
  'Dynamic application branding, menu labels, section titles, categories, and ward configuration editable exclusively by super_admin.';

CREATE TRIGGER trg_app_settings_updated_at
  BEFORE UPDATE ON public.app_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Audit log trigger on settings changes
CREATE OR REPLACE FUNCTION public.handle_app_settings_audit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  VALUES (
    COALESCE((SELECT auth.uid()), NEW.updated_by),
    'update_app_settings',
    'app_settings',
    NULL,
    jsonb_build_object('key', NEW.key, 'updated_at', NEW.updated_at)
  );
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_app_settings_audit() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_app_settings_audit
  AFTER INSERT OR UPDATE ON public.app_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_app_settings_audit();

-- ============================================================================
-- 3. Row-Level Security (Public read; Super Admin write only)
-- ============================================================================
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON TABLE public.app_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.app_settings TO authenticated;

CREATE POLICY "app_settings_select_public"
  ON public.app_settings FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "app_settings_insert_super_admin"
  ON public.app_settings FOR INSERT
  TO authenticated
  WITH CHECK (private.is_super_admin());

CREATE POLICY "app_settings_update_super_admin"
  ON public.app_settings FOR UPDATE
  TO authenticated
  USING (private.is_super_admin())
  WITH CHECK (private.is_super_admin());

CREATE POLICY "app_settings_delete_super_admin"
  ON public.app_settings FOR DELETE
  TO authenticated
  USING (private.is_super_admin());

-- ============================================================================
-- 4. Seed default Hamro Palika site_config
-- ============================================================================
INSERT INTO public.app_settings (key, value)
VALUES (
  'site_config',
  jsonb_build_object(
    'wardCount', 19,
    'hiddenCitizenNav', '[]'::jsonb,
    'hiddenAdminNav', '[]'::jsonb,
    'overrides', jsonb_build_object(
      'en', jsonb_build_object(
        'app', jsonb_build_object(
          'name', 'Hamro Palika',
          'nameEn', 'Hamro Palika'
        )
      ),
      'ne', jsonb_build_object(
        'app', jsonb_build_object(
          'name', 'हाम्रो पालिका',
          'nameEn', 'Hamro Palika'
        )
      )
    )
  )
)
ON CONFLICT (key) DO NOTHING;
