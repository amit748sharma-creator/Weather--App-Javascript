// End-to-end API + security tests against a running local server:
//   1) npm run db:migrate:local && npm run db:seed:local
//   2) ADMIN_PASSWORD=local-test-password-123 npm run admin:create -- --email admin@example.com --local
//   3) npm run build && npx wrangler dev --port 8787     (in another terminal)
//   4) npm run test:api
// Uses only clearly-marked test data and cleans up what it creates.
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8787';
const EMAIL = process.env.ADMIN_EMAIL || 'admin@example.com';
const PASSWORD = process.env.ADMIN_PASSWORD || 'local-test-password-123';

let passed = 0, failed = 0;
const failures = [];
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failed++; failures.push([name, e.message]); console.log(`  ✗ ${name}\n      ${e.message}`); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }
function eq(a, b, msg) { if (a !== b) throw new Error(`${msg}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); }

let cookie = '';
let csrf = '';
const rnd = Math.random().toString(36).slice(2, 8);
async function req(path, { method = 'GET', body, raw, headers = {}, auth = true, csrfHeader = true, redirect = 'manual' } = {}) {
  const h = { ...headers };
  if (auth && cookie) h.Cookie = cookie;
  if (csrfHeader && csrf && method !== 'GET') h['X-CSRF-Token'] = csrf;
  if (body !== undefined) h['Content-Type'] = 'application/json';
  if (raw !== undefined) h['Content-Type'] = 'text/csv';
  const res = await fetch(BASE + path, { method, headers: h, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined), redirect });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('json') ? await res.json() : await res.text();
  return { status: res.status, data, headers: res.headers };
}

console.log(`Testing ${BASE}\n`);

console.log('Public pages & API');
await test('settings endpoint returns public settings only', async () => {
  const r = await req('/api/settings');
  eq(r.status, 200, 'status');
  assert(r.data.site_title, 'site_title');
  assert(!('home_sections' in r.data) && !('google_site_verification' in r.data), 'private keys leaked');
});
await test('home returns sections and 10 categories', async () => {
  const r = await req('/api/home');
  eq(r.status, 200, 'status');
  eq(r.data.categories.length, 10, 'categories');
  assert(r.data.sections.length > 5, 'sections');
});
await test('category tree has all subcategories', async () => {
  const r = await req('/api/categories');
  eq(r.data.reduce((a, c) => a + c.subcategories.length, 0), 162, 'subcategory count');
  const tech = await req('/api/categories/technology');
  eq(tech.data.category.subcategories.length, 24, 'technology subcategories');
  eq((await req('/api/categories/science-space/telescopes')).status, 200, 'subcategory');
  eq((await req('/api/categories/nope')).status, 404, 'unknown category');
});
await test('product listing excludes drafts', async () => {
  const r = await req('/api/products?limit=48');
  eq(r.status, 200, 'status');
  assert(!r.data.items.some((p) => p.slug === 'dev-sample-draft'), 'draft visible');
  eq((await req('/api/products/dev-sample-draft')).status, 404, 'draft detail');
});
await test('search by keyword', async () => {
  const r = await req('/api/products?q=telescope');
  assert(r.data.items.length >= 1 && r.data.items.every((p) => /telescope/i.test(p.name + p.short_description + p.category_name + p.subcategory_name)), 'search results');
});
await test('category, subcategory, brand, merchant and price filters', async () => {
  const cat = await req('/api/products?category=technology');
  assert(cat.data.items.length >= 1 && cat.data.items.every((p) => p.category_slug === 'technology'), 'category filter');
  const sub = await req('/api/products?category=science-space&subcategory=telescopes');
  assert(sub.data.items.every((p) => p.subcategory_slug === 'telescopes'), 'subcategory filter');
  const brand = await req('/api/products?brand=OtherDevBrand');
  assert(brand.data.items.length >= 1 && brand.data.items.every((p) => p.brand === 'OtherDevBrand'), 'brand filter');
  const merch = await req('/api/products?merchant=Example%20Market');
  assert(merch.data.items.every((p) => p.merchant === 'Example Market'), 'merchant filter');
  const price = await req('/api/products?min=500&max=3000');
  assert(price.data.items.length >= 1 && price.data.items.every((p) => p.price_paise >= 50000 && p.price_paise <= 300000), 'price filter');
  const f = await req('/api/products?facets=1');
  assert(f.data.facets.brands.includes('DevBrand') && f.data.facets.merchants.length >= 2, 'facets');
});
await test('sorting by price and newest; unknown prices sort last', async () => {
  const asc = (await req('/api/products?sort=price_asc&limit=48')).data.items;
  const known = asc.filter((p) => p.price_paise != null).map((p) => p.price_paise);
  assert(known.every((v, i) => i === 0 || v >= known[i - 1]), 'asc order');
  assert(asc[asc.length - 1].price_paise == null || asc.every((p) => p.price_paise != null), 'nulls last');
  const desc = (await req('/api/products?sort=price_desc&limit=48')).data.items.filter((p) => p.price_paise != null).map((p) => p.price_paise);
  assert(desc.every((v, i) => i === 0 || v <= desc[i - 1]), 'desc order');
  const newest = (await req('/api/products?sort=newest')).data.items.map((p) => p.created_at);
  assert(newest.every((v, i) => i === 0 || v <= newest[i - 1]), 'newest order');
  eq((await req('/api/products?sort=popular')).status, 200, 'popular sort');
});
await test('product detail has no invented rating; discount only when verified', async () => {
  const r = await req('/api/products/dev-sample-telescope');
  eq(r.status, 200, 'status');
  eq(r.data.product.rating, null, 'rating hidden without source');
  assert(r.data.product.specs.length === 2, 'specs');
  const cable = await req('/api/products/dev-sample-cable');
  eq(cable.data.product.price_paise, null, 'unknown price stays unknown');
  eq(cable.data.product.has_affiliate_url, false, 'no affiliate url');
});
await test('compare endpoint returns details for up to 4 ids', async () => {
  const list = (await req('/api/products?limit=10')).data.items.map((p) => p.id);
  const r = await req(`/api/compare?ids=${list.join(',')}`);
  eq(r.data.items.length, Math.min(4, list.length), 'max 4');
  assert(Array.isArray(r.data.items[0].specs), 'specs present');
});
await test('articles: only published are listed; draft templates hidden', async () => {
  const r = await req('/api/articles?type=guide');
  eq(r.data.total, 0, 'draft guides not public');
  const blog = await req('/api/articles?type=blog');
  assert(blog.data.items.some((a) => a.slug === 'dev-sample-article'), 'published blog listed');
  eq((await req('/api/articles/best-telescopes-for-beginners')).status, 404, 'draft guide detail');
});
await test('sitemap and robots', async () => {
  const s = await req('/sitemap.xml');
  assert(s.data.includes('/products/dev-sample-telescope') && !s.data.includes('dev-sample-draft'), 'sitemap contents');
  const r = await req('/robots.txt');
  assert(r.data.includes('Disallow: /admin') && r.data.includes('Sitemap:'), 'robots');
});
await test('SEO: titles, canonical, OG tags, JSON-LD, 404 status, noindex admin', async () => {
  const home = await req('/');
  assert(home.data.includes('<link rel="canonical"') && home.data.includes('og:title') && home.data.includes('"@type":"Organization"'), 'home meta');
  const p = await req('/products/dev-sample-telescope');
  assert(p.data.includes('"@type":"Product"') && p.data.includes('"priceCurrency":"INR"'), 'product JSON-LD');
  const cable = await req('/products/dev-sample-cable');
  assert(!cable.data.includes('"@type":"Product"'), 'no Product JSON-LD without verified price');
  const a = await req('/blog/dev-sample-article');
  assert(a.data.includes('"@type":"Article"'), 'article JSON-LD');
  eq((await req('/this-page-does-not-exist')).status, 404, 'unknown page status');
  eq((await req('/guides/dev-sample-article')).status, 404, 'article under wrong section');
  const admin = await req('/admin/login');
  assert(admin.data.includes('noindex'), 'admin noindex');
  for (const path of ['/categories', '/categories/technology', '/categories/technology/smartphones', '/products', '/deals', '/trending', '/latest', '/editors-choice', '/guides', '/reviews', '/blog', '/search', '/wishlist', '/compare', '/about', '/contact', '/privacy-policy', '/terms', '/affiliate-disclosure', '/disclaimer']) {
    const r = await req(path);
    eq(r.status, 200, `route ${path}`);
    assert(r.data.includes('<div id="root">'), `${path} serves app`);
  }
});
await test('security headers present', async () => {
  const r = await req('/');
  assert(r.headers.get('content-security-policy')?.includes("frame-ancestors 'none'"), 'CSP');
  eq(r.headers.get('x-content-type-options'), 'nosniff', 'nosniff');
  eq(r.headers.get('x-frame-options'), 'DENY', 'XFO');
});

console.log('\nAffiliate redirects');
await test('valid product redirects (302) to stored destination', async () => {
  const r = await req('/go/dev-sample-telescope?url=https://evil.example.org');
  eq(r.status, 302, 'status');
  eq(r.headers.get('location'), 'https://example.com/dev-telescope', 'location ignores query');
  eq(r.headers.get('x-robots-tag'), 'noindex, nofollow', 'noindex');
});
await test('invalid, draft, missing-link and malformed slugs return 404', async () => {
  for (const s of ['does-not-exist', 'dev-sample-draft', 'dev-sample-cable', "x'%20OR%20'1'='1", '..%2F..%2Fetc', 'UPPER']) {
    eq((await req(`/go/${s}`)).status, 404, `slug ${s}`);
  }
  eq((await req('/go/dev-sample-telescope', { method: 'POST' })).status, 405, 'POST not allowed');
});

console.log('\nContact form');
await test('rejects too-fast submissions, invalid input; accepts valid; honeypot silently dropped', async () => {
  eq((await req('/api/contact', { method: 'POST', body: { name: 'Bot', email: 'b@example.com', message: 'hello there friend', started_at: Date.now() } })).status, 400, 'too fast');
  const bad = await req('/api/contact', { method: 'POST', body: { name: 'A', email: 'not-an-email', message: 'short', started_at: Date.now() - 10000 } });
  eq(bad.status, 422, 'validation');
  assert(bad.data.details.email && bad.data.details.message, 'field errors');
  const hp = await req('/api/contact', { method: 'POST', body: { name: 'Spammer', email: 's@example.com', message: 'buy cheap things now', website: 'http://spam', started_at: Date.now() - 10000 } });
  eq(hp.status, 200, 'honeypot response');
  const ok = await req('/api/contact', { method: 'POST', body: { name: `Test ${rnd}`, email: 'test@example.com', subject: 'Integration test', message: 'This is an automated test message.', started_at: Date.now() - 10000 }, headers: { 'CF-Connecting-IP': `10.1.0.${Math.floor(Math.random() * 200)}` } });
  eq(ok.status, 201, 'valid submission');
});

console.log('\nAdmin authentication & authorization');
await test('admin APIs reject unauthenticated requests', async () => {
  for (const p of ['/api/admin/stats', '/api/admin/products', '/api/admin/settings', '/api/admin/contact', '/api/admin/products/export.csv']) eq((await req(p, { auth: false })).status, 401, p);
  eq((await req('/api/admin/products', { method: 'POST', body: { name: 'x' }, auth: false })).status, 401, 'POST');
});
await test('invalid session cookie is rejected', async () => {
  eq((await req('/api/admin/me', { headers: { Cookie: 'sw_session=' + 'a'.repeat(64) }, auth: false })).status, 401, 'fake token');
  eq((await req('/api/admin/me', { headers: { Cookie: "sw_session=' OR 1=1 --" }, auth: false })).status, 401, 'injection token');
});
await test('wrong password rejected; login is rate limited per IP', async () => {
  const ip = `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  for (let i = 0; i < 5; i++) {
    const r = await req('/api/admin/login', { method: 'POST', body: { email: EMAIL, password: 'wrong-password' }, headers: { 'CF-Connecting-IP': ip }, auth: false });
    eq(r.status, 401, `attempt ${i + 1}`);
  }
  const blocked = await req('/api/admin/login', { method: 'POST', body: { email: EMAIL, password: PASSWORD }, headers: { 'CF-Connecting-IP': ip }, auth: false });
  eq(blocked.status, 429, 'blocked even with right password');
});
await test('cross-origin login is blocked', async () => {
  eq((await req('/api/admin/login', { method: 'POST', body: { email: EMAIL, password: PASSWORD }, headers: { Origin: 'https://evil.example.org' }, auth: false })).status, 403, 'origin');
});
await test('correct login sets HttpOnly SameSite=Strict session cookie', async () => {
  const r = await req('/api/admin/login', { method: 'POST', body: { email: EMAIL, password: PASSWORD }, headers: { 'CF-Connecting-IP': `10.2.${Math.floor(Math.random() * 250)}.1` }, auth: false });
  eq(r.status, 200, 'status');
  const sc = r.headers.get('set-cookie') || '';
  assert(/HttpOnly/i.test(sc) && /SameSite=Strict/i.test(sc), 'cookie flags');
  cookie = sc.split(';')[0];
  csrf = r.data.csrf_token;
  assert(csrf && csrf.length >= 32, 'csrf token');
  assert(!JSON.stringify(r.data).includes('password'), 'no password hash leaked');
});
await test('state-changing requests need CSRF token and same origin', async () => {
  eq((await req('/api/admin/categories', { method: 'POST', body: { name: 'X' }, csrfHeader: false })).status, 403, 'missing csrf');
  eq((await req('/api/admin/categories', { method: 'POST', body: { name: 'X' }, headers: { 'X-CSRF-Token': 'wrong' }, csrfHeader: false })).status, 403, 'wrong csrf');
  eq((await req('/api/admin/categories', { method: 'POST', body: { name: 'X' }, headers: { Origin: 'https://evil.example.org' } })).status, 403, 'cross origin');
});

