# SCIENTIFIC WORLD

**Explore. Discover. Upgrade.** — an affiliate product discovery site for India (INR, English, Hindi-ready),
built to run on Cloudflare's **free** plan with no paid services.

- Public site: React 19 + TypeScript + Vite + Tailwind CSS v4 + Lucide icons + React Router
- API, affiliate redirects, SEO tags, sitemap: one Cloudflare Worker (`worker/`)
- Database: Cloudflare D1 (SQLite)
- Hosting: Workers Static Assets on a free `*.workers.dev` subdomain

Other guides:

- [ZERO_BUDGET_DEPLOYMENT.md](ZERO_BUDGET_DEPLOYMENT.md) — deploy step by step, free-tier limits, backups
- [ADMIN_GUIDE.md](ADMIN_GUIDE.md) — first admin, adding products and affiliate links, articles, settings

---

## Folder structure

```
scientific-world/
├── index.html              SPA shell (the Worker injects page titles/meta/JSON-LD into it)
├── public/                 favicon, logo, default OG image, _headers
├── src/                    React app
│   ├── pages/              public pages (Home, Listing, Category, Product, Compare, Articles, legal …)
│   ├── components/         Header, Footer, ProductCard, ProductBrowser (filters), UI pieces
│   ├── admin/              admin dashboard (code-split, loaded only at /admin)
│   └── lib/                API client, data hooks, wishlist/compare/recent store, icons
├── shared/                 code used by both browser and Worker (types, price formatting, safe markdown)
├── worker/                 Cloudflare Worker
│   ├── index.ts            router
│   ├── routes/public.ts    public JSON API + contact form
│   ├── routes/go.ts        /go/:slug affiliate redirect with click logging
│   ├── routes/seo.ts       per-page meta tags, JSON-LD, sitemap.xml, robots.txt
│   ├── routes/admin.ts     admin API (auth, CRUD, CSV, analytics, settings)
│   └── lib/                auth/sessions, password hashing, validation, CSV, security headers
├── migrations/             D1 schema (0001) + categories, networks, settings, draft guides (0002)
├── seeds/dev-sample.sql    LOCAL-ONLY sample products (example.com links) — never load in production
├── scripts/                create-admin, db-backup, seed generator
├── tests/                  unit (vitest), API integration, responsive/E2E (Playwright)
└── wrangler.jsonc          Worker + D1 + static assets config
```

## Pages and URLs

All URLs are clean and work on refresh (the Worker serves the SPA shell with correct meta tags and a real
404 status for unknown pages).

