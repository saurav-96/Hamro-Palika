# Frontend Deployment Guide (Vercel & Netlify) — Hamro Palika

Hamro Palika is a static React + Vite Single-Page Application (SPA) connecting directly to its dedicated Supabase project.

---

## 1. Environment Variables

Configure these variables in Vercel or Netlify before building:

| Variable | Required | Notes |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Yes | Your new Hamro Palika Supabase URL (`https://<ref>.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Yes | Project publishable key (`sb_publishable_...`) |
| `VITE_APP_NAME` | Optional | `Hamro Palika` |
| `VITE_APP_VERSION` | Optional | `2.4.0` |
| `VITE_DEFAULT_LANGUAGE` | Optional | `ne` |

> **Security:** Never add `SUPABASE_SERVICE_ROLE_KEY` to Vercel or Netlify.

---

## 2. Deploy to Vercel

`vercel.json` is pre-configured with an SPA fallback rewrite to `/index.html`:

1. Push the repository to GitHub/GitLab/Bitbucket.
2. Import the repository in [Vercel](https://vercel.com/new).
3. Verify settings: Framework `Vite`, Build Command `npm run build`, Output Directory `dist`.
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` and click **Deploy**.

---

## 3. Deploy to Netlify

`netlify.toml` is pre-configured with `npm run build`, publish directory `dist`, and `/* -> /index.html` (`200`) redirects:

1. Import the repository in [Netlify](https://app.netlify.com/).
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Site configuration → Environment variables**.
3. Click **Deploy site**.

---

## 4. Update Supabase Auth Redirect URLs

In **Supabase Dashboard → Authentication → URL Configuration**, set **Site URL** to your deployed domain and add `https://your-domain.com/**` to **Redirect URLs** so password reset links work seamlessly.
