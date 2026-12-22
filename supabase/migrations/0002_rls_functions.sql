-- 0002_rls_functions.sql
-- Hamro Palika: Private security helpers, triggers, RPCs, and strict RLS policies

-- ============================================================================
-- 1. Private Schema & Security Helper Functions
-- ============================================================================
CREATE SCHEMA IF NOT EXISTS private;

REVOKE ALL ON SCHEMA private FROM PUBLIC;
REVOKE ALL ON SCHEMA private FROM anon;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = 'super_admin'
      AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION private.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = 'staff'
      AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION private.has_staff_permission(
  p_permission TEXT,
  p_ward INT DEFAULT NULL,
  p_category TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    private.is_super_admin()
    OR (
      private.is_staff()
      AND EXISTS (
        SELECT 1
        FROM public.staff_permissions sp
        WHERE sp.staff_id = (SELECT auth.uid())
          AND sp.permission = p_permission
          AND (sp.ward_number IS NULL OR p_ward IS NULL OR sp.ward_number = p_ward)
          AND (sp.category IS NULL OR p_category IS NULL OR sp.category = p_category)
      )
    );
$$;

REVOKE ALL ON FUNCTION private.is_super_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_staff() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.has_staff_permission(TEXT, INT, TEXT) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION private.is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_staff() TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_staff_permission(TEXT, INT, TEXT) TO authenticated;

-- ============================================================================
-- 2. Enable RLS on All 10 Tables
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.internal_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. Auth & Profile Triggers
-- ============================================================================

-- Safely create a citizen profile on auth.users insert (never trust client role)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_ward INT;
  v_raw_ward TEXT;
BEGIN
  v_raw_ward := NEW.raw_user_meta_data->>'ward_number';
  IF v_raw_ward ~ '^[0-9]+$' AND v_raw_ward::INT BETWEEN 1 AND 35 THEN
    v_ward := v_raw_ward::INT;
  ELSE
    v_ward := NULL;
  END IF;

  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    phone,
    ward_number,
    address,
    gender,
    role
  )
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(btrim(NEW.raw_user_meta_data->>'full_name'), ''),
      NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
      'Citizen'
    ),
    COALESCE(NEW.email, ''),
    NULLIF(btrim(NEW.raw_user_meta_data->>'phone'), ''),
    v_ward,
    NULLIF(btrim(NEW.raw_user_meta_data->>'address'), ''),
    NULLIF(btrim(NEW.raw_user_meta_data->>'gender'), ''),
    'citizen'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Prevent non-super-admins from escalating role or toggling is_active
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NOT NULL AND NOT private.is_super_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Only super_admin can modify user role'
        USING ERRCODE = '42501';
    END IF;
    IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Only super_admin can modify is_active'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_prevent_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- ============================================================================
-- 4. Complaint Reference Number & Lifecycle Triggers
-- ============================================================================
CREATE SEQUENCE IF NOT EXISTS public.complaint_ref_seq START 1;

CREATE OR REPLACE FUNCTION public.handle_complaint_before_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.reference_number IS NULL OR btrim(NEW.reference_number) = '' THEN
    NEW.reference_number :=
      'HP-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.complaint_ref_seq')::TEXT, 4, '0');
  END IF;

  -- Citizens cannot pre-set status, assignment, or rejection reason
  IF (SELECT auth.uid()) IS NOT NULL
     AND NOT private.is_super_admin()
     AND NOT private.is_staff() THEN
    NEW.status := 'pending';
    NEW.assigned_staff_id := NULL;
    NEW.rejection_reason := NULL;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_complaints_before_insert
  BEFORE INSERT ON public.complaints
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_complaint_before_insert();