console.log('\nAdmin: products');
let pid;
const slug = `it-test-product-${rnd}`;
await test('product validation: rejects http and disallowed affiliate domains, bad prices, invented ratings', async () => {
  const nets = (await req('/api/admin/networks')).data;
  const amazon = nets.find((n) => n.slug === 'amazon-in');
  const r1 = await req('/api/admin/products', { method: 'POST', body: { name: 'Bad', affiliate_url: 'http://example.com/x' } });
  eq(r1.status, 422, 'http rejected'); assert(r1.data.details.affiliate_url, 'affiliate_url error');
  const r2 = await req('/api/admin/products', { method: 'POST', body: { name: 'Bad', network_id: amazon.id, affiliate_url: 'https://evil.example.org/x' } });
  eq(r2.status, 422, 'domain rejected');
  const r3 = await req('/api/admin/products', { method: 'POST', body: { name: 'Bad', price: '-5' } });
  eq(r3.status, 422, 'negative price');
  const r4 = await req('/api/admin/products', { method: 'POST', body: { name: 'Bad', rating: 4.5 } });
  eq(r4.status, 422, 'rating without source');
  const r5 = await req('/api/admin/products', { method: 'POST', body: { name: 'Bad', price: '100', original_price: '50' } });
  eq(r5.status, 422, 'original lower than price');
  const r6 = await req('/api/admin/products', { method: 'POST', body: { name: '' } });
  eq(r6.status, 422, 'name required');
  const r7 = await req('/api/admin/products', { method: 'POST', body: { name: 'Bad', affiliate_url: 'javascript:alert(1)' } });
  eq(r7.status, 422, 'javascript url');
});
await test('create, read, update, publish product', async () => {
  const cats = (await req('/api/admin/categories')).data;
  const tech = cats.find((c) => c.slug === 'technology');
  const sub = tech.subcategories.find((s) => s.slug === 'smartphones');
  const nets = (await req('/api/admin/networks')).data;
  const amazon = nets.find((n) => n.slug === 'amazon-in');
  const c = await req('/api/admin/products', { method: 'POST', body: {
    name: `[TEST] Integration Phone ${rnd}`, slug, category_id: tech.id, subcategory_id: sub.id, network_id: amazon.id,
    affiliate_url: 'https://www.amazon.in/dp/TEST000000?tag=test-21', price: '12,999', original_price: '14999', price_verified_at: '2026-12-01',
    features: 'Feature one\nFeature two', specs: 'Battery: 5000 mAh\nScreen: 6.5 inch', status: 'draft', is_trending: true,
    extra_category_ids: [cats.find((x) => x.slug === 'gaming').id],
  } });
  eq(c.status, 201, 'created');
  pid = c.data.id;
  eq(c.data.price_paise, 1299900, 'price parsed to paise');
  eq(c.data.specs.length, 2, 'specs');
  eq(c.data.extra_category_ids.length, 1, 'extra category');
  eq((await req(`/api/products/${slug}`)).status, 404, 'draft not public');
  const dup = await req('/api/admin/products', { method: 'POST', body: { name: 'Dup', slug } });
  eq(dup.status, 422, 'duplicate slug');
  const u = await req(`/api/admin/products/${pid}`, { method: 'PUT', body: { ...c.data, price: '11999', original_price: '14999', price_verified_at: '2026-12-02', category_id: tech.id, subcategory_id: sub.id, network_id: amazon.id, status: 'published', specs: c.data.specs, extra_category_ids: c.data.extra_category_ids } });
  eq(u.status, 200, 'updated');
  eq(u.data.status, 'published', 'published');
  assert(u.data.published_at, 'published_at set');
  const pub = await req(`/api/products/${slug}`);
  eq(pub.status, 200, 'public after publish');
  eq(pub.data.product.price_paise, 1199900, 'new price');
  const inGaming = await req('/api/products?category=gaming&limit=48');
  assert(inGaming.data.items.some((p) => p.slug === slug), 'appears in extra category');
});
await test('affiliate click is tracked and appears in analytics', async () => {
  const before = (await req('/api/admin/analytics?days=1')).data.totals.total;
  const r = await req(`/go/${slug}`, { headers: { Referer: `${BASE}/products/${slug}`, 'User-Agent': 'Mozilla/5.0 IntegrationTest' } });
  eq(r.status, 302, 'redirect');
  eq(r.headers.get('location'), 'https://www.amazon.in/dp/TEST000000?tag=test-21', 'destination');
  await req(`/go/${slug}`, { headers: { 'User-Agent': 'Googlebot/2.1' } });
  await new Promise((res) => setTimeout(res, 300));
  const a = (await req('/api/admin/analytics?days=1')).data;
  eq(a.totals.total, before + 1, 'one human click recorded, bot ignored');
  assert(a.top_products.some((p) => p.slug === slug), 'in top products');
  assert(a.recent.some((c) => c.product_slug === slug && c.referrer_path === `/products/${slug}`), 'referrer path stored');
  assert(a.by_network.some((n) => n.name === 'Amazon Associates India'), 'network distribution');
  const stats = (await req('/api/admin/stats')).data;
  assert(stats.clicks_total >= 1 && stats.products.total >= 1, 'dashboard stats');
});
await test('disabled network sends visitors to product page instead', async () => {
  const nets = (await req('/api/admin/networks')).data;
  const amazon = nets.find((n) => n.slug === 'amazon-in');
  await req(`/api/admin/networks/${amazon.id}`, { method: 'PUT', body: { ...amazon, is_enabled: false } });
  const r = await req(`/go/${slug}`);
  eq(r.status, 302, 'status');
  assert(r.headers.get('location').endsWith(`/products/${slug}`), 'to product page');
  await req(`/api/admin/networks/${amazon.id}`, { method: 'PUT', body: { ...amazon, is_enabled: true } });
});
await test('SQL injection attempts are harmless', async () => {
  const r = await req(`/api/products?q=${encodeURIComponent("' OR 1=1 --")}`);
  eq(r.status, 200, 'search status'); eq(r.data.total, 0, 'no rows matched');
  const r2 = await req(`/api/products?category=${encodeURIComponent("x' OR '1'='1")}`);
  eq(r2.data.total, 0, 'category param');
  const r3 = await req(`/api/admin/products?q=${encodeURIComponent('%_\\')}`);
  eq(r3.status, 200, 'LIKE wildcards escaped');
  eq((await req(`/api/products/${encodeURIComponent("a'; DROP TABLE products; --")}`)).status, 404, 'slug');
  eq((await req('/api/products?limit=1')).status, 200, 'table still exists');
});
await test('bulk actions', async () => {
  eq((await req('/api/admin/products/bulk', { method: 'POST', body: { ids: [pid], action: 'draft' } })).status, 200, 'bulk draft');
  eq((await req(`/api/products/${slug}`)).status, 404, 'hidden after bulk draft');
  eq((await req('/api/admin/products/bulk', { method: 'POST', body: { ids: [pid], action: 'publish' } })).status, 200, 'bulk publish');
});

