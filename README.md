# Hamro Palika (हाम्रो पालिका)

Production-ready, responsive **Civic Engagement & Grievance Redressal Web Portal** for Nepali local governments (Palikas). Citizens submit complaints with photos and optional GPS/OpenStreetMap coordinates, track resolution timelines in real time, and receive official civic notices. Municipal staff and super administrators manage complaints, respond to citizens, publish announcements, configure live app branding/menus/ward counts, and export reports through a strict role-based admin portal.

---

## Features

### Citizen Portal (12 Screens)
- **Splash (`/`) & 3-Slide Onboarding (`/onboarding`)**: Bilingual Material Design 3 introduction.
- **Authentication (`/login`, `/reset-password`, `/register`)**: Email/password sign-in (no OTP), Forgot & Reset Password flow, citizen self-registration with numbered-only wards (`Ward No. 1`..`N` / `वडा नं. १`..`N`), and direct link to `/admin/login`. No public admin/staff registration.
- **Citizen Home Dashboard (`/home`)**: Personalized greeting, live complaint counts (Total, Pending, Reviewing, In Progress, Resolved), Quick Access, Recent Activity, and Civic Notices.
- **Submit Complaint (`/submit`) & Success (`/submit-success`)**: 11 civic categories, detailed description, numbered-only ward selector, optional Leaflet/OpenStreetMap pin & browser GPS picker, up to 5 photos (JPEG/PNG/WebP, 5 MB max) uploaded to the private `complaint-images` bucket, and auto-generated `HP-YYYY-NNNN` reference ID.
- **Strict Citizen Privacy (`/complaints`, `/complaints/:id`)**: Citizens view ONLY their own complaints, signed-URL photos, status timeline (`complaint_status_history`), and official responses (`complaint_responses`).
- **Real-Time Notifications (`/alerts`)**: Live Supabase Realtime updates (`All` / `Unread` / `Civic Notices`, Mark all read).
- **Profile (`/profile`) & Settings & About (`/settings`)**: Profile editing, avatar upload (`avatars` bucket), password change, Nepali (`ne`) / English (`en`) toggle persisted in `localStorage` & `profiles.preferred_language`, persistent notification toggles, Privacy Policy & Terms modals, and **SAURAV BHUSAL** developer credit.

### Admin & Staff Portal (11 Screens)
- **Admin Login (`/admin/login`)**: Verifies active `super_admin` or `staff` role; includes both top-left **Citizen Login / नागरिक लगइन** back button and bottom **Back to Citizen Login Portal** link to `/login`.
- **Admin Dashboard (`/admin/dashboard`)**: Real KPIs, date period switcher, category bar chart, status donut chart, numbered ward density grid, recent complaints & citizen registrations.
- **Complaint Management (`/admin/complaints`, `/admin/complaints/:id`)**: Search & filter by ref ID, ward, category, status, date; 2-column review with signed-URL photos, atomic status update RPC, staff assignment RPC, citizen response, and staff-only `internal_notes`.
- **Citizen Management (`/admin/citizens`)**: Search/filter citizens, view history modal, activate or restrict accounts.
- **Ward & Category Analytics (`/admin/analytics/wards`, `/admin/analytics/categories`)**: Privacy-safe aggregated metrics (No PII).
- **Reports & Export (`/admin/reports`)**: Daily/Weekly/Monthly/Custom range + Ward/Category/Status filters with real **PDF**, **Excel (.xlsx)**, and **CSV** exports.
- **Staff Management (`/admin/staff`, `super_admin` only)**: Provisions staff securely via the `create-staff-user` Edge Function with 8 granular permissions, ward/category scoping, and `audit_logs`.
- **Announcements (`/admin/announcements`)**: Create/publish/unpublish/delete civic notices with optional banner image and targeted numbered wards.
- **Super Admin App & Menu Settings (`/admin/settings`, `super_admin` only)**: Live database-backed (`public.app_settings`) customization across 5 tabs: Branding & Wards (`1–35`), Whole Menu Editor, Section & Page Titles, Categories & Statuses, and All Text Labels + Reset to Defaults.

---

## Tech Stack (Web Application)

- **Frontend**: React 18, TypeScript (strict mode), Vite 6, Tailwind CSS, React Router v6, Material Symbols Outlined
- **Maps**: Leaflet + OpenStreetMap + Browser Geolocation API
- **Exports**: `jspdf`, `jspdf-autotable`, `xlsx`, UTF-8 BOM CSV
- **Backend**: Dedicated Supabase project (PostgreSQL with strict RLS, Auth, Storage, Realtime on `notifications`, Deno Edge Function)
- **Testing**: Vitest, React Testing Library, Playwright (Mobile & Desktop viewports)

---

## Environment Variables

Copy `.env.example` to `.env` and link to your dedicated **Hamro Palika** Supabase project:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
VITE_APP_NAME=Hamro Palika
VITE_APP_VERSION=2.4.0
VITE_DEFAULT_LANGUAGE=ne
```

> **Security:** Never place `SUPABASE_SERVICE_ROLE_KEY` in `.env` or any `VITE_*` variable.

---

## Quick Start

```bash
npm install
cp .env.example .env
npm run dev
```

| Script | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server on `http://localhost:5173` |
| `npm run build` | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run preview` | Preview production bundle locally |
| `npm run lint` | Run ESLint (`0` errors) |
| `npm run test` | Run Vitest unit tests |
| `npm run test:e2e` | Run Playwright E2E tests across mobile & desktop |

---

## Documentation Index

- [SETUP.md](./SETUP.md) — Local development, linting, Vitest, and Playwright E2E setup
- [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) — New Supabase project setup, all 6 migrations, Auth, Storage, Edge Function, and account bootstrap
- [DEPLOYMENT.md](./DEPLOYMENT.md) — Deploying the static web app to Vercel or Netlify
- [ADMIN_GUIDE.md](./ADMIN_GUIDE.md) — Super Admin and municipal staff operations guide
- [MAINTENANCE.md](./MAINTENANCE.md) — Supabase Free Plan scheduled maintenance workflow & security isolation
