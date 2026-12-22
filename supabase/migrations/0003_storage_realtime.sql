-- 0003_storage_realtime.sql
-- Hamro Palika: Storage buckets, storage.objects RLS policies, and Realtime publication

-- ============================================================================
-- 1. Storage Buckets
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'complaint-images',
    'complaint-images',
    false,
    5242880, -- 5 MiB
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'avatars',
    'avatars',
    true,
    2097152, -- 2 MiB
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'announcements',
    'announcements',
    true,
    5242880, -- 5 MiB
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ============================================================================
-- 2. Storage RLS Policies (storage.objects)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Bucket: complaint-images (private; path: <user_id>/<complaint_id>/<filename>)
-- Upsert requires SELECT + INSERT + UPDATE
-- ----------------------------------------------------------------------------
CREATE POLICY "complaint_images_bucket_select"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'complaint-images'
    AND (
      (storage.foldername(name))[1] = (select auth.uid())::text
      OR private.is_super_admin()
      OR EXISTS (
        SELECT 1
        FROM public.complaint_images ci
        JOIN public.complaints c ON c.id = ci.complaint_id
        WHERE ci.storage_path = name
          AND (
            private.has_staff_permission('view_complaints', c.ward_number, c.category)
            OR private.has_staff_permission('manage_complaints', c.ward_number, c.category)
          )
      )
    )
  );

CREATE POLICY "complaint_images_bucket_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'complaint-images'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

CREATE POLICY "complaint_images_bucket_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'complaint-images'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'complaint-images'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

CREATE POLICY "complaint_images_bucket_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'complaint-images'
    AND (
      (storage.foldername(name))[1] = (select auth.uid())::text
      OR private.is_super_admin()
    )
  );

-- ----------------------------------------------------------------------------
-- Bucket: avatars (public read; owner write under <user_id>/...)
-- ----------------------------------------------------------------------------
CREATE POLICY "avatars_bucket_select_public"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'avatars');

CREATE POLICY "avatars_bucket_insert_owner"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

CREATE POLICY "avatars_bucket_update_owner"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = (select auth.uid())::text
  );

CREATE POLICY "avatars_bucket_delete_owner"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = (select auth.uid())::text
      OR private.is_super_admin()
    )
  );

-- ----------------------------------------------------------------------------
-- Bucket: announcements (public read; authorized admin/staff write)
-- ----------------------------------------------------------------------------
CREATE POLICY "announcements_bucket_select_public"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'announcements');

CREATE POLICY "announcements_bucket_insert_admin"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'announcements'
    AND (
      private.is_super_admin()
      OR private.has_staff_permission('manage_announcements')
    )
  );

CREATE POLICY "announcements_bucket_update_admin"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'announcements'
    AND (
      private.is_super_admin()
      OR private.has_staff_permission('manage_announcements')
    )
  )
  WITH CHECK (
    bucket_id = 'announcements'
    AND (
      private.is_super_admin()
      OR private.has_staff_permission('manage_announcements')
    )
  );

CREATE POLICY "announcements_bucket_delete_admin"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'announcements'
    AND (
      private.is_super_admin()
      OR private.has_staff_permission('manage_announcements')
    )
  );

-- ============================================================================
-- 3. Realtime Publication
-- ============================================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
