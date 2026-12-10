# Zero-budget deployment (Cloudflare free plan)

Everything below uses **free** Cloudflare features. You do **not** need to buy a domain, add a credit card,
or upgrade any plan. If Cloudflare ever asks for payment details during these steps, stop — you have
clicked into a paid product (for example R2, which this project does not use).

Your site will live at a free address like `https://scientific-world.<your-subdomain>.workers.dev`.
The exact URL is shown by `wrangler deploy` — use that one, don't guess it.

## What you need

- A free Cloudflare account (email sign-up).
- Node.js 20+ on your computer.
- This project folder.

## Step 1 — Log in to Cloudflare from your computer

```bash
cd scientific-world
npm install
npx wrangler login          # opens a browser to approve access
npx wrangler whoami         # confirms which account you're using
```

The first time, Cloudflare asks you to choose a free `workers.dev` subdomain (in the dashboard:
Workers & Pages → your subdomain). Pick any available name.

## Step 2 — Create the D1 database (free)

```bash
npx wrangler d1 create scientific_world
```

It prints a `database_id`. Open `wrangler.jsonc` and replace
`"database_id": "00000000-0000-0000-0000-000000000000"` with that ID. (The ID is not a secret; it is
safe to commit.)

## Step 3 — Create tables and starting data

```bash
npm run db:migrate:remote
```

This creates all tables plus the full category tree (10 categories, 162 subcategories), the 7 affiliate
network entries (disabled tracking — you add your own IDs), default settings, and 7 **draft** buying-guide
templates (not published).

Do **not** run `db:seed:local` against production — dev sample data is for your computer only.

## Step 4 — Set the one secret

```bash
npx wrangler secret put IP_HASH_SALT
```

Paste any long random string (e.g. from a password manager). It is used to hash IP addresses for rate
limiting so raw IPs are never stored.

## Step 5 — Deploy

```bash
npm run deploy
```

Wrangler builds the site and prints your live URL. Open it and check the home page loads.

## Step 6 — Create your admin account (from your terminal, not the website)

```bash
npm run admin:create -- --email you@yourmail.com --name "Your Name" --remote
```

You'll be asked for a password (hidden, at least 12 characters). Nothing is stored in code or Git.
There is no public "setup" page, so nobody else can create an admin. Running the same command again
with the same email resets that admin's password and signs out all sessions.

Then sign in at `https://<your-workers-dev-url>/admin/login`.

## Step 7 — Settings to fill in right away

Admin → Settings:

1. **Site URL** → your workers.dev URL (used for canonical tags, sitemap, Open Graph).
2. Contact email, social links, footer text.
3. Google Search Console verification code (optional, free).

Then submit `https://<your-url>/sitemap.xml` in Google Search Console (free).

## Updating the site later

```bash
git pull                      # or edit files
npm run deploy                # rebuilds and redeploys
npm run db:migrate:remote     # only if a new file was added to migrations/
```

## Backup and restore

Back up regularly (free):

```bash
npm run db:export:remote      # saves backups/scientific_world-remote-<date>.sql
```

Also use **Admin → Products → Export CSV** for a spreadsheet copy of products.

D1 also keeps **Time Travel** point-in-time history (7 days on the free plan):
`npx wrangler d1 time-travel info scientific_world` and `npx wrangler d1 time-travel restore …`.

To restore a full export into a fresh, empty database:

```bash
npx wrangler d1 execute scientific_world --remote --file backups/<file>.sql
```

(Restore into an empty database — the export contains `CREATE TABLE` statements.)

The `backups/` folder is git-ignored because it can contain contact-form messages and admin password hashes.
Store backups privately.

## Free-tier limits (checked 10 December 2026)

| Service | Free limit | What it means here |
|---|---|---|
| Workers requests | 100,000 / day | Every page view, API call and `/go/` click is ~1–3 requests. Static files (JS/CSS/images under `/assets`) are free and unlimited. |
| Workers CPU | 10 ms per request | Pages and APIs use far less. Password hashing was tuned to ~5 ms for this. |
| D1 rows read | 5 million / day | Product lists and searches read rows; plenty for a starting site. |
| D1 rows written | 100,000 / day | Clicks, contact messages, admin edits. |
| D1 storage | 500 MB per database, 5 GB total | Text data only (images are URLs), so this lasts a long time. |
| D1 queries | 50 per Worker invocation | Why CSV import is sent in chunks of 10 rows (the admin page does this automatically). |
| R2 | Not used | R2 requires adding a payment method, so images are URLs instead. |

From **1 September 2026**, Cloudflare enforces the D1 free limits: when a daily limit is reached, D1 queries
fail until the daily reset (00:00 UTC) instead of being billed. The site would show error messages for
the rest of that day; it would not charge you. Watch usage in the dashboard (Workers & Pages → D1 → Metrics).

Sources:

- D1 limits — https://developers.cloudflare.com/d1/platform/limits/
- D1 pricing / free allowance — https://developers.cloudflare.com/d1/platform/pricing/
- D1 free-tier enforcement — https://developers.cloudflare.com/changelog/2026-09-01-d1-free-tier-limit-enforcement/
- Workers limits — https://developers.cloudflare.com/workers/platform/limits/
- Workers pricing — https://developers.cloudflare.com/workers/platform/pricing/
- R2 pricing — https://developers.cloudflare.com/r2/pricing/

Limits change — re-check these pages occasionally.

## Optional: deploy from GitHub automatically (free)

Cloudflare's Workers Builds can deploy on every push: Workers & Pages → scientific-world → Settings →
Builds → Connect your GitHub repository. Set the root directory to `scientific-world`, build command
`npm run build`, deploy command `npx wrangler deploy`. Migrations still need `npm run db:migrate:remote`
from your computer.

## Optional: custom domain (costs money — only when you have budget)

Buy a domain, add it to Cloudflare (free DNS plan), then Worker → Settings → Domains & Routes → Add
Custom Domain. Update **Site URL** in Admin → Settings. Nothing else in the code changes.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Error 1102` (CPU limit) on login | You created the admin with a high `--iterations`. Rerun `admin:create` without it. |
| "Too many attempts" on login | Wait 15 minutes (rate limit). |
| Pages show "Could not load" | Check `database_id` in `wrangler.jsonc` and that `db:migrate:remote` ran. |
| Sitemap/canonical use the wrong domain | Set Site URL in Admin → Settings. |
| `wrangler` says not authenticated | `npx wrangler login` again. |
