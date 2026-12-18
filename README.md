# Jelvinth Lakshmanan — Independent Digital Studio

A responsive, static website built with HTML, CSS and vanilla JavaScript, hardened for Vercel hosting and tracked in `jelvinth-digital-studio`.

## Project structure
```text
jelvinth-digital-studio/
├── assets/
│   ├── images/      # brand monograms, lockups and project screenshots
│   ├── models/      # 3D model assets
│   └── favicon.svg  # site favicon
├── css/
│   └── styles.css   # responsive styling and visual system (system fonts only)
├── js/
│   └── main.js      # navigation, reveal effects, orbital studio preview, currency switcher and inquiry links
├── index.html       # page content and metadata
├── vercel.json      # Vercel routing and HTTP security/caching headers
├── README.md        # documentation
└── .gitignore       # ignores OS files, secrets, local Vercel state and logs
```

## Security layers included
- **Strict Content Security Policy (CSP):** `default-src 'none'`, `script-src 'self' 'sha256-...'` (hash-pinned pre-paint script, no `'unsafe-inline'` or `'unsafe-eval'`), `style-src 'self'`, `img-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `upgrade-insecure-requests`.
- **Transport & Framing Hardening:** `Strict-Transport-Security` (`max-age=63072000; includeSubDomains; preload`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`.
- **Cross-Origin & Privacy Policies:** `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `X-DNS-Prefetch-Control: off`, `X-Permitted-Cross-Domain-Policies: none`.
- **Link & DOM Hygiene:** External links use `https://` and `rel="noopener noreferrer"`; `js/main.js` uses `"use strict"`, allowlist checks for package/finish inputs, and zero `innerHTML`/`eval`/`document.write`.

## Deploy to GitHub & Vercel
1. Create a GitHub repository named `jelvinth-digital-studio`.
2. Push this local `main` branch to GitHub:
   ```bash
   git remote add origin https://github.com/<your-username>/jelvinth-digital-studio.git
   git push -u origin main
   ```
3. In Vercel, choose **Add New → Project** and import `jelvinth-digital-studio`.
4. Framework Preset: **Other**.
5. Build Command: leave empty.
6. Output Directory: `.` (root).
7. Deploy.

No build step, package manager or backend is required.

## Contact
Phone / WhatsApp: +91-7012456529  
Email: jelvinthlakshmanan@gmail.com
