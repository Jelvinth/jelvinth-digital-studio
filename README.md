# Jelvinth Digital Studio

A responsive, zero-dependency static website built with HTML, CSS and vanilla JavaScript, paired with Vercel Serverless Functions and Supabase Postgres for first-party cookieless analytics and Supabase Auth.

## Project structure
```text
jelvinth-digital-studio/
├── admin/
│   └── analytics/
│       └── index.html          # Protected analytics dashboard (/admin/analytics)
├── analytics/
│   └── schema.sql              # Supabase Postgres table, RLS and aggregation RPC
├── api/
│   └── analytics/
│       ├── _shared.js          # Shared auth, UA parser, hashing and header helpers
│       ├── auth.js             # Supabase Auth sign-in/check/sign-out (HttpOnly cookie)
│       ├── stats.js            # Protected stats aggregation API
│       └── track.js            # Cookieless first-party pageview ingestion
├── assets/
│   ├── images/                 # Brand monograms, lockups and project screenshots
│   ├── models/                 # Future 3D model assets (.gitkeep)
│   ├── favicon.png             # Site favicon (64x64)
│   └── icon-192.png            # PWA / Apple touch icon (192x192)
├── cookie-policy/
│   └── index.html              # /cookie-policy
├── css/
│   ├── analytics.css           # Dashboard styles
│   ├── legal.css               # Shared legal pages styles
│   └── styles.css              # Main site styling & global theme tokens
├── js/
│   ├── analytics-dashboard.js  # Dashboard logic, KPIs, SVG chart and breakdowns
│   ├── main.js                 # Navigation, UI lab, themes, currency switcher & mini game
│   └── tracker.js              # Lightweight cookieless pageview tracker
├── privacy-policy/
│   └── index.html              # /privacy-policy (DPDP Act 2023 + UK/EU GDPR)
├── refund-policy/
│   └── index.html              # /refund-policy
├── terms/
│   └── index.html              # /terms
├── index.html                  # Main studio landing page
├── vercel.json                 # Routing (cleanUrls), CSP, HSTS and cache headers
├── .env.example                # Required environment variable template
├── .gitignore                  # Ignores secrets, .env.local, OS files and logs
└── README.md                   # Documentation
```

## Security layers included
- **Strict Content Security Policy (CSP):** `default-src 'none'`, hash-pinned inline pre-paint script (`script-src 'self' 'sha256-...'`, no `'unsafe-inline'` or `'unsafe-eval'`), `style-src 'self'`, `img-src 'self'`, `connect-src 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `upgrade-insecure-requests`.
- **Transport & Framing Hardening:** `Strict-Transport-Security` (`max-age=63072000; includeSubDomains; preload`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`.
- **Cross-Origin & Privacy Policies:** `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `X-DNS-Prefetch-Control: off`, `X-Permitted-Cross-Domain-Policies: none`.
- **Protected Routes:** `/admin/analytics` and `/api/analytics/stats` require live Supabase Auth verification plus admin authorization (`app_metadata.role === "admin"` or `ANALYTICS_ADMIN_EMAIL`) via an `HttpOnly; Secure; SameSite=Strict` cookie (`jds_sb_access`).
- **Database Security:** `analytics_pageviews` has RLS enabled with no public policies, and `get_analytics_summary` revokes `EXECUTE` from `public`, `anon`, and `authenticated` (`service_role` only).
- **No Indexing on Private Routes:** `X-Robots-Tag: noindex, nofollow` and `Cache-Control: no-store` on `/admin/(.*)` and `/api/analytics/(.*)`.

## Environment variables (Vercel & optional `.env.local`)
- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` *(server-only secret)*
- `ANALYTICS_ADMIN_EMAIL`
- `ANALYTICS_HASH_SALT` *(random 32+ char string)*
- `ANALYTICS_ALLOW_LOCALHOST` (`false` in production)

## Deploy to Vercel
1. Push `main` to GitHub (`jelvinth-digital-studio`).
2. Import into Vercel with **Framework Preset: Other**, empty Build Command, and Output Directory `.`.
3. Add the environment variables above in **Vercel → Settings → Environment Variables** and redeploy.
4. Run [analytics/schema.sql](analytics/schema.sql) once in your Supabase **SQL Editor**.

## Contact
Phone / WhatsApp: +91-7012456529  
Email: jelvinthlakshmanan99@gmail.com