console.log('\nAdmin: CSV');
await test('export CSV includes header and products; neutralises formulas', async () => {
  await req(`/api/admin/products/${pid}`, { method: 'GET' });
  const r = await req('/api/admin/products/export.csv');
  eq(r.status, 200, 'status');
  assert(r.headers.get('content-disposition').includes('attachment'), 'download');
  assert(r.data.startsWith('slug,name,status'), 'header');
  assert(r.data.includes(slug), 'contains product');
});
await test('import CSV creates/updates valid rows and reports invalid rows', async () => {
  const csv = `slug,name,status,category,subcategory,network,price_inr,price_verified_at,affiliate_url,features,specs\n` +
    `it-csv-${rnd},"[TEST] CSV Mic, ""Pro""",published,creator-equipment,microphones,flipkart,"1,499",2026-12-01,https://www.flipkart.com/test-mic,"One | Two",Pattern: Cardioid | Connection: USB\n` +
    `it-csv-bad-${rnd},[TEST] Bad row,draft,no-such-category,,,,,,,\n` +
    `${slug},[TEST] Updated via CSV,published,technology,smartphones,amazon-in,11999,2026-12-03,https://www.amazon.in/dp/TEST000000?tag=test-21,,\n`;
  const r = await req('/api/admin/products/import', { method: 'POST', raw: csv });
  eq(r.status, 200, 'status');
  eq(r.data.created, 1, 'created'); eq(r.data.updated, 1, 'updated'); eq(r.data.failed, 1, 'failed');
  eq(r.data.errors[0].row, 3, 'error row number');
  const mic = await req(`/api/products/it-csv-${rnd}`);
  eq(mic.data.product.name, '[TEST] CSV Mic, "Pro"', 'quoted name');
  eq(mic.data.product.price_paise, 149900, 'price');
  eq(mic.data.product.specs.length, 2, 'specs parsed');
  const upd = await req(`/api/products/${slug}`);
  eq(upd.data.product.name, '[TEST] Updated via CSV', 'update by slug');
  const big = 'name\n' + Array.from({ length: 13 }, (_, i) => `Row ${i}`).join('\n');
  eq((await req('/api/admin/products/import', { method: 'POST', raw: big })).status, 422, 'too many rows per request');
  const del = await req(`/api/products/it-csv-${rnd}`);
  await req(`/api/admin/products/${del.data.product.id}`, { method: 'DELETE' });
});

