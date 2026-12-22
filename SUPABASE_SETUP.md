# Supabase Backend Setup — Hamro Palika (हाम्रो पालिका)

Hamro Palika uses a **dedicated Supabase project** for PostgreSQL, Authentication, strict Row-Level Security (RLS), Storage, Realtime, and Deno Edge Functions.

---

## 1. Create a Brand-New Supabase Project

1. Create a dedicated project (e.g., `hamro-palika-web`, region `ap-south-1`) in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Authenticate and link via Supabase CLI:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-new-project-ref>
   ```
3. Copy your **Project URL** and **Publishable Key** (`sb_publishable_...`) into `.env` (`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`).

---

## 2. Apply All 6 Database Migrations

The `supabase/migrations/` directory contains 6 ordered SQL migrations:

1. `0001_schema.sql` — Enables `pgcrypto`, creates 10 core tables (`profiles`, `complaints`, `complaint_images`, `complaint_status_history`, `complaint_responses`, `internal_notes`, `notifications`, `staff_permissions`, `announcements`, `audit_logs`) with UUID PKs, `ward_number` `1..35` constraints, indexes, and `updated_at` triggers.
2. `0002_rls_functions.sql` — Creates `private` schema helpers (`is_super_admin`, `is_staff`, `has_staff_permission`), enables strict `TO authenticated` RLS on all tables, adds privilege-escalation protection, `HP-YYYY-NNNN` reference number generation, and atomic RPCs (`update_complaint_status`, `assign_complaint_staff`, `publish_announcement_with_notifications`).
3. `0003_storage_realtime.sql` — Provisions `complaint-images` (private, 5 MiB), `avatars` (public read, 2 MiB), and `announcements` (public read, 5 MiB) buckets with `storage.objects` RLS policies, and enables Realtime on `public.notifications` only.
4. `0004_harden_trigger_functions.sql` — Revokes direct RPC `EXECUTE` on all `SECURITY DEFINER` trigger functions from `PUBLIC`, `anon`, and `authenticated`.
5. `0005_system_maintenance.sql` — Creates isolated `system_maintenance_logs`, `cleanup_system_maintenance_logs()` (max 5–6 rows), and idempotent `record_system_maintenance()` RPC (`service_role` only).
6. `0006_app_settings.sql` — Creates `public.app_settings` (public read, `super_admin`-only write, audit-logged) and seeds default **Hamro Palika** `site_config`.

### Push via CLI (Recommended)

```bash
npx supabase db push
```

Or run files `0001` through `0006` in exact numerical order inside **Supabase Dashboard → SQL Editor**.

---

## 3. Configure Authentication

In **Supabase Dashboard → Authentication**:

1. **Providers → Email**: Enable Email/Password auth. Disable **"Confirm email"** if you want instant citizen onboarding without OTP/email confirmation (matching `supabase/config.toml`).
2. **URL Configuration**:
   - **Site URL**: `http://localhost:5173` (or your production domain)
   - **Redirect URLs**: `http://localhost:5173/**`, `https://your-production-domain.com/**`

---

## 4. Deploy the `create-staff-user` Edge Function

```bash
npx supabase functions deploy create-staff-user
```

`supabase/config.toml` sets `verify_jwt = true`. The function verifies that the caller is an active `super_admin`, validates ward scopes (`1..35`), provisions the staff user via `service_role`, inserts `staff_permissions`, and writes an `audit_logs` record.

---

## 5. Create Initial Super Admin & Guest Citizen Accounts

1. In **Supabase Dashboard → Authentication → Users → Add User** (with **Auto Confirm User** checked):
   - Create Super Admin: `admin@hamropalika.gov.np` with a strong password.
   - Create Guest Citizen: `guest@hamropalika.org` with a strong password.
2. Promote the Super Admin and set Guest ward in **SQL Editor**:
   ```sql
   UPDATE public.profiles
   SET role = 'super_admin', is_active = true, full_name = 'Hamro Palika Super Admin'
   WHERE email = 'admin@hamropalika.gov.np';

   UPDATE public.profiles
   SET role = 'citizen', is_active = true, full_name = 'Guest Citizen', ward_number = 1
   WHERE email = 'guest@hamropalika.org';
   ```
3. Run **Database → Advisors (Security)** in the Supabase Dashboard (or `get_advisors`) and confirm zero unintended warnings.