CREATE OR REPLACE FUNCTION public.handle_complaint_after_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.complaint_status_history (
    complaint_id,
    previous_status,
    new_status,
    updated_by,
    note
  )
  VALUES (
    NEW.id,
    NULL,
    NEW.status,
    NEW.citizen_id,
    'Complaint submitted'
  );

  INSERT INTO public.notifications (
    user_id,
    title,
    message,
    notification_type,
    related_complaint_id
  )
  VALUES (
    NEW.citizen_id,
    'Complaint Submitted',
    'Your complaint (' || NEW.reference_number || ') has been registered and is pending review.',
    'status_update',
    NEW.id
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_complaints_after_insert
  AFTER INSERT ON public.complaints
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_complaint_after_insert();

-- ============================================================================
-- 5. Complaint Responses Trigger
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_complaint_response_after_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_citizen_id UUID;
  v_ref_num TEXT;
  v_notify BOOLEAN;
BEGIN
  SELECT c.citizen_id, c.reference_number, p.notify_responses
  INTO v_citizen_id, v_ref_num, v_notify
  FROM public.complaints c
  JOIN public.profiles p ON p.id = c.citizen_id
  WHERE c.id = NEW.complaint_id;

  IF v_citizen_id IS NOT NULL AND COALESCE(v_notify, true) THEN
    INSERT INTO public.notifications (
      user_id,
      title,
      message,
      notification_type,
      related_complaint_id
    )
    VALUES (
      v_citizen_id,
      'New Official Response',
      'An official response was posted on complaint ' || v_ref_num || '.',
      'admin_response',
      NEW.complaint_id
    );
  END IF;

  INSERT INTO public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  VALUES (
    COALESCE(NEW.admin_id, (SELECT auth.uid())),
    'respond_complaint',
    'complaint',
    NEW.complaint_id,
    jsonb_build_object('response_id', NEW.id)
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_complaint_responses_after_insert
  AFTER INSERT ON public.complaint_responses
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_complaint_response_after_insert();

-- ============================================================================
-- 6. Announcements Publish Trigger & RPC
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_announcement_before_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.is_published = true AND NEW.published_at IS NULL THEN
    NEW.published_at := now();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_announcements_before_write
  BEFORE INSERT OR UPDATE ON public.announcements
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_announcement_before_write();

CREATE OR REPLACE FUNCTION public.handle_announcement_after_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_should_notify BOOLEAN := false;
BEGIN
  IF TG_OP = 'INSERT' AND NEW.is_published = true THEN
    v_should_notify := true;
  ELSIF TG_OP = 'UPDATE' AND OLD.is_published = false AND NEW.is_published = true THEN
    v_should_notify := true;
  END IF;

  IF v_should_notify THEN
    INSERT INTO public.notifications (
      user_id,
      title,
      message,
      notification_type
    )
    SELECT
      p.id,
      NEW.title,
      left(NEW.description, 200),
      'announcement'
    FROM public.profiles p
    WHERE p.role = 'citizen'
      AND p.is_active = true
      AND p.notify_announcements = true
      AND (
        cardinality(NEW.target_wards) = 0
        OR p.ward_number = ANY(NEW.target_wards)
      );

    INSERT INTO public.audit_logs (
      actor_id,
      action,
      entity_type,
      entity_id,
      metadata
    )
    VALUES (
      COALESCE((SELECT auth.uid()), NEW.created_by),
      'publish_announcement',
      'announcement',
      NEW.id,
      jsonb_build_object('target_wards', NEW.target_wards)
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_announcements_after_write
  AFTER INSERT OR UPDATE ON public.announcements
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_announcement_after_write();

-- ============================================================================
-- 7. RPC Functions
-- ============================================================================
CREATE OR REPLACE FUNCTION public.update_complaint_status(
  p_complaint_id UUID,
  p_new_status TEXT,
  p_note TEXT DEFAULT NULL,
  p_rejection_reason TEXT DEFAULT NULL
)
RETURNS public.complaints
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID;
  v_complaint public.complaints;
  v_updated public.complaints;
  v_notify BOOLEAN;
BEGIN
  v_actor := (SELECT auth.uid());
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_new_status NOT IN ('pending', 'reviewing', 'in_progress', 'resolved', 'rejected') THEN
    RAISE EXCEPTION 'Invalid complaint status: %', p_new_status USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_complaint
  FROM public.complaints
  WHERE id = p_complaint_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Complaint not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    private.is_super_admin()
    OR private.has_staff_permission('update_status', v_complaint.ward_number, v_complaint.category)
  ) THEN
    RAISE EXCEPTION 'Insufficient permissions to update complaint status'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.complaints
  SET
    status = p_new_status,
    rejection_reason = CASE
      WHEN p_new_status = 'rejected' THEN COALESCE(NULLIF(btrim(p_rejection_reason), ''), rejection_reason)
      ELSE rejection_reason
    END,
    updated_at = now()
  WHERE id = p_complaint_id
  RETURNING * INTO v_updated;

  INSERT INTO public.complaint_status_history (
    complaint_id,
    previous_status,
    new_status,
    updated_by,
    note
  )
  VALUES (
    p_complaint_id,
    v_complaint.status,
    p_new_status,
    v_actor,
    NULLIF(btrim(p_note), '')
  );

  SELECT notify_status INTO v_notify
  FROM public.profiles
  WHERE id = v_complaint.citizen_id;

  IF COALESCE(v_notify, true) THEN
    INSERT INTO public.notifications (
      user_id,
      title,
      message,
      notification_type,
      related_complaint_id
    )
    VALUES (
      v_complaint.citizen_id,
      'Complaint Status Updated',
      'Complaint ' || v_complaint.reference_number || ' status changed from '
        || v_complaint.status || ' to ' || p_new_status || '.',
      'status_update',
      p_complaint_id
    );
  END IF;

  INSERT INTO public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  VALUES (
    v_actor,
    'update_complaint_status',
    'complaint',
    p_complaint_id,
    jsonb_build_object(
      'previous_status', v_complaint.status,
      'new_status', p_new_status,
      'note', p_note,
      'rejection_reason', p_rejection_reason
    )
  );

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_complaint_staff(
  p_complaint_id UUID,
  p_staff_id UUID
)
RETURNS public.complaints
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID;
  v_complaint public.complaints;
  v_updated public.complaints;
BEGIN
  v_actor := (SELECT auth.uid());
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_complaint
  FROM public.complaints
  WHERE id = p_complaint_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Complaint not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    private.is_super_admin()
    OR private.has_staff_permission('manage_complaints', v_complaint.ward_number, v_complaint.category)
  ) THEN
    RAISE EXCEPTION 'Insufficient permissions to assign staff'
      USING ERRCODE = '42501';
  END IF;

  IF p_staff_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = p_staff_id
      AND role IN ('staff', 'super_admin')
      AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Target assignee must be an active staff or super_admin user'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.complaints
  SET
    assigned_staff_id = p_staff_id,
    updated_at = now()
  WHERE id = p_complaint_id
  RETURNING * INTO v_updated;

  INSERT INTO public.audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    metadata
  )
  VALUES (
    v_actor,
    'assign_complaint_staff',
    'complaint',
    p_complaint_id,
    jsonb_build_object(
      'previous_staff_id', v_complaint.assigned_staff_id,
      'assigned_staff_id', p_staff_id
    )
  );

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_announcement_with_notifications(
  p_announcement_id UUID
)
RETURNS public.announcements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID;
  v_updated public.announcements;
