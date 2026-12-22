# Local Development Setup — Hamro Palika (हाम्रो पालिका)

This guide walks through setting up the **Hamro Palika** web application locally for development and testing.

---

## 1. Prerequisites

- **Node.js**: v18.18+ or v20+ (LTS recommended)
- **npm**: v9+ (bundled with Node.js)
- **Git**: For version control
- **Dedicated Supabase Project**: See [SUPABASE_SETUP.md](./SUPABASE_SETUP.md)

---

## 2. Install Dependencies

```bash
npm install
```

---

## 3. Configure Environment Variables

Copy `.env.example` to `.env`:

```bash
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Update `.env` with your **new Hamro Palika** Supabase project URL and publishable key (**Supabase Dashboard → Project Settings → API**):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-key-here
VITE_APP_NAME=Hamro Palika
VITE_APP_VERSION=2.4.0
VITE_DEFAULT_LANGUAGE=ne
```

---

## 4. Development & Verification Commands

```bash
# Start local dev server (http://localhost:5173)
npm run dev

# Lint (ESLint)
npm run lint

# Unit tests (Vitest)
npm run test

# Production type-check & build (dist/)
npm run build
npm run preview
```

---

## 5. End-to-End Tests (Playwright)

Install Playwright browsers once if needed:

```bash
npx playwright install
```

Run the mobile (`390×844`) and desktop (`1280×800`) E2E suite:

```bash
npm run test:e2e
```
