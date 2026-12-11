// Browser tests with Playwright (pre-installed Chromium):
//  - every main page at 320/375/430/768/1280/1536 px: no horizontal overflow, no console errors
//  - key interactions: mobile menu, search, filters, wishlist, comparison, admin login
// Run against a local server (see tests/integration/api.test.mjs for setup):  npm run test:responsive
// Screenshots are written to ./screenshots/
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require(require.resolve('playwright', { paths: ['/usr/lib/node_modules', '/usr/local/lib/node_modules'] })); }
const { chromium } = pw;

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8787';
const EMAIL = process.env.ADMIN_EMAIL || 'admin@example.com';
const PASSWORD = process.env.ADMIN_PASSWORD || 'local-test-password-123';
const WIDTHS = [320, 375, 430, 768, 1280, 1536];
const PAGES = ['/', '/categories', '/categories/technology', '/categories/science-space/telescopes', '/products', '/products/dev-sample-telescope',
  '/deals', '/trending', '/search?q=test', '/guides', '/blog', '/blog/dev-sample-article', '/about', '/contact', '/privacy-policy', '/affiliate-disclosure', '/compare', '/wishlist', '/nope-404'];
mkdirSync('screenshots', { recursive: true });

let passed = 0, failed = 0;
const fails = [];
const check = (cond, name) => { if (cond) passed++; else { failed++; fails.push(name); console.log(`  ✗ ${name}`); } };

const browser = await chromium.launch();
const errors = [];

console.log('Layout at each width (horizontal overflow + console errors)');
for (const w of WIDTHS) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${w}px ${page.url()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`${w}px ${page.url()}: ${e.message}`));
  for (const p of PAGES) {
    await page.goto(BASE + p, { waitUntil: 'networkidle' });
    await page.waitForTimeout(150);
    const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    check(sw <= iw, `${w}px ${p}: no horizontal overflow (scrollWidth ${sw} > ${iw})`);
    const h1 = await page.locator('h1').count();
    check(h1 >= 1, `${w}px ${p}: has an h1`);
    if ([320, 375, 430, 1280].includes(w) && ['/', '/products/dev-sample-telescope', '/categories/technology', '/compare'].includes(p)) {
      await page.screenshot({ path: `screenshots/${w}${p.replace(/[/?=]/g, '_') || '_home'}.png`, fullPage: p === '/' });
    }
  }
  await ctx.close();
}
console.log(`  ${passed} layout checks passed`);

console.log('Interactions (mobile 375px)');
{
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Open menu' }).click();
  check(await page.getByRole('dialog', { name: 'Menu' }).isVisible(), 'mobile menu opens');
  // Regression: the panel must fill the screen height, with the first links visible without scrolling.
  const menuBox = await page.locator('#mobile-menu > div').boundingBox();
  check(menuBox && menuBox.height >= 600, `mobile menu panel is full height (got ${menuBox && Math.round(menuBox.height)}px)`);
  const shown = await page.locator('#mobile-menu nav a').evaluateAll((as) => as.slice(0, 8).every((a) => { const r = a.getBoundingClientRect(); return r.height > 0 && r.bottom <= innerHeight; }));
  check(shown, 'first 8 mobile menu links are visible without scrolling');
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Categories' }).click();
  await page.waitForURL('**/categories');
  await page.waitForSelector('h1:has-text("All categories")');
  check(!(await page.getByRole('dialog', { name: 'Menu' }).isVisible().catch(() => false)), 'menu closes after navigation');

  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.fill('#hero-q', 'telescope');
  await page.press('#hero-q', 'Enter');
  await page.waitForURL('**/search?q=telescope');
  await page.waitForSelector('h1:has-text("Results for")');
  await page.waitForSelector('main article');
  check((await page.locator('article h3').first().innerText()).toLowerCase().includes('telescope'), 'hero search shows results');

  await page.goto(BASE + '/products', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Filters/ }).click();
  await page.getByRole('dialog', { name: 'Filters' }).getByLabel('OtherDevBrand').click();
  await page.waitForURL('**brand=OtherDevBrand**');
  await page.waitForTimeout(400);
  check(await page.getByRole('dialog', { name: 'Filters' }).getByLabel('OtherDevBrand').isChecked(), 'brand checkbox stays checked');
  await page.getByRole('dialog', { name: 'Filters' }).getByRole('button', { name: /Show/ }).click();
  check(page.url().includes('brand=OtherDevBrand'), 'brand filter updates URL');
  const names = await page.locator('article h3').allInnerTexts();
  check(names.length >= 1 && names.every((n) => n.includes('Earbuds')), 'brand filter applied');
  await page.selectOption('#sort', 'price_desc');
  check(page.url().includes('sort=price_desc'), 'sort updates URL');

  await page.goto(BASE + '/products', { waitUntil: 'networkidle' });
  const firstName = await page.locator('article h3').first().innerText();
  await page.locator('article').first().getByRole('button', { name: /Save .* to wishlist/ }).click();
  await page.goto(BASE + '/wishlist', { waitUntil: 'networkidle' });
  check((await page.locator('article h3').allInnerTexts()).includes(firstName), 'wishlist persists in localStorage');
  await page.reload({ waitUntil: 'networkidle' });
  check((await page.locator('article h3').count()) === 1, 'wishlist survives reload');

  await page.goto(BASE + '/products', { waitUntil: 'networkidle' });
  const cards = page.locator('article');
  const n = Math.min(5, await cards.count());
  for (let i = 0; i < n; i++) await cards.nth(i).getByRole('button', { name: /to comparison/ }).click();
  check(await page.getByText('4 of 4 selected').isVisible(), 'compare bar caps at 4');
  await page.getByRole('link', { name: 'Compare now' }).click();
  await page.waitForSelector('[role="table"]');
  check((await page.locator('[role="columnheader"] a').count()) === 4, 'comparison shows 4 products');
  await page.screenshot({ path: 'screenshots/375_compare_filled.png' });
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check(sw <= iw, 'comparison table scrolls inside its box on mobile');
  await page.getByRole('button', { name: /^Remove / }).first().click();
  await page.waitForFunction(() => document.querySelectorAll('[role="columnheader"] a').length === 3, null, { timeout: 5000 }).catch(() => {});
  check((await page.locator('[role="columnheader"] a').count()) === 3, 'remove from comparison');

  await page.goto(BASE + '/products/dev-sample-telescope', { waitUntil: 'networkidle' });
  const href = await page.getByRole('link', { name: /Check latest price/ }).getAttribute('href');
  const rel = await page.getByRole('link', { name: /Check latest price/ }).getAttribute('rel');
  check(href === '/go/dev-sample-telescope' && rel.includes('sponsored'), 'affiliate button uses /go/ with rel=sponsored');
  check(await page.getByText(/Affiliate link: we may earn a commission/).isVisible(), 'affiliate disclosure near button');
  check((await page.getByText(/ratings on/).count()) === 0, 'no rating shown without verified source');
  await ctx.close();
}