BEGIN
  v_actor := (SELECT auth.uid());
  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF NOT (
    private.is_super_admin()
    OR private.has_staff_permission('manage_announcements')
  ) THEN
    RAISE EXCEPTION 'Insufficient permissions to publish announcements'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.announcements
  SET
    is_published = true,
    published_at = COALESCE(published_at, now()),
    updated_at = now()
  WHERE id = p_announcement_id
  RETURNING * INTO v_updated;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Announcement not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.update_complaint_status(UUID, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.assign_complaint_staff(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.publish_announcement_with_notifications(UUID) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.update_complaint_status(UUID, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_complaint_staff(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_announcement_with_notifications(UUID) TO authenticated;

-- ============================================================================
-- 8. Row-Level Security Policies (Strict, TO authenticated)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- profiles
-- ----------------------------------------------------------------------------
CREATE POLICY "profiles_select_own_or_authorized"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = (select auth.uid())
    OR private.is_super_admin()
    OR (
      role = 'citizen'
      AND (
        private.has_staff_permission('view_citizens')
        OR private.has_staff_permission('view_complaints')
      )
    )
  );

CREATE POLICY "profiles_insert_super_admin"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (private.is_super_admin());

CREATE POLICY "profiles_update_own_or_super_admin"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (
    id = (select auth.uid())
    OR private.is_super_admin()
  )
  WITH CHECK (
    id = (select auth.uid())
    OR private.is_super_admin()
  );

CREATE POLICY "profiles_delete_super_admin"
  ON public.profiles FOR DELETE
  TO authenticated
  USING (private.is_super_admin());

-- ----------------------------------------------------------------------------
-- complaints
-- ----------------------------------------------------------------------------
CREATE POLICY "complaints_select_own_or_staff"
  ON public.complaints FOR SELECT
  TO authenticated
  USING (
    citizen_id = (select auth.uid())
    OR private.is_super_admin()
    OR private.has_staff_permission('view_complaints', ward_number, category)
    OR private.has_staff_permission('manage_complaints', ward_number, category)
  );

CREATE POLICY "complaints_insert_own"
  ON public.complaints FOR INSERT
  TO authenticated
  WITH CHECK (
    citizen_id = (select auth.uid())
    OR private.is_super_admin()
  );

CREATE POLICY "complaints_update_authorized_staff"
  ON public.complaints FOR UPDATE
  TO authenticated
  USING (
    private.is_super_admin()
    OR private.has_staff_permission('manage_complaints', ward_number, category)
    OR private.has_staff_permission('update_status', ward_number, category)
  )
  WITH CHECK (
    private.is_super_admin()
    OR private.has_staff_permission('manage_complaints', ward_number, category)
    OR private.has_staff_permission('update_status', ward_number, category)
  );

CREATE POLICY "complaints_delete_super_admin"
  ON public.complaints FOR DELETE
  TO authenticated
  USING (private.is_super_admin());

-- ----------------------------------------------------------------------------
-- complaint_images
-- ----------------------------------------------------------------------------
CREATE POLICY "complaint_images_select_own_or_staff"
  ON public.complaint_images FOR SELECT
  TO authenticated
  USING (
    private.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.complaints c
      WHERE c.id = complaint_id
        AND (
          c.citizen_id = (select auth.uid())
          OR private.has_staff_permission('view_complaints', c.ward_number, c.category)
          OR private.has_staff_permission('manage_complaints', c.ward_number, c.category)
        )
    )
  );

CREATE POLICY "complaint_images_insert_own_or_admin"
  ON public.complaint_images FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.complaints c
      WHERE c.id = complaint_id
        AND c.citizen_id = (select auth.uid())
    )
  );

