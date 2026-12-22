-- 0001_schema.sql
-- Hamro Palika: Core database schema, constraints, indexes, and updated_at triggers

-- Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- 1. Helper Trigger Function: updated_at
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 2. Tables
-- ============================================================================

-- 1. profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  profile_image TEXT,
  ward_number INT,
  address TEXT,
  gender TEXT,
  role TEXT NOT NULL DEFAULT 'citizen',
  is_active BOOLEAN NOT NULL DEFAULT true,
  preferred_language TEXT NOT NULL DEFAULT 'ne',
  notify_status BOOLEAN NOT NULL DEFAULT true,
  notify_responses BOOLEAN NOT NULL DEFAULT true,
  notify_announcements BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT chk_profiles_ward_number
    CHECK (ward_number IS NULL OR ward_number BETWEEN 1 AND 35),
  CONSTRAINT chk_profiles_role
    CHECK (role IN ('citizen', 'staff', 'super_admin')),
  CONSTRAINT chk_profiles_preferred_language
    CHECK (preferred_language IN ('ne', 'en'))
);

-- 2. complaints
CREATE TABLE public.complaints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_number TEXT UNIQUE NOT NULL,
  citizen_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  ward_number INT NOT NULL,
  address TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  status TEXT NOT NULL DEFAULT 'pending',
  assigned_staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT chk_complaints_category
    CHECK (category IN (
      'roads', 'water', 'electricity', 'education', 'healthcare',
      'waste', 'environment', 'public_safety', 'gov_services', 'employment', 'other'
    )),
  CONSTRAINT chk_complaints_ward_number
    CHECK (ward_number BETWEEN 1 AND 35),
  CONSTRAINT chk_complaints_status
    CHECK (status IN ('pending', 'reviewing', 'in_progress', 'resolved', 'rejected'))
);

-- 3. complaint_images
CREATE TABLE public.complaint_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. complaint_status_history
CREATE TABLE public.complaint_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT chk_status_history_previous
    CHECK (previous_status IS NULL OR previous_status IN ('pending', 'reviewing', 'in_progress', 'resolved', 'rejected')),
  CONSTRAINT chk_status_history_new
    CHECK (new_status IN ('pending', 'reviewing', 'in_progress', 'resolved', 'rejected'))
);

-- 5. complaint_responses
CREATE TABLE public.complaint_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. internal_notes
CREATE TABLE public.internal_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. notifications
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  notification_type TEXT NOT NULL,
  related_complaint_id UUID REFERENCES public.complaints(id) ON DELETE CASCADE,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. staff_permissions
CREATE TABLE public.staff_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  permission TEXT NOT NULL,
  ward_number INT NULL,
  category TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT chk_staff_permissions_permission
    CHECK (permission IN (
      'view_complaints', 'manage_complaints', 'update_status', 'respond_citizens',
      'view_citizens', 'manage_announcements', 'access_analytics', 'export_reports'
    )),
  CONSTRAINT chk_staff_permissions_ward_number
    CHECK (ward_number IS NULL OR ward_number BETWEEN 1 AND 35),
  CONSTRAINT chk_staff_permissions_category
    CHECK (category IS NULL OR category IN (
      'roads', 'water', 'electricity', 'education', 'healthcare',
      'waste', 'environment', 'public_safety', 'gov_services', 'employment', 'other'
    ))
);

-- 9. announcements
CREATE TABLE public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  image_path TEXT,
  target_wards INT[] NOT NULL DEFAULT '{}',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_published BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. audit_logs
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- 3. Indexes
-- ============================================================================

-- profiles
CREATE INDEX idx_profiles_role ON public.profiles(role);
CREATE INDEX idx_profiles_ward_number ON public.profiles(ward_number);
CREATE INDEX idx_profiles_is_active ON public.profiles(is_active);
CREATE INDEX idx_profiles_created_at ON public.profiles(created_at DESC);

-- complaints
CREATE INDEX idx_complaints_citizen_id ON public.complaints(citizen_id);
CREATE INDEX idx_complaints_ward_number ON public.complaints(ward_number);
CREATE INDEX idx_complaints_category ON public.complaints(category);
CREATE INDEX idx_complaints_status ON public.complaints(status);
CREATE INDEX idx_complaints_assigned_staff_id ON public.complaints(assigned_staff_id);
CREATE INDEX idx_complaints_created_at ON public.complaints(created_at DESC);

-- complaint_images
CREATE INDEX idx_complaint_images_complaint_id ON public.complaint_images(complaint_id);

-- complaint_status_history
CREATE INDEX idx_complaint_status_history_complaint_id ON public.complaint_status_history(complaint_id);
CREATE INDEX idx_complaint_status_history_updated_by ON public.complaint_status_history(updated_by);
CREATE INDEX idx_complaint_status_history_created_at ON public.complaint_status_history(created_at);

-- complaint_responses
CREATE INDEX idx_complaint_responses_complaint_id ON public.complaint_responses(complaint_id);
CREATE INDEX idx_complaint_responses_admin_id ON public.complaint_responses(admin_id);
CREATE INDEX idx_complaint_responses_created_at ON public.complaint_responses(created_at);

-- internal_notes
CREATE INDEX idx_internal_notes_complaint_id ON public.internal_notes(complaint_id);
CREATE INDEX idx_internal_notes_admin_id ON public.internal_notes(admin_id);
CREATE INDEX idx_internal_notes_created_at ON public.internal_notes(created_at);

-- notifications
CREATE INDEX idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX idx_notifications_related_complaint_id ON public.notifications(related_complaint_id);
CREATE INDEX idx_notifications_is_read ON public.notifications(is_read);
CREATE INDEX idx_notifications_user_unread ON public.notifications(user_id, is_read);
CREATE INDEX idx_notifications_created_at ON public.notifications(created_at DESC);

-- staff_permissions
CREATE INDEX idx_staff_permissions_staff_id ON public.staff_permissions(staff_id);
CREATE INDEX idx_staff_permissions_staff_perm ON public.staff_permissions(staff_id, permission);

-- announcements
CREATE INDEX idx_announcements_created_by ON public.announcements(created_by);
CREATE INDEX idx_announcements_is_published ON public.announcements(is_published);
CREATE INDEX idx_announcements_published_at ON public.announcements(published_at DESC);
CREATE INDEX idx_announcements_created_at ON public.announcements(created_at DESC);

-- audit_logs
CREATE INDEX idx_audit_logs_actor_id ON public.audit_logs(actor_id);
CREATE INDEX idx_audit_logs_entity_type ON public.audit_logs(entity_type);
CREATE INDEX idx_audit_logs_entity_id ON public.audit_logs(entity_id);
CREATE INDEX idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- ============================================================================
-- 4. updated_at Triggers
-- ============================================================================
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_complaints_updated_at
  BEFORE UPDATE ON public.complaints
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_announcements_updated_at
  BEFORE UPDATE ON public.announcements
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