console.log('Admin (desktop 1280px and mobile 375px)');
for (const w of [1280, 375]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`admin ${w}px: ${e.message}`));
  await page.goto(BASE + '/admin/products', { waitUntil: 'networkidle' });
  check(page.url().endsWith('/admin/login'), `${w}px: admin redirects to login`);
  await page.fill('#email', EMAIL);
  await page.fill('#password', 'definitely-wrong');
  await page.click('button[type=submit]');
  check(await page.getByRole('alert').waitFor({ timeout: 8000 }).then(() => true, () => false), `${w}px: wrong password shows error`);
  await page.fill('#password', PASSWORD);
  await page.click('button[type=submit]');
  check(await page.waitForURL('**/admin/products', { timeout: 10000 }).then(() => true, () => false), `${w}px: login redirects back`);
  for (const p of ['/admin/dashboard', '/admin/products', '/admin/products/new', '/admin/categories', '/admin/articles', '/admin/affiliate-networks', '/admin/click-analytics', '/admin/settings', '/admin/contact-submissions']) {
    await page.goto(BASE + p, { waitUntil: 'networkidle' });
    await page.waitForTimeout(150);
    const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    check(sw <= iw, `${w}px ${p}: no horizontal overflow (${sw} > ${iw})`);
    check((await page.locator('h1').count()) >= 1, `${w}px ${p}: renders`);
    if (['/admin/dashboard', '/admin/products/new'].includes(p)) await page.screenshot({ path: `screenshots/admin_${w}${p.replace(/\//g, '_')}.png`, fullPage: w === 1280 });
  }
  if (w === 1280) {
    // Add a draft product through the real form, then delete it.
    await page.goto(BASE + '/admin/products/new', { waitUntil: 'networkidle' });
    await page.fill('#f-name', '[TEST] Browser form product');
    await page.selectOption('#f-category_id', { label: 'Science & Space' });
    await page.selectOption('#f-subcategory_id', { label: 'Microscopes' });
    await page.fill('#f-price', '2499');
    check((await page.inputValue('#f-price_verified_at')).length === 10, 'price verified date auto-filled');
    await page.getByRole('button', { name: 'Save draft' }).click();
    await page.waitForURL(/\/admin\/products\/\d+$/);
    check(await page.getByText('Draft saved').isVisible(), 'product saved via form');
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'Delete product' }).click();
    await page.waitForURL('**/admin/products');
    check(true, 'product deleted via form');
  }
  await ctx.close();
}

await browser.close();
const relevant = errors.filter((e) => !/404 \(Not Found\)|status of 404|status of 401/.test(e));
check(relevant.length === 0, `no console/page errors (${relevant.slice(0, 5).join(' | ')})`);
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log(fails.map((f) => ' - ' + f).join('\n')); process.exit(1); }