CREATE POLICY "complaint_images_delete_own_pending_or_admin"
  ON public.complaint_images FOR DELETE
  TO authenticated
  USING (
    private.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.complaints c
      WHERE c.id = complaint_id
        AND c.citizen_id = (select auth.uid())
        AND c.status = 'pending'
    )
  );

-- ----------------------------------------------------------------------------
-- complaint_status_history
-- ----------------------------------------------------------------------------
CREATE POLICY "status_history_select_own_or_staff"
  ON public.complaint_status_history FOR SELECT
  TO authenticated
  USING (
    private.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.complaints c
      WHERE c.id = complaint_id
        AND (
          c.citizen_id = (select auth.uid())
          OR private.has_staff_permission('view_complaints', c.ward_number, c.category)
          OR private.has_staff_permission('manage_complaints', c.ward_number, c.category)
        )
    )
  );

CREATE POLICY "status_history_insert_authorized"
  ON public.complaint_status_history FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.complaints c
      WHERE c.id = complaint_id
        AND private.has_staff_permission('update_status', c.ward_number, c.category)
    )
  );

-- ----------------------------------------------------------------------------
-- complaint_responses
-- ----------------------------------------------------------------------------
CREATE POLICY "complaint_responses_select_own_or_staff"
  ON public.complaint_responses FOR SELECT
  TO authenticated
  USING (
    private.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.complaints c
      WHERE c.id = complaint_id
        AND (
          c.citizen_id = (select auth.uid())
          OR private.has_staff_permission('view_complaints', c.ward_number, c.category)
          OR private.has_staff_permission('respond_citizens', c.ward_number, c.category)
          OR private.has_staff_permission('manage_complaints', c.ward_number, c.category)
        )
    )
  );

CREATE POLICY "complaint_responses_insert_authorized"
  ON public.complaint_responses FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      private.is_super_admin()
      OR EXISTS (
        SELECT 1 FROM public.complaints c
        WHERE c.id = complaint_id
          AND private.has_staff_permission('respond_citizens', c.ward_number, c.category)
      )
    )
    AND (admin_id IS NULL OR admin_id = (select auth.uid()))
  );

