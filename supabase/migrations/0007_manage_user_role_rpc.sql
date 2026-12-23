-- 0007_manage_user_role_rpc.sql
-- Hamro Palika: Atomic Super Admin RPC to promote/demote any user account role

CREATE OR REPLACE FUNCTION public.set_user_role(
  p_user_id UUID,
  p_new_role TEXT,
  p_permissions TEXT[] DEFAULT NULL,
  p_ward_number INT DEFAULT NULL
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor UUID;
  v_target public.profiles;
  v_updated public.profiles;
  v_active_super_admins INT;
  v_perm TEXT;
  v_allowed_perms CONSTANT TEXT[] := ARRAY[
    'view_complaints',
    'manage_complaints',
    'update_status',
    'respond_citizens',
    'view_citizens',
    'manage_announcements',
    'access_analytics',
    'export_reports'
  ];
BEGIN
  v_actor := (SELECT auth.uid());
  IF v_actor IS NULL OR NOT private.is_super_admin() THEN
    RAISE EXCEPTION 'Only an active super_admin can change user roles'
      USING ERRCODE = '42501';
  END IF;

  IF p_new_role NOT IN ('citizen', 'staff', 'super_admin') THEN
    RAISE EXCEPTION 'Invalid role: %. Must be citizen, staff, or super_admin.', p_new_role
      USING ERRCODE = '22023';
  END IF;

  IF p_ward_number IS NOT NULL AND (p_ward_number < 1 OR p_ward_number > 35) THEN
    RAISE EXCEPTION 'Ward number must be between 1 and 35'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_target
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_user_id = v_actor AND p_new_role <> 'super_admin' THEN
    RAISE EXCEPTION 'You cannot remove your own super_admin role'
      USING ERRCODE = '42501';
  END IF;

  IF v_target.role = 'super_admin' AND p_new_role <> 'super_admin' THEN
    SELECT COUNT(*) INTO v_active_super_admins
    FROM public.profiles
    WHERE role = 'super_admin' AND is_active = true AND id <> p_user_id;

    IF v_active_super_admins < 1 THEN
      RAISE EXCEPTION 'At least one active super_admin must remain in the system'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  UPDATE public.profiles
  SET
    role = p_new_role,
    is_active = CASE WHEN p_new_role IN ('staff', 'super_admin') THEN true ELSE is_active END,
    ward_number = COALESCE(p_ward_number, ward_number),
    updated_at = now()
  WHERE id = p_user_id
  RETURNING * INTO v_updated;

  -- Clean up or seed staff permissions based on target role
  IF p_new_role = 'citizen' THEN
    DELETE FROM public.staff_permissions WHERE staff_id = p_user_id;
  ELSIF p_new_role = 'staff' THEN
    IF p_permissions IS NOT NULL THEN
      DELETE FROM public.staff_permissions WHERE staff_id = p_user_id;
      FOREACH v_perm IN ARRAY p_permissions LOOP
        IF v_perm = ANY(v_allowed_perms) THEN
          INSERT INTO public.staff_permissions (staff_id, permission, ward_number, category)
          VALUES (p_user_id, v_perm, p_ward_number, NULL)
          ON CONFLICT DO NOTHING;
        END IF;
      END LOOP;
    ELSIF NOT EXISTS (SELECT 1 FROM public.staff_permissions WHERE staff_id = p_user_id) THEN
      INSERT INTO public.staff_permissions (staff_id, permission, ward_number, category)
      VALUES
        (p_user_id, 'view_complaints', p_ward_number, NULL),
        (p_user_id, 'manage_complaints', p_ward_number, NULL),
        (p_user_id, 'update_status', p_ward_number, NULL),
        (p_user_id, 'respond_citizens', p_ward_number, NULL),
        (p_user_id, 'view_citizens', p_ward_number, NULL),
        (p_user_id, 'access_analytics', p_ward_number, NULL)
      ON CONFLICT DO NOTHING;
    END IF;
  ELSIF p_new_role = 'super_admin' THEN
    DELETE FROM public.staff_permissions WHERE staff_id = p_user_id;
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
    'change_user_role',
    'profile',
    p_user_id,
    jsonb_build_object(
      'email', v_target.email,
      'full_name', v_target.full_name,
      'previous_role', v_target.role,
      'new_role', p_new_role,
      'ward_number', p_ward_number
    )
  );

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.set_user_role(UUID, TEXT, TEXT[], INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_user_role(UUID, TEXT, TEXT[], INT) TO authenticated;