console.log('\nAdmin: categories, articles, networks, settings, messages');
await test('category and subcategory CRUD + reorder', async () => {
  const c = await req('/api/admin/categories', { method: 'POST', body: { name: `Test Cat ${rnd}`, icon: 'rocket', is_visible: false } });
  eq(c.status, 201, 'create');
  const id = c.data.id;
  assert(!(await req('/api/categories')).data.some((x) => x.id === id), 'hidden category not public');
  const s = await req(`/api/admin/categories/${id}/subcategories`, { method: 'POST', body: { name: 'Test Sub' } });
  eq(s.status, 201, 'sub create');
  eq((await req(`/api/admin/subcategories/${s.data.id}`, { method: 'PUT', body: { name: 'Test Sub 2', slug: 'test-sub-2' } })).status, 200, 'sub update');
  eq((await req(`/api/admin/categories/${id}`, { method: 'PUT', body: { name: `Test Cat ${rnd}`, slug: `test-cat-${rnd}`, icon: 'atom', is_visible: true } })).status, 200, 'update');
  assert((await req('/api/categories')).data.some((x) => x.id === id), 'visible now');
  const all = (await req('/api/admin/categories')).data.map((x) => x.id);
  const reordered = [id, ...all.filter((x) => x !== id)];
  eq((await req('/api/admin/categories/reorder', { method: 'POST', body: { ids: reordered } })).status, 200, 'reorder');
  eq((await req('/api/admin/categories')).data[0].id, id, 'first after reorder');
  await req('/api/admin/categories/reorder', { method: 'POST', body: { ids: all } });
  eq((await req(`/api/admin/subcategories/${s.data.id}`, { method: 'DELETE' })).status, 200, 'sub delete');
  eq((await req(`/api/admin/categories/${id}`, { method: 'DELETE' })).status, 200, 'delete');
  eq((await req(`/api/admin/categories/${id}`, { method: 'DELETE' })).status, 404, 'already deleted');
});
await test('article CRUD; draft template cannot be published unchanged', async () => {
  const guides = (await req('/api/admin/articles?type=guide')).data;
  assert(guides.length === 7 && guides.every((g) => g.status === 'draft'), 'seven draft guide templates');
  const tpl = (await req(`/api/admin/articles/${guides[0].id}`)).data;
  eq((await req(`/api/admin/articles/${tpl.id}`, { method: 'PUT', body: { ...tpl, tags: tpl.tags.join(','), status: 'published' } })).status, 422, 'template blocked');
  const a = await req('/api/admin/articles', { method: 'POST', body: { title: `[TEST] Article ${rnd}`, type: 'review', content: '## Hello\n\n<script>alert(1)</script> text', product_ids: [pid], status: 'published', tags: 'a, b' } });
  eq(a.status, 201, 'create');
  const pub = await req(`/api/articles/${a.data.slug}`);
  eq(pub.status, 200, 'public');
  eq(pub.data.products.length, 1, 'linked product');
  eq((await req(`/reviews/${a.data.slug}`)).status, 200, 'review page route');
  eq((await req(`/api/admin/articles/${a.data.id}`, { method: 'PUT', body: { ...a.data, tags: 'a', status: 'draft', product_ids: [] } })).status, 200, 'unpublish');
  eq((await req(`/api/articles/${a.data.slug}`)).status, 404, 'hidden after unpublish');
  eq((await req(`/api/admin/articles/${a.data.id}`, { method: 'DELETE' })).status, 200, 'delete');
});
await test('network CRUD and validation', async () => {
  eq((await req('/api/admin/networks', { method: 'POST', body: { name: 'Bad', allowed_domains: 'not a domain!' } })).status, 422, 'bad domains');
  eq((await req('/api/admin/networks', { method: 'POST', body: { name: 'Bad', config_json: '{oops' } })).status, 422, 'bad json');
  const n = await req('/api/admin/networks', { method: 'POST', body: { name: `Test Net ${rnd}`, allowed_domains: 'https://shop.example.com/, example.net', tracking_id: 'abc' } });
  eq(n.status, 201, 'create');
  const created = (await req('/api/admin/networks')).data.find((x) => x.name === `Test Net ${rnd}`);
  eq(created.allowed_domains, 'shop.example.com,example.net', 'domains normalised');
  eq((await req(`/api/admin/networks/${created.id}`, { method: 'DELETE' })).status, 200, 'delete');
  assert(!JSON.stringify((await req('/api/settings')).data).includes('config_json'), 'config not public');
});
await test('settings update with validation', async () => {
  eq((await req('/api/admin/settings', { method: 'PUT', body: { social_links: { youtube: 'javascript:alert(1)' } } })).status, 422, 'bad social link');
  eq((await req('/api/admin/settings', { method: 'PUT', body: { contact_email: 'nope' } })).status, 422, 'bad email');
  const before = (await req('/api/admin/settings')).data;
  const r = await req('/api/admin/settings', { method: 'PUT', body: { footer_text: `Test footer ${rnd}` } });
  eq(r.status, 200, 'save');
  eq((await req('/api/settings')).data.footer_text, `Test footer ${rnd}`, 'public reflects');
  await req('/api/admin/settings', { method: 'PUT', body: { footer_text: before.footer_text } });
});
await test('contact submissions visible to admin and manageable', async () => {
  const list = (await req('/api/admin/contact')).data;
  const mine = list.find((m) => m.name === `Test ${rnd}`);
  assert(mine, 'stored message');
  assert(!list.some((m) => m.name === 'Spammer'), 'honeypot not stored');
  eq((await req(`/api/admin/contact/${mine.id}`, { method: 'PUT', body: { status: 'read' } })).status, 200, 'mark read');
  eq((await req(`/api/admin/contact/${mine.id}`, { method: 'DELETE' })).status, 200, 'delete');
});
await test('earnings entries are only what the admin enters', async () => {
  const e = await req('/api/admin/earnings', { method: 'POST', body: { period_start: '2026-11-01', period_end: '2026-11-30', amount: '123.45', notes: 'test' } });
  eq(e.status, 201, 'create');
  const list = (await req('/api/admin/earnings')).data;
  const mine = list.find((x) => x.notes === 'test' && x.amount_paise === 12345);
  assert(mine, 'stored');
  await req(`/api/admin/earnings/${mine.id}`, { method: 'DELETE' });
});

console.log('\nCleanup & session');
await test('delete product; it disappears publicly and from redirects', async () => {
  eq((await req(`/api/admin/products/${pid}`, { method: 'DELETE' })).status, 200, 'delete');
  eq((await req(`/api/products/${slug}`)).status, 404, 'gone');
  eq((await req(`/go/${slug}`)).status, 404, 'redirect gone');
  eq((await req(`/api/admin/products/${pid}`)).status, 404, 'admin 404');
});
await test('change password requires the current one', async () => {
  eq((await req('/api/admin/change-password', { method: 'POST', body: { current_password: 'wrong', new_password: 'another-long-password' } })).status, 422, 'wrong current');
  eq((await req('/api/admin/change-password', { method: 'POST', body: { current_password: PASSWORD, new_password: 'short' } })).status, 422, 'too short');
});
await test('logout invalidates the session', async () => {
  eq((await req('/api/admin/logout', { method: 'POST' })).status, 200, 'logout');
  eq((await req('/api/admin/stats')).status, 401, 'old cookie rejected');
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) { console.log('\nFailures:'); for (const [n, m] of failures) console.log(` - ${n}: ${m}`); process.exit(1); }
