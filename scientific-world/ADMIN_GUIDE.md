# Admin guide

## 1. Your first admin account

There is no default admin and no sign-up page. You create the admin from your own terminal:

```bash
npm run admin:create -- --email you@yourmail.com --name "Your Name" --remote
```

- The password is typed into a hidden prompt (minimum 12 characters) and stored only as a salted hash.
- Forgot the password? Run the same command again with the same email — it resets it and signs out all
  sessions.
- Use `--local` instead of `--remote` for the database on your computer.

Sign in at `/admin/login`. Change your password later in **Settings → Change password**.

**Recovery codes (forgot password).** In **Settings → Recovery codes**, enter your current password and
press **Make recovery codes**. You get 10 one-time codes, shown once: save them in your password manager or
on paper. If you forget your password, open `/admin/login`, tap **Forgot password?**, and enter your email,
one unused code and a new password. That signs out every session. Making new codes cancels the old ones.
Anyone with a code and your email can change the password, so keep them private.

## 2. Join affiliate programs first

Apply yourself — approval is never automatic, and some programs reject new sites or close accounts
without sales in the first months:

- **Amazon Associates India** — affiliate-program.amazon.in
- **Flipkart Affiliate** (availability changes — check if it's open)
- **EarnKaro**, **Cuelinks**, **vCommission** — link-conversion networks covering many Indian stores
- Brand programs directly

Read each program's rules. For example, Amazon requires a clear disclosure (already on every page and
in the footer) and generally does not allow you to show prices without an update date — this site
shows a "price verified on" date and otherwise says "Check latest price".

## 3. Set up affiliate networks

**Admin → Affiliate networks.** The 7 networks are pre-created:

| Network | Allowed link domains |
|---|---|
| Amazon India | amazon.in, www.amazon.in, amzn.to, amzn.in |
| Flipkart | flipkart.com, www.flipkart.com, dl.flipkart.com, fkrt.it, fkrt.co |
| EarnKaro | earnkaro.com, ekaro.in, fktr.in, ajiio.in |
| Cuelinks | linksredirect.com, clnk.in, cuelinks.com |
| vCommission, Direct brand, Other | (empty — add the domains your links actually use) |

- Enter your **tracking ID** for your own reference (it's private, never shown publicly).
- A product's affiliate URL **must** be `https://` and its domain must be in the allowed list for its
  network. This stops typos and malicious redirects. If your network gives you a link on a new domain,
  add the domain here first.
- **Disable** a network to stop sending visitors to it instantly: its products' buttons then lead to the
  product page instead of the store.

## 4. Add your first product

**Admin → Products → New product**

1. **Name** (slug is generated automatically; you can edit it).
2. **Category** and **subcategory** (extra categories optional).
3. **Network** and **Affiliate URL** — paste the link generated inside your affiliate dashboard
   (e.g. Amazon SiteStripe, EarnKaro "Make link"). Don't paste plain product URLs without your tag.
4. **Price (₹)** — only if you just checked it. The "price verified" date fills in automatically when you
   enter a price; update it whenever you re-check. Leave price empty to show "Check latest price".
5. **Original price** — only if the store shows it; the discount % is calculated and shown only with a
   verified price.
6. **Rating** — only from a real source (e.g. "Amazon customer rating"), with count and source. Leave
   empty otherwise; it's hidden.
7. **Images** — image URLs you're allowed to use (most programs allow their own image links or ask you
   to use their tools). Add alt text.
8. Short description, full description (Markdown), features, pros, cons, specs (key/value).
9. Flags: Featured, Trending, Best deal, Editor's choice — these feed the home page sections and the
   Deals / Trending / Editor's Choice pages.
10. **Status**: Draft (hidden) or Published.

Visitors click **"Check price on …"**, which goes through `/go/your-product-slug`. The click is counted
(no personal data) and the visitor is sent to your affiliate link.

## 5. CSV import / export

**Products → Export CSV** downloads all products in the import format — the easiest way to get a template.

Columns: `slug, name, status, brand, merchant, network, category, subcategory, extra_categories, price_inr,
original_price_inr, price_verified_at, affiliate_url, image_url, image_alt, images, short_description,
description, features, pros, cons, specs, rating, rating_count, rating_source, availability, featured,
trending, best_deal, editors_choice, seo_title, seo_description`

- `network`, `category`, `subcategory` use **slugs** (e.g. `amazon-in`, `technology`, `smartphones`).
- Lists (`features`, `pros`, `cons`, `images`, `extra_categories`) are separated by ` | `.
- `specs` like `Battery: 5000 mAh | Weight: 190 g`.
- `status`: `draft` or `published`. Flags: `1`/`0` or `yes`/`no`. `availability`: `unknown`, `in_stock`,
  `out_of_stock`, `preorder`.
- A row with an existing `slug` updates that product; otherwise it is created.
- **Import** checks every row with the same rules as the form and reports invalid rows by line number.
  The page sends 10 rows at a time (a free-plan D1 limit), so large files take a few seconds.

## 6. Categories

**Admin → Categories**: rename, change icon/description, hide/show, reorder with the arrows,
add/rename/hide/reorder subcategories. Hidden categories disappear from the site and sitemap.
Deleting a category does **not** delete its products — they become uncategorised (find them with the
Category column in Products, or Export CSV and look for an empty `category`, and reassign them). Prefer **hiding** a category over deleting it.

## 7. Articles: guides, reviews, blog

**Admin → Articles**. Seven buying-guide **templates** are included as drafts. They contain a
"DRAFT TEMPLATE" notice and can't be published until you rewrite them with your own research and remove
that notice. Write in Markdown (headings, lists, links, bold); use the preview. Attach products to show
them inside the article. Type decides where it appears: Guide → `/guides`, Review → `/reviews`,
Blog → `/blog`.

Write honestly: only review products you have used or researched, and say which.

## 8. Home page

**Settings → Home sections**: turn sections on/off, rename them, reorder. Sections fill automatically from
published products (Featured, Trending, category sections, Under ₹500/₹1,000/₹5,000 — price-based
sections only include products with a price). Empty sections show a friendly message instead of fake items.
Hero title/subtitle, tagline, footer text, disclosure text and About text are also in Settings.

## 9. Click analytics and earnings

**Admin → Click analytics**: clicks per day, top products, categories, networks and referring pages
(7/30/90 days). A click is **not** a sale.

**Earnings**: copy the numbers from your affiliate dashboards (network, period, amount, note). The site
never estimates or invents earnings.

## 10. Contact messages

**Admin → Contact submissions**: messages saved from the contact form. Mark as read, archive, or delete.
The site does **not** send email — reply from your own email client.

## 11. Good habits

- Re-check prices regularly and update the verified date (or clear the price).
- Back up weekly: `npm run db:export:remote` and Export CSV.
- Keep the disclosure visible; don't promise "lowest price" or guaranteed savings.
- Log out on shared computers. Sessions expire after 7 days.