-- ----------------------------------------------------------------------------
-- internal_notes (NEVER readable by citizens)
-- ----------------------------------------------------------------------------
CREATE POLICY "internal_notes_select_staff_only"
  ON public.internal_notes FOR SELECT
  TO authenticated
  USING (
    private.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.complaints c
      WHERE c.id = complaint_id
        AND (
          private.has_staff_permission('view_complaints', c.ward_number, c.category)
          OR private.has_staff_permission('manage_complaints', c.ward_number, c.category)
        )
    )
  );

CREATE POLICY "internal_notes_insert_staff_only"
  ON public.internal_notes FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      private.is_super_admin()
      OR EXISTS (
        SELECT 1 FROM public.complaints c
        WHERE c.id = complaint_id
          AND (
            private.has_staff_permission('view_complaints', c.ward_number, c.category)
            OR private.has_staff_permission('manage_complaints', c.ward_number, c.category)
          )
      )
    )
    AND (admin_id IS NULL OR admin_id = (select auth.uid()))
  );

CREATE POLICY "internal_notes_delete_super_admin"
  ON public.internal_notes FOR DELETE
  TO authenticated
  USING (private.is_super_admin());

-- ----------------------------------------------------------------------------
-- notifications
-- ----------------------------------------------------------------------------
CREATE POLICY "notifications_select_own"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (
    user_id = (select auth.uid())
    OR private.is_super_admin()
  );

CREATE POLICY "notifications_update_own"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (
    user_id = (select auth.uid())
    OR private.is_super_admin()
  )
  WITH CHECK (
    user_id = (select auth.uid())
    OR private.is_super_admin()
  );

CREATE POLICY "notifications_insert_super_admin"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (private.is_super_admin());

-- ----------------------------------------------------------------------------
-- staff_permissions (NEVER readable by citizens)
-- ----------------------------------------------------------------------------
CREATE POLICY "staff_permissions_select_own_staff_or_super_admin"
  ON public.staff_permissions FOR SELECT
  TO authenticated
  USING (
    private.is_super_admin()
    OR (private.is_staff() AND staff_id = (select auth.uid()))
  );

CREATE POLICY "staff_permissions_insert_super_admin"
  ON public.staff_permissions FOR INSERT
  TO authenticated
  WITH CHECK (private.is_super_admin());

CREATE POLICY "staff_permissions_update_super_admin"
  ON public.staff_permissions FOR UPDATE
  TO authenticated
  USING (private.is_super_admin())
  WITH CHECK (private.is_super_admin());

CREATE POLICY "staff_permissions_delete_super_admin"
  ON public.staff_permissions FOR DELETE
  TO authenticated
  USING (private.is_super_admin());

-- ----------------------------------------------------------------------------
-- announcements
-- ----------------------------------------------------------------------------
CREATE POLICY "announcements_select_published_or_authorized"
  ON public.announcements FOR SELECT
  TO authenticated
  USING (
    is_published = true
    OR private.is_super_admin()
    OR private.has_staff_permission('manage_announcements')
  );

CREATE POLICY "announcements_insert_authorized"
  ON public.announcements FOR INSERT
  TO authenticated
  WITH CHECK (
    private.is_super_admin()
    OR private.has_staff_permission('manage_announcements')
  );

CREATE POLICY "announcements_update_authorized"
  ON public.announcements FOR UPDATE
  TO authenticated
  USING (
    private.is_super_admin()
    OR private.has_staff_permission('manage_announcements')
  )
  WITH CHECK (
    private.is_super_admin()
    OR private.has_staff_permission('manage_announcements')
  );

CREATE POLICY "announcements_delete_authorized"
  ON public.announcements FOR DELETE
  TO authenticated
  USING (
    private.is_super_admin()
    OR private.has_staff_permission('manage_announcements')
  );

-- ----------------------------------------------------------------------------
-- audit_logs (super_admin only)
-- ----------------------------------------------------------------------------
CREATE POLICY "audit_logs_select_super_admin"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (private.is_super_admin());

CREATE POLICY "audit_logs_insert_super_admin"
  ON public.audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (private.is_super_admin());
