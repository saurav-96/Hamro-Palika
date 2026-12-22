# Hamro Palika — Supabase Free Plan Maintenance & Inactivity Monitoring

This guide documents the lightweight external maintenance workflow for your dedicated **Hamro Palika** Supabase Free Plan project.

> **Note:** Supabase does not guarantee that scheduled external writes prevent Free Plan inactivity pausing. Policies can change at any time. Monitor your Supabase email notices and never generate excessive artificial traffic.

---

## 1. Architecture Overview

| Component | File | Purpose |
| :--- | :--- | :--- |
| Dedicated table & SQL functions | [0005_system_maintenance.sql](supabase/migrations/0005_system_maintenance.sql) | Creates `public.system_maintenance_logs`, RLS policies, `cleanup_system_maintenance_logs()` (max 5–6 rows), and idempotent `record_system_maintenance()` RPC. |
| Scheduled workflow | [.github/workflows/supabase-maintenance.yml](.github/workflows/supabase-maintenance.yml) | Runs every 4 days (`17 3 */4 * *`) and executes one idempotent RPC call via `curl`. |

### Design & Security Guarantees
- **Isolation:** Only `public.system_maintenance_logs` is written to or pruned; citizen and complaint tables are never touched.
- **Bounded Size:** Each run inserts at most one row and prunes older rows so **at most 5–6 rows** remain.
- **Idempotency:** Each run passes `p_run_key = "gh-<github.run_id>"` (`UNIQUE`).
- **Strict Access Control:** RLS is enabled; `anon`, citizens, and staff have zero access. `record_system_maintenance` and `cleanup_system_maintenance_logs` are granted to `service_role` only.

---

## 2. Required GitHub Actions Secrets

Add these two encrypted secrets in **GitHub Repository → Settings → Secrets and variables → Actions**:

| Secret Name | Value |
| :--- | :--- |
| `SUPABASE_URL` | Your **new Hamro Palika** project URL (`https://<new-ref>.supabase.co`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Your **new Hamro Palika** project `service_role` / secret key |

---

## 3. Setup & Verification

1. Apply `supabase/migrations/0005_system_maintenance.sql` to your new Hamro Palika Supabase project.
2. Push `.github/workflows/supabase-maintenance.yml` to your default branch and configure the two GitHub secrets.
3. Trigger a manual test in **GitHub → Actions → Supabase Scheduled Maintenance → Run workflow** and confirm `HTTP Status: 200`.
4. Verify in SQL Editor that `public.system_maintenance_logs` has `<= 5` rows and that citizen accounts receive `0` rows / permission denied on write or RPC calls.
