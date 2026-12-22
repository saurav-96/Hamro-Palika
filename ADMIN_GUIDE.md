# Admin & Staff Operations Guide — Hamro Palika (हाम्रो पालिका)

Operational guide for **Super Admins** (`super_admin`) and **Palika Staff** (`staff`) in Hamro Palika.

---

## 1. Logging In

1. Navigate to `/admin/login` (use the top-left **Citizen Login / नागरिक लगइन** button or bottom **Back to Citizen Login Portal** link to return to `/login`).
2. Sign in with an active `super_admin` or `staff` account. Citizens and deactivated accounts are blocked automatically.

---

## 2. Managing Complaints

- Filter by status, numbered ward (`Ward No. 1`..`N`), category, date range, or search by `HP-YYYY-NNNN` reference number.
- `super_admin` has access to all complaints; `staff` visibility is enforced by PostgreSQL RLS according to `staff_permissions` (optional ward/category scope).
- Update status via the atomic `update_complaint_status` RPC (records `complaint_status_history`, writes `audit_logs`, and notifies the citizen).
- Assign staff via `assign_complaint_staff`.
- Use **Official Citizen Response** (`complaint_responses`) for citizen-visible replies and **Internal Notes** (`internal_notes`) for staff-only coordination.

---

## 3. Staff Management (`super_admin` Only)

1. Open `/admin/staff` and click **+ Add Staff**.
2. Assign any combination of the 8 granular permissions (`view_complaints`, `manage_complaints`, `update_status`, `respond_citizens`, `view_citizens`, `manage_announcements`, `access_analytics`, `export_reports`) with optional ward (`1–35`) or category scope.
3. Staff creation runs through the `create-staff-user` Edge Function and logs every action to `audit_logs`.

---

## 4. Announcements, Analytics & Reports

- **Announcements (`/admin/announcements`)**: Draft, publish, unpublish, or delete notices targeting all wards or selected numbered wards, with optional banner images (`announcements` bucket).
- **Analytics (`/admin/analytics/wards`, `/admin/analytics/categories`)**: Privacy-safe aggregated metrics with no PII.
- **Reports (`/admin/reports`)**: Filter by Daily/Weekly/Monthly/Custom range, Ward, Category, and Status, then export to **PDF**, **Excel (.xlsx)**, or **CSV**.

---

## 5. Live App & Menu Settings (`/admin/settings`, `super_admin` Only)

Changes are saved to `public.app_settings`, audit-logged, and reflected live across every screen without rebuilding:

1. **Branding & Wards**: App Name, Palika/Office Name, Initiative Badge, Tagline, About Description, Office Address (EN & NE), and Total Number of Wards (`1–35`).
2. **Whole Menu Editor**: Rename Citizen & Admin menu items (EN & NE) and toggle visibility of optional items (Home, Profile, Dashboard, and Settings remain protected).
3. **Section & Page Titles**: Customize headings across Citizen and Admin screens.
4. **Categories & Statuses**: Customize all 11 categories and 5 status labels (EN & NE).
5. **All Text Labels**: Search and edit any translation key, or click **Reset to Defaults**.