| Page | URL |
|---|---|
| Home | `/` |
| All categories | `/categories` |
| Category / subcategory | `/categories/:slug`, `/categories/:slug/:sub` |
| All products | `/products` |
| Product details | `/products/:slug` |
| Compare (up to 4) | `/compare` |
| Deals, Trending, Latest, Editor's Choice | `/deals`, `/trending`, `/latest`, `/editors-choice` |
| Buying guides, Reviews, Blog | `/guides`, `/reviews`, `/blog` (+ `/guides/:slug` etc.) |
| Search | `/search?q=` |
| Wishlist | `/wishlist` (stored in the visitor's browser) |
| About, Contact | `/about`, `/contact` |
| Privacy, Terms, Affiliate disclosure, Disclaimer | `/privacy-policy`, `/terms`, `/affiliate-disclosure`, `/disclaimer` |
| Affiliate redirect | `/go/:product-slug` |
| Admin | `/admin/login`, `/admin`, `/admin/products`, `/admin/products/new`, `/admin/categories`, `/admin/articles`, `/admin/affiliate-networks`, `/admin/click-analytics`, `/admin/settings`, `/admin/contact-submissions` |

## Run locally

Requirements: Node.js 20+ and npm. No Cloudflare account is needed for local development
(Wrangler simulates D1 on your disk).

```bash
cd scientific-world
npm install
cp .dev.vars.example .dev.vars          # then put any long random string in IP_HASH_SALT
npm run db:migrate:local                # creates tables, categories, networks, settings, draft guides
npm run db:seed:local                   # OPTIONAL: [DEV SAMPLE] products with example.com links
npm run admin:create -- --email you@example.com --name "Your Name" --local
npm run build
npm run dev:api                         # site + API on http://127.0.0.1:8787
```

For front-end work with hot reload, run `npm run dev:api` in one terminal and `npm run dev` in another,
then open http://localhost:5173 (Vite proxies `/api`, `/go`, `/sitemap.xml`, `/robots.txt` to the Worker).

## Tests

| Command | What it checks |
|---|---|
| `npm run typecheck` | TypeScript for app, worker and shared code |
| `npm run lint` | ESLint |
| `npm test` | Unit tests: price formatting, discounts, slugs, safe markdown, CSV, URL/domain validation |
| `npm run test:api` | 39 API integration tests against a running local Worker (`npm run dev:api` first). Covers login/rate limiting, cookies, CSRF, validation, affiliate domain checks, redirects, click logging, SQL-injection attempts, CSV import/export, CRUD, settings, contact form, earnings, password change |
| `npm run test:responsive` | Playwright: every public page at 320/375/430/768/1280/1536 px (no horizontal overflow, no console errors), search/filter/wishlist/compare/contact interactions, admin pages on desktop and mobile |

`test:api` and `test:responsive` need the local admin `admin@example.com` with password
`local-test-password-123` (local database only), and the dev seed:

```bash
ADMIN_PASSWORD='local-test-password-123' npm run admin:create -- --email admin@example.com --name "Local Admin" --local
```

These tests deliberately make failed logins. If you rerun them within 15 minutes, the login rate limit may
block you; reset it locally with
`npx wrangler d1 execute scientific_world --local --command "delete from rate_limit_events"`.

## Data rules (honesty)

- No prices, ratings, reviews, stock or discounts are invented. Products start empty; the owner fills them in.
- Unknown price → the site shows **"Check latest price"**. Unknown rating → hidden.
- A discount % is shown only when both the price and original price are entered **and** a "price verified"
  date is set. Product JSON-LD includes an `Offer` only in that case.
- Clicks are counted as clicks — never presented as sales or commission. Earnings appear only if the owner
  types them in from their network dashboards.
- Nothing is scraped from Amazon, Flipkart or any marketplace.

## Security summary

- Passwords: PBKDF2-SHA256 with a random salt (25,000 iterations by default — see below). No default admin,
  no hardcoded credentials, no public setup page: the first admin is created from your terminal with
  `npm run admin:create`.
- Sessions: random token in an `HttpOnly; Secure; SameSite=Strict` cookie; only its SHA-256 is stored in D1;
  7-day expiry; all sessions are cleared on password change/reset.
- CSRF token required on every admin write, plus Origin / `Sec-Fetch-Site` same-origin checks.
- Rate limiting (D1-backed, IPs stored only as salted hashes): login 5 failures per IP and 10 per email per
  15 minutes; contact form 5 per hour per IP, plus honeypot and minimum fill time.
- All SQL is parameterized. Search `LIKE` input is escaped.
- Affiliate URLs must be `https://` and match the network's allowed domains; `/go/` revalidates before
  redirecting (no open redirect). Clicks store no IP or user agent.
- Markdown is escaped before formatting; only http(s) and site-relative links are allowed.
- Security headers: strict CSP (no inline scripts, no third-party scripts), `X-Frame-Options: DENY`,
  `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS. Admin pages are `noindex`.
- CSV export neutralises spreadsheet formulas.
- Secrets: only `IP_HASH_SALT`, set with `wrangler secret put` (never committed). `.dev.vars` is git-ignored.

### Why 25,000 PBKDF2 iterations?

The Workers **free** plan allows 10 ms of CPU time per request. Measured locally, PBKDF2-SHA256 takes about
5 ms at 25,000 iterations and about 21 ms at 100,000 (the maximum Workers supports), which could make admin
login fail with error 1102 on the free plan. 25,000 iterations, a 12-character minimum password and login
rate limiting is a reasonable trade-off for a single-admin site. The iteration count is stored inside each
hash, so if you later move to the paid plan you can recreate your admin with
`npm run admin:create -- --email … --remote --iterations 100000` without changing code.

## Adding these later (optional)

- **Custom domain**: buy a domain when you have budget, add it to Cloudflare, then add a Custom Domain to the
  Worker (Workers & Pages → scientific-world → Settings → Domains & Routes). Update **Site URL** in
  Admin → Settings so canonical URLs and the sitemap use it.
- **Affiliate product APIs** (e.g. Amazon Product Advertising API) usually require an approved account with
  qualifying sales. Until then, enter prices manually with a "verified on" date. An API integration would go
  in a new Worker route plus a scheduled (cron) trigger that updates `price_paise` and `price_verified_at`.
- **Images on R2**: R2 needs a payment method on file even for the free tier, so this project uses image URLs
  instead (your own hosted images, or images the affiliate program allows you to use).
- **Newsletter**: paste a free newsletter signup page URL into Admin → Settings → Newsletter URL.
- **Hindi**: all UI text lives in the React components; the `lang` attribute and fonts already support
  Devanagari. A translation layer can be added without database changes.
