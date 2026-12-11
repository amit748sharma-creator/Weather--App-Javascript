import type { Env } from '../env';
import { HttpError, json, readBodyText, readJson } from '../lib/http';
import { Validator, checkAffiliateUrl, likeEscape } from '../lib/validate';
import { assertSameOrigin, countRecent, createSession, getSession, ipKey, recordEvent, requireAdmin, sessionCookie, type AdminSession } from '../lib/auth';
import { hashPassword, sha256Hex, verifyPassword } from '../lib/crypto';
import { generateRecoveryCodes, normalizeRecoveryCode } from '../lib/recovery';
import { parseCsvObjects, toCsv } from '../lib/csv';
import { type Row, toAdminArticle, toAdminProduct, toNetwork, articlePath } from '../lib/mappers';
import { listCategoryTree } from './public';
import { ALL_SETTING_KEYS, getAllSettings } from '../lib/settings';
import { slugify } from '../../shared/format';

const now = () => new Date().toISOString();
const LOGIN_MAX_FAILS_IP = 5;
const LOGIN_MAX_FAILS_EMAIL = 10;
const LOGIN_WINDOW_MIN = 15;
// Dummy hash so unknown emails take the same time as wrong passwords.
const DUMMY_HASH = 'pbkdf2_sha256$25000$c2NpZW50aWZpY3dvcmxkIQ==$9bD9V0yQm2vYbN2x8b8C1Cq9lNnRj4mI3Hc6l7c3p3A=';

export async function handleAdminApi(req: Request, env: Env, url: URL, parts: string[]): Promise<Response> {
  const [resource, id, sub] = parts; // after /api/admin/
  const m = req.method;

  // ---------------- auth (no session required)
  if (resource === 'login' && m === 'POST') return login(req, env);
  if (resource === 'recover' && m === 'POST') return recoverWithCode(req, env);
  if (resource === 'logout' && m === 'POST') {
    assertSameOrigin(req);
    const s = await getSession(req, env);
    if (s) await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(s.sessionId).run();
    return json({ ok: true }, { headers: { 'Set-Cookie': sessionCookie(req, '', 0) } });
  }
  if (resource === 'me' && m === 'GET') {
    const s = await getSession(req, env);
    if (!s) throw new HttpError(401, 'Authentication required');
    return json({ email: s.email, name: s.name, csrf_token: s.csrf });
  }

  const session = await requireAdmin(req, env);

  switch (resource) {
    case 'change-password': if (m === 'POST') return changePassword(req, env, session); break;
    case 'recovery-codes':
      if (m === 'GET') return recoveryCodeStatus(env, session);
      if (m === 'POST') return regenerateRecoveryCodes(req, env, session);
      break;
    case 'stats': if (m === 'GET') return stats(env); break;
    case 'products': return productsApi(req, env, url, id, sub);
    case 'categories': return categoriesApi(req, env, id, sub);
    case 'subcategories': return subcategoriesApi(req, env, id);
    case 'articles': return articlesApi(req, env, url, id);
    case 'article-categories': return articleCategoriesApi(req, env, id);
    case 'networks': return networksApi(req, env, id);
    case 'analytics': if (m === 'GET') return analytics(env, url); break;
    case 'earnings': return earningsApi(req, env, id);
    case 'settings': return settingsApi(req, env);
    case 'contact': return contactApi(req, env, url, id);
  }
  throw new HttpError(404, 'Not found');
}

// ============================================================== auth
async function login(req: Request, env: Env): Promise<Response> {
  assertSameOrigin(req);
  const body = await readJson(req);
  const v = new Validator(body);
  const email = v.email('email', { required: true });
  const password = v.str('password', { required: true, max: 200 });
  v.assert();
  const ipK = await ipKey(req, env, 'login-ip');
  const emailK = 'login-email:' + (await sha256Hex(email)).slice(0, 32);
  const [ipFails, emailFails] = await Promise.all([countRecent(env, ipK, LOGIN_WINDOW_MIN), countRecent(env, emailK, LOGIN_WINDOW_MIN)]);
  if (ipFails >= LOGIN_MAX_FAILS_IP || emailFails >= LOGIN_MAX_FAILS_EMAIL) {
    throw new HttpError(429, `Too many failed attempts. Please wait ${LOGIN_WINDOW_MIN} minutes and try again.`);
  }
  const admin = await env.DB.prepare('SELECT id, email, name, password_hash FROM admins WHERE email = ?').bind(email).first<Row>();
  const ok = await verifyPassword(password, admin?.password_hash ?? DUMMY_HASH);
  if (!admin || !ok) {
    await Promise.all([recordEvent(env, ipK), recordEvent(env, emailK)]);
    throw new HttpError(401, 'Incorrect email or password');
  }
  const { token, csrf } = await createSession(env, admin.id);
  await env.DB.prepare('UPDATE admins SET last_login_at = ? WHERE id = ?').bind(now(), admin.id).run();
  return json({ email: admin.email, name: admin.name, csrf_token: csrf }, { headers: { 'Set-Cookie': sessionCookie(req, token, 7 * 86400) } });
}

async function changePassword(req: Request, env: Env, s: AdminSession): Promise<Response> {
  const v = new Validator(await readJson(req));
  const current = v.str('current_password', { required: true, max: 200 });
  const next = v.str('new_password', { required: true, min: 12, max: 200 });
  v.assert();
  const row = await env.DB.prepare('SELECT password_hash FROM admins WHERE id = ?').bind(s.adminId).first<Row>();
  if (!row || !(await verifyPassword(current, row.password_hash))) throw new HttpError(422, 'Current password is incorrect', { current_password: 'Incorrect password' });
  await env.DB.batch([
    env.DB.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').bind(await hashPassword(next), s.adminId),
    env.DB.prepare('DELETE FROM sessions WHERE admin_id = ? AND id != ?').bind(s.adminId, s.sessionId),
  ]);
  return json({ ok: true });
}

const RECOVER_MAX_FAILS_IP = 5;
const RECOVER_MAX_FAILS_EMAIL = 10;

/** Forgot password: email + one unused recovery code + new password. */
async function recoverWithCode(req: Request, env: Env): Promise<Response> {
  assertSameOrigin(req);
  const v = new Validator(await readJson(req));
  const email = v.email('email', { required: true });
  const code = normalizeRecoveryCode(v.str('code', { required: true, max: 64 }));
  const next = v.str('new_password', { required: true, min: 12, max: 200 });
  v.assert();
  const ipK = await ipKey(req, env, 'recover-ip');
  const emailK = 'recover-email:' + (await sha256Hex(email)).slice(0, 32);
  const [ipFails, emailFails] = await Promise.all([countRecent(env, ipK, LOGIN_WINDOW_MIN), countRecent(env, emailK, LOGIN_WINDOW_MIN)]);
  if (ipFails >= RECOVER_MAX_FAILS_IP || emailFails >= RECOVER_MAX_FAILS_EMAIL) {
    throw new HttpError(429, `Too many failed attempts. Please wait ${LOGIN_WINDOW_MIN} minutes and try again.`);
  }
  const codeHash = await sha256Hex('recovery|' + code);
  const row = await env.DB.prepare(
    `SELECT r.id AS code_id, a.id AS admin_id FROM admin_recovery_codes r JOIN admins a ON a.id = r.admin_id
     WHERE a.email = ? AND r.code_hash = ? AND r.used_at IS NULL`,
  ).bind(email, codeHash).first<Row>();
  if (!row) {
    await Promise.all([recordEvent(env, ipK), recordEvent(env, emailK)]);
    throw new HttpError(401, 'Email or recovery code is incorrect, or the code was already used');
  }
  const hash = await hashPassword(next);
  // Mark the code used only if still unused, so two parallel requests cannot both succeed.
  // The batch runs as one transaction; the password changes only if this request is the one that used the code.
  const stamp = now();
  const [used] = await env.DB.batch([
    env.DB.prepare('UPDATE admin_recovery_codes SET used_at = ? WHERE id = ? AND used_at IS NULL').bind(stamp, row.code_id),
    env.DB.prepare('UPDATE admins SET password_hash = ? WHERE id = ? AND (SELECT used_at FROM admin_recovery_codes WHERE id = ?) = ?').bind(hash, row.admin_id, row.code_id, stamp),
    env.DB.prepare('DELETE FROM sessions WHERE admin_id = ?').bind(row.admin_id),
  ]);
  if (!used.meta.changes) throw new HttpError(401, 'Email or recovery code is incorrect, or the code was already used');
  const left = await env.DB.prepare('SELECT COUNT(*) AS n FROM admin_recovery_codes WHERE admin_id = ? AND used_at IS NULL').bind(row.admin_id).first<{ n: number }>();
  return json({ ok: true, codes_left: left?.n ?? 0 });
}

async function recoveryCodeStatus(env: Env, s: AdminSession): Promise<Response> {
  const r = await env.DB.prepare(
    'SELECT COUNT(*) AS total, SUM(CASE WHEN used_at IS NULL THEN 1 ELSE 0 END) AS unused, MAX(created_at) AS created_at FROM admin_recovery_codes WHERE admin_id = ?',
  ).bind(s.adminId).first<Row>();
  return json({ total: r?.total ?? 0, unused: r?.unused ?? 0, created_at: r?.created_at ?? null });
}

/** Replaces all recovery codes. Needs the current password; the plain codes are returned once. */
async function regenerateRecoveryCodes(req: Request, env: Env, s: AdminSession): Promise<Response> {
  const v = new Validator(await readJson(req));
  const current = v.str('current_password', { required: true, max: 200 });
  v.assert();
  const row = await env.DB.prepare('SELECT password_hash FROM admins WHERE id = ?').bind(s.adminId).first<Row>();
  if (!row || !(await verifyPassword(current, row.password_hash))) throw new HttpError(422, 'Current password is incorrect', { current_password: 'Incorrect password' });
  const codes = generateRecoveryCodes();
  const hashes = await Promise.all(codes.map((c) => sha256Hex('recovery|' + normalizeRecoveryCode(c))));
  await env.DB.batch([
    env.DB.prepare('DELETE FROM admin_recovery_codes WHERE admin_id = ?').bind(s.adminId),
    ...hashes.map((h) => env.DB.prepare('INSERT INTO admin_recovery_codes (admin_id, code_hash) VALUES (?, ?)').bind(s.adminId, h)),
  ]);
  return json({ codes });
}

// ============================================================== dashboard
async function stats(env: Env): Promise<Response> {
  const since30 = new Date(Date.now() - 30 * 86400_000).toISOString();
  const res = await env.DB.batch([
    env.DB.prepare("SELECT COUNT(*) AS total, SUM(status = 'published') AS published, SUM(status = 'draft') AS drafts FROM products"),
    env.DB.prepare('SELECT COUNT(*) AS n FROM categories'),
    env.DB.prepare('SELECT COUNT(*) AS n FROM product_clicks'),
    env.DB.prepare('SELECT COUNT(*) AS n FROM product_clicks WHERE created_at >= ?').bind(since30),
    env.DB.prepare(`SELECT p.id, p.name, p.slug, COUNT(k.id) AS clicks FROM product_clicks k JOIN products p ON p.id = k.product_id
      GROUP BY p.id ORDER BY clicks DESC LIMIT 5`),
    env.DB.prepare(`SELECT c.name, c.slug, COUNT(k.id) AS clicks FROM product_clicks k JOIN categories c ON c.id = k.category_id
      GROUP BY c.id ORDER BY clicks DESC LIMIT 5`),
    env.DB.prepare(`SELECT k.created_at, k.product_slug, k.referrer_path, p.name FROM product_clicks k LEFT JOIN products p ON p.id = k.product_id
      ORDER BY k.id DESC LIMIT 8`),
    env.DB.prepare('SELECT id, name, slug, status, updated_at FROM products ORDER BY updated_at DESC LIMIT 6'),
    env.DB.prepare("SELECT COUNT(*) AS n FROM contact_submissions WHERE status = 'new'"),
    env.DB.prepare("SELECT COUNT(*) AS total, SUM(status = 'published') AS published FROM articles"),
  ]);
  const r0 = res[0].results[0] as Row;
  const a = res[9].results[0] as Row;
  return json({
    products: { total: r0.total ?? 0, published: r0.published ?? 0, drafts: r0.drafts ?? 0 },
    categories: (res[1].results[0] as Row).n,
    clicks_total: (res[2].results[0] as Row).n,
    clicks_30d: (res[3].results[0] as Row).n,
    top_products: res[4].results,
    top_categories: res[5].results,
    recent_clicks: res[6].results,
    recent_updates: res[7].results,
    new_messages: (res[8].results[0] as Row).n,
    articles: { total: a.total ?? 0, published: a.published ?? 0 },
  });
}

// ============================================================== products
interface Lookups {
  cats: Map<number, Row>; catsBySlug: Map<string, Row>; subs: Map<number, Row>; subsByKey: Map<string, Row>;
  nets: Map<number, Row>; netsBySlug: Map<string, Row>;
}

async function loadLookups(env: Env): Promise<Lookups> {
  const [c, s, n] = await env.DB.batch([
    env.DB.prepare('SELECT id, slug, name FROM categories'),
    env.DB.prepare('SELECT id, slug, name, category_id FROM subcategories'),
    env.DB.prepare('SELECT id, slug, name, allowed_domains FROM affiliate_networks'),
  ]);
  const cats = new Map<number, Row>(); const catsBySlug = new Map<string, Row>();
  for (const r of c.results as Row[]) { cats.set(r.id, r); catsBySlug.set(r.slug, r); }
  const subs = new Map<number, Row>(); const subsByKey = new Map<string, Row>();
  for (const r of s.results as Row[]) { subs.set(r.id, r); subsByKey.set(`${r.category_id}/${r.slug}`, r); }
  const nets = new Map<number, Row>(); const netsBySlug = new Map<string, Row>();
  for (const r of n.results as Row[]) { nets.set(r.id, r); netsBySlug.set(r.slug, r); }
  return { cats, catsBySlug, subs, subsByKey, nets, netsBySlug };
}

interface ProductInput {
  values: Record<string, unknown>;
  extraCategoryIds: number[] | null; // null = leave unchanged
}

/** Validates product input (from JSON form or CSV) into column values. */
function validateProduct(data: Record<string, unknown>, lk: Lookups, siteHost: string): ProductInput {
  const v = new Validator(data);
  const name = v.str('name', { required: true, max: 200 });
  const slug = v.slug('slug', name);
  const category_id = v.int('category_id', { nullable: true, min: 1 });
  const subcategory_id = v.int('subcategory_id', { nullable: true, min: 1 });
  const network_id = v.int('network_id', { nullable: true, min: 1 });
  if (category_id && !lk.cats.has(category_id)) v.fail('category_id', 'Unknown category');
  if (subcategory_id) {
    const sub = lk.subs.get(subcategory_id);
    if (!sub) v.fail('subcategory_id', 'Unknown subcategory');
    else if (sub.category_id !== category_id) v.fail('subcategory_id', 'Subcategory does not belong to the selected category');
  }
  if (network_id && !lk.nets.has(network_id)) v.fail('network_id', 'Unknown affiliate network');
  const affiliate_url = v.url('affiliate_url', { httpsOnly: true });
  if (affiliate_url) {
    const problem = checkAffiliateUrl(affiliate_url, siteHost, network_id ? lk.nets.get(network_id)?.allowed_domains ?? '' : '');
    if (problem) v.fail('affiliate_url', problem);
  }
  const price_paise = v.rupeesToPaise('price');
  let original_price_paise = v.rupeesToPaise('original_price');
  if (price_paise == null) original_price_paise = null;
  let price_verified_at = v.date('price_verified_at');
  if (price_paise == null) price_verified_at = null;
  if (price_paise != null && original_price_paise != null && original_price_paise < price_paise) v.fail('original_price', 'Original price cannot be lower than the current price');
  const rating = v.num('rating', { min: 0, max: 5 });
  const rating_count = v.int('rating_count', { nullable: true, min: 0, max: 100_000_000 });
  const rating_source = v.str('rating_source', { max: 120 });
  if (rating != null && (!rating_source || rating_count == null)) v.fail('rating_source', 'A verified rating needs its source and review count');
  const status = v.oneOf('status', ['draft', 'published'] as const, 'draft');
  const extra = Array.isArray(data.extra_category_ids) ? v.idList('extra_category_ids').filter((id) => lk.cats.has(id) && id !== category_id) : null;

  const values = {
    slug, name,
    short_description: v.str('short_description', { max: 300 }),
    description: v.str('description', { max: 20000 }),
    image_url: v.url('image_url', { allowRelative: true }),
    image_alt: v.str('image_alt', { max: 200 }),
    images_json: JSON.stringify(v.urlList('images')),
    brand: v.str('brand', { max: 100 }),
    category_id, subcategory_id,
    merchant: v.str('merchant', { max: 100 }),
    network_id, price_paise, original_price_paise,
    currency: 'INR', price_verified_at, affiliate_url,
    specs_json: JSON.stringify(v.specs('specs')),
    features_json: JSON.stringify(v.stringList('features', { maxItems: 20, maxLen: 300 })),
    pros_json: JSON.stringify(v.stringList('pros', { maxItems: 20, maxLen: 300 })),
    cons_json: JSON.stringify(v.stringList('cons', { maxItems: 20, maxLen: 300 })),
    rating: rating != null && rating_source && rating_count != null ? rating : null,
    rating_count: rating != null && rating_source ? rating_count : null,
    rating_source: rating != null ? rating_source : '',
    availability: v.oneOf('availability', ['unknown', 'in_stock', 'out_of_stock', 'preorder'] as const, 'unknown'),
    is_featured: v.bool('is_featured') ? 1 : 0,
    is_trending: v.bool('is_trending') ? 1 : 0,
    is_best_deal: v.bool('is_best_deal') ? 1 : 0,
    is_editors_choice: v.bool('is_editors_choice') ? 1 : 0,
    status,
    seo_title: v.str('seo_title', { max: 120 }),
    seo_description: v.str('seo_description', { max: 320 }),
  };
  v.assert();
  return { values, extraCategoryIds: extra };
}

const PRODUCT_COLUMNS = ['slug', 'name', 'short_description', 'description', 'image_url', 'image_alt', 'images_json', 'brand', 'category_id', 'subcategory_id',
  'merchant', 'network_id', 'price_paise', 'original_price_paise', 'currency', 'price_verified_at', 'affiliate_url', 'specs_json', 'features_json',
  'pros_json', 'cons_json', 'rating', 'rating_count', 'rating_source', 'availability', 'is_featured', 'is_trending', 'is_best_deal',
  'is_editors_choice', 'status', 'seo_title', 'seo_description'];

/** Builds a single upsert statement keyed by slug (used by create, update-by-slug and CSV import). */
function upsertStatement(env: Env, values: Record<string, unknown>, existingId: number | null) {
  const ts = now();
  if (existingId) {
    const sets = PRODUCT_COLUMNS.map((c) => `${c} = ?`).join(', ');
    return env.DB.prepare(`UPDATE products SET ${sets}, updated_at = ?, published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, ?) ELSE published_at END WHERE id = ?`)
      .bind(...PRODUCT_COLUMNS.map((c) => values[c] ?? null), ts, values.status, ts, existingId);
  }
  return env.DB.prepare(`INSERT INTO products (${PRODUCT_COLUMNS.join(', ')}, created_at, updated_at, published_at) VALUES (${PRODUCT_COLUMNS.map(() => '?').join(', ')}, ?, ?, ?)`)
    .bind(...PRODUCT_COLUMNS.map((c) => values[c] ?? null), ts, ts, values.status === 'published' ? ts : null);
}

function extraCategoryStatements(env: Env, slug: string, ids: number[]) {
  const stmts = [env.DB.prepare('DELETE FROM product_categories WHERE product_id = (SELECT id FROM products WHERE slug = ?)').bind(slug)];
  if (ids.length) {
    stmts.push(env.DB.prepare(`INSERT OR IGNORE INTO product_categories (product_id, category_id)
      SELECT (SELECT id FROM products WHERE slug = ?), id FROM categories WHERE id IN (${ids.map(() => '?').join(',')})`).bind(slug, ...ids));
  }
  return stmts;
}

async function getAdminProduct(env: Env, id: number) {
  const [p, pc] = await env.DB.batch([
    env.DB.prepare('SELECT p.*, (SELECT COUNT(*) FROM product_clicks k WHERE k.product_id = p.id) AS click_count FROM products p WHERE p.id = ?').bind(id),
    env.DB.prepare('SELECT category_id FROM product_categories WHERE product_id = ?').bind(id),
  ]);
  const row = p.results[0] as Row | undefined;
  if (!row) throw new HttpError(404, 'Product not found');
  return toAdminProduct(row, (pc.results as Row[]).map((r) => r.category_id));
}

function parseId(id: string | undefined): number {
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(404, 'Not found');
  return n;
}

async function productsApi(req: Request, env: Env, url: URL, id?: string, sub?: string): Promise<Response> {
  const m = req.method;
  const siteHost = url.hostname;

  if (id === 'export.csv' && m === 'GET') return exportCsv(env);
  if (id === 'import' && m === 'POST') return importCsv(req, env, siteHost);
  if (id === 'bulk' && m === 'POST') {
    const v = new Validator(await readJson(req));
    const ids = v.idList('ids');
    const action = v.oneOf('action', ['publish', 'draft', 'delete'] as const, 'draft');
    v.assert();
    if (!ids.length) throw new HttpError(422, 'No products selected');
    const ph = ids.map(() => '?').join(',');
    if (action === 'delete') await env.DB.prepare(`DELETE FROM products WHERE id IN (${ph})`).bind(...ids).run();
    else await env.DB.prepare(`UPDATE products SET status = ?, updated_at = ?, published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, ?) ELSE published_at END WHERE id IN (${ph})`)
      .bind(action === 'publish' ? 'published' : 'draft', now(), action === 'publish' ? 'published' : 'draft', now(), ...ids).run();
    return json({ ok: true, count: ids.length });
  }

  if (!id) {
    if (m === 'GET') {
      const p = url.searchParams;
      const where: string[] = ['1 = 1'];
      const binds: unknown[] = [];
      const q = (p.get('q') || '').trim().slice(0, 100);
      if (q) { where.push("(p.name LIKE ? ESCAPE '\\' OR p.slug LIKE ? ESCAPE '\\' OR p.brand LIKE ? ESCAPE '\\')"); const l = `%${likeEscape(q)}%`; binds.push(l, l, l); }
      const status = p.get('status');
      if (status === 'draft' || status === 'published') { where.push('p.status = ?'); binds.push(status); }
      const ids = (p.get('ids') || '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 50);
      if (ids.length) { where.push(`p.id IN (${ids.map(() => '?').join(',')})`); binds.push(...ids); }
      const cat = Number(p.get('category_id'));
      if (cat > 0) { where.push('p.category_id = ?'); binds.push(cat); }
      const page = Math.max(1, Number(p.get('page')) || 1);
      const limit = 25;
      const w = where.join(' AND ');
      const [rows, count] = await env.DB.batch([
        env.DB.prepare(`SELECT p.id, p.slug, p.name, p.status, p.brand, p.merchant, p.price_paise, p.price_verified_at, p.image_url, p.affiliate_url,
            p.is_featured, p.is_trending, p.is_best_deal, p.is_editors_choice, p.updated_at, c.name AS category_name,
            (SELECT COUNT(*) FROM product_clicks k WHERE k.product_id = p.id) AS click_count
          FROM products p LEFT JOIN categories c ON c.id = p.category_id WHERE ${w} ORDER BY p.updated_at DESC LIMIT ? OFFSET ?`).bind(...binds, limit, (page - 1) * limit),
        env.DB.prepare(`SELECT COUNT(*) AS n FROM products p WHERE ${w}`).bind(...binds),
      ]);
      return json({ items: rows.results, total: (count.results[0] as Row).n, page, page_size: limit });
    }
    if (m === 'POST') {
      const lk = await loadLookups(env);
      const input = validateProduct(await readJson(req), lk, siteHost);
      const dup = await env.DB.prepare('SELECT id FROM products WHERE slug = ?').bind(input.values.slug).first();
      if (dup) throw new HttpError(422, 'Please fix the highlighted fields', { slug: 'Another product already uses this slug' });
      await env.DB.batch([upsertStatement(env, input.values, null), ...extraCategoryStatements(env, String(input.values.slug), input.extraCategoryIds ?? [])]);
      const created = await env.DB.prepare('SELECT id FROM products WHERE slug = ?').bind(input.values.slug).first<Row>();
      return json(await getAdminProduct(env, created!.id), { status: 201 });
    }
  } else {
    const pid = parseId(id);
    if (sub) throw new HttpError(404, 'Not found');
    if (m === 'GET') return json(await getAdminProduct(env, pid));
    if (m === 'PUT') {
      const existing = await env.DB.prepare('SELECT id FROM products WHERE id = ?').bind(pid).first();
      if (!existing) throw new HttpError(404, 'Product not found');
      const lk = await loadLookups(env);
      const input = validateProduct(await readJson(req), lk, siteHost);
      const dup = await env.DB.prepare('SELECT id FROM products WHERE slug = ? AND id != ?').bind(input.values.slug, pid).first();
      if (dup) throw new HttpError(422, 'Please fix the highlighted fields', { slug: 'Another product already uses this slug' });
      const stmts = [upsertStatement(env, input.values, pid)];
      if (input.extraCategoryIds) stmts.push(...extraCategoryStatements(env, String(input.values.slug), input.extraCategoryIds));
      await env.DB.batch(stmts);
      return json(await getAdminProduct(env, pid));
    }
    if (m === 'DELETE') {
      const r = await env.DB.prepare('DELETE FROM products WHERE id = ?').bind(pid).run();
      if (!r.meta.changes) throw new HttpError(404, 'Product not found');
      return json({ ok: true });
    }
  }
  throw new HttpError(405, 'Method not allowed');
}

// ---------------- CSV
export const CSV_HEADER = ['slug', 'name', 'status', 'brand', 'merchant', 'network', 'category', 'subcategory', 'extra_categories', 'price_inr',
  'original_price_inr', 'price_verified_at', 'affiliate_url', 'image_url', 'image_alt', 'images', 'short_description', 'description', 'features',
  'pros', 'cons', 'specs', 'rating', 'rating_count', 'rating_source', 'availability', 'featured', 'trending', 'best_deal', 'editors_choice',
  'seo_title', 'seo_description'];
const LIST_SEP = ' | ';

async function exportCsv(env: Env): Promise<Response> {
  const lk = await loadLookups(env);
  const [{ results }, pcs] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM products ORDER BY id'),
    env.DB.prepare('SELECT product_id, category_id FROM product_categories'),
  ]);
  const extra = new Map<number, string[]>();
  for (const r of pcs.results as Row[]) extra.set(r.product_id, [...(extra.get(r.product_id) ?? []), lk.cats.get(r.category_id)?.slug ?? '']);
  const j = (s: string) => { try { return JSON.parse(s); } catch { return []; } };
  const rows = (results as Row[]).map((r) => [
    r.slug, r.name, r.status, r.brand, r.merchant, lk.nets.get(r.network_id)?.slug ?? '', lk.cats.get(r.category_id)?.slug ?? '',
    lk.subs.get(r.subcategory_id)?.slug ?? '', (extra.get(r.id) ?? []).join(LIST_SEP),
    r.price_paise != null ? (r.price_paise / 100).toString() : '', r.original_price_paise != null ? (r.original_price_paise / 100).toString() : '',
    r.price_verified_at ?? '', r.affiliate_url, r.image_url, r.image_alt, j(r.images_json).join(LIST_SEP), r.short_description, r.description,
    j(r.features_json).join(LIST_SEP), j(r.pros_json).join(LIST_SEP), j(r.cons_json).join(LIST_SEP),
    (j(r.specs_json) as { key: string; value: string }[]).map((s) => `${s.key}: ${s.value}`).join(LIST_SEP),
    r.rating ?? '', r.rating_count ?? '', r.rating_source, r.availability, r.is_featured, r.is_trending, r.is_best_deal, r.is_editors_choice,
    r.seo_title, r.seo_description,
  ]);
  return new Response(toCsv(CSV_HEADER, rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="scientific-world-products-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}

/** Max rows per import request: keeps us under the Free plan's 50 D1 queries per invocation. */
export const IMPORT_MAX_ROWS = 12;

async function importCsv(req: Request, env: Env, siteHost: string): Promise<Response> {
  const text = await readBodyText(req, 512 * 1024);
  const rows = parseCsvObjects(text);
  if (!rows.length) throw new HttpError(422, 'The CSV file has no data rows');
  if (rows.length > IMPORT_MAX_ROWS) throw new HttpError(422, `Send at most ${IMPORT_MAX_ROWS} rows per request (the admin page splits files automatically)`);
  if (!('name' in rows[0])) throw new HttpError(422, 'CSV must include a "name" column. Export a CSV first to see the expected format.');
  const lk = await loadLookups(env);
  const slugs = rows.map((r) => slugify(r.slug || r.name || ''));
  const existing = new Map<string, number>();
  if (slugs.some(Boolean)) {
    const { results } = await env.DB.prepare(`SELECT id, slug FROM products WHERE slug IN (${slugs.map(() => '?').join(',')})`).bind(...slugs).all<Row>();
    for (const r of results) existing.set(r.slug, r.id);
  }
  const unformula = (s: string) => (/^'[=+\-@]/.test(s) ? s.slice(1) : s);
  const list = (s: string) => unformula(s || '').split('|').map((x) => x.trim()).filter(Boolean);
  const errors: { row: number; slug: string; errors: Record<string, string> | string }[] = [];
  const stmts: D1PreparedStatement[] = [];
  let created = 0, updated = 0;
  const seen = new Set<string>();

  rows.forEach((raw, i) => {
    const r = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, unformula(v)]));
    const rowNo = i + 2;
    try {
      const cat = r.category ? lk.catsBySlug.get(r.category) : undefined;
      if (r.category && !cat) throw new HttpError(422, 'x', { category: `Unknown category slug "${r.category}"` });
      const subc = r.subcategory && cat ? lk.subsByKey.get(`${cat.id}/${r.subcategory}`) : undefined;
      if (r.subcategory && !subc) throw new HttpError(422, 'x', { subcategory: `Unknown subcategory "${r.subcategory}" for this category` });
      const net = r.network ? lk.netsBySlug.get(r.network) : undefined;
      if (r.network && !net) throw new HttpError(422, 'x', { network: `Unknown network slug "${r.network}"` });
      const extraSlugs = 'extra_categories' in r ? list(r.extra_categories) : null;
      const extraIds = extraSlugs?.map((s) => lk.catsBySlug.get(s)?.id).filter((x): x is number => !!x) ?? null;
      const input = validateProduct({
        slug: r.slug, name: r.name, status: r.status || 'draft', brand: r.brand, merchant: r.merchant,
        network_id: net?.id ?? null, category_id: cat?.id ?? null, subcategory_id: subc?.id ?? null,
        extra_category_ids: extraIds ?? undefined,
        price: r.price_inr, original_price: r.original_price_inr, price_verified_at: r.price_verified_at,
        affiliate_url: r.affiliate_url, image_url: r.image_url, image_alt: r.image_alt, images: list(r.images),
        short_description: r.short_description, description: r.description, features: list(r.features), pros: list(r.pros), cons: list(r.cons),
        specs: list(r.specs).map((s) => { const k = s.indexOf(':'); return { key: s.slice(0, k).trim(), value: s.slice(k + 1).trim() }; }),
        rating: r.rating, rating_count: r.rating_count, rating_source: r.rating_source, availability: r.availability || 'unknown',
        is_featured: r.featured, is_trending: r.trending, is_best_deal: r.best_deal, is_editors_choice: r.editors_choice,
        seo_title: r.seo_title, seo_description: r.seo_description,
      }, lk, siteHost);
      const slug = String(input.values.slug);
      if (seen.has(slug)) throw new HttpError(422, 'x', { slug: 'Duplicate slug in this file' });
      seen.add(slug);
      const id = existing.get(slug) ?? null;
      stmts.push(upsertStatement(env, input.values, id));
      if (input.extraCategoryIds) stmts.push(...extraCategoryStatements(env, slug, input.extraCategoryIds));
      if (id) updated++; else created++;
    } catch (e) {
      errors.push({ row: rowNo, slug: r.slug || r.name || '', errors: e instanceof HttpError ? (e.details as Record<string, string>) ?? e.message : 'Invalid row' });
    }
  });
  if (stmts.length) await env.DB.batch(stmts);
  return json({ created, updated, failed: errors.length, errors });
}

// ============================================================== categories
async function categoriesApi(req: Request, env: Env, id?: string, sub?: string): Promise<Response> {
  const m = req.method;
  if (!id) {
    if (m === 'GET') return json(await listCategoryTree(env, true));
    if (m === 'POST') {
      const vals = validateCategory(await readJson(req));
      const dup = await env.DB.prepare('SELECT id FROM categories WHERE slug = ?').bind(vals.slug).first();
      if (dup) throw new HttpError(422, 'Please fix the highlighted fields', { slug: 'Slug already in use' });
      const max = await env.DB.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM categories').first<Row>();
      const r = await env.DB.prepare(`INSERT INTO categories (slug, name, description, icon, image_url, is_visible, seo_title, seo_description, sort_order)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(vals.slug, vals.name, vals.description, vals.icon, vals.image_url, vals.is_visible, vals.seo_title, vals.seo_description, (max?.m ?? 0) + 10).run();
      return json({ id: r.meta.last_row_id }, { status: 201 });
    }
  }
  if (id === 'reorder' && m === 'POST') {
    const ids = new Validator(await readJson(req)).idList('ids');
    if (ids.length) await env.DB.batch(ids.map((cid, i) => env.DB.prepare('UPDATE categories SET sort_order = ? WHERE id = ?').bind((i + 1) * 10, cid)));
    return json({ ok: true });
  }
  const cid = parseId(id);
  if (sub === 'subcategories' && m === 'POST') {
    const exists = await env.DB.prepare('SELECT id FROM categories WHERE id = ?').bind(cid).first();
    if (!exists) throw new HttpError(404, 'Category not found');
    const vals = validateSubcategory(await readJson(req));
    const dup = await env.DB.prepare('SELECT id FROM subcategories WHERE category_id = ? AND slug = ?').bind(cid, vals.slug).first();
    if (dup) throw new HttpError(422, 'Please fix the highlighted fields', { slug: 'Slug already used in this category' });
    const max = await env.DB.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM subcategories WHERE category_id = ?').bind(cid).first<Row>();
    const r = await env.DB.prepare('INSERT INTO subcategories (category_id, slug, name, description, icon, image_url, is_visible, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(cid, vals.slug, vals.name, vals.description, vals.icon, vals.image_url, vals.is_visible, (max?.m ?? 0) + 10).run();
    return json({ id: r.meta.last_row_id }, { status: 201 });
  }
  if (sub === 'reorder-subcategories' && m === 'POST') {
    const ids = new Validator(await readJson(req)).idList('ids');
    if (ids.length) await env.DB.batch(ids.map((sid, i) => env.DB.prepare('UPDATE subcategories SET sort_order = ? WHERE id = ? AND category_id = ?').bind((i + 1) * 10, sid, cid)));
    return json({ ok: true });
  }
  if (sub) throw new HttpError(404, 'Not found');
  if (m === 'PUT') {
    const vals = validateCategory(await readJson(req));
    const dup = await env.DB.prepare('SELECT id FROM categories WHERE slug = ? AND id != ?').bind(vals.slug, cid).first();
    if (dup) throw new HttpError(422, 'Please fix the highlighted fields', { slug: 'Slug already in use' });
    const r = await env.DB.prepare(`UPDATE categories SET slug = ?, name = ?, description = ?, icon = ?, image_url = ?, is_visible = ?, seo_title = ?, seo_description = ?, updated_at = ? WHERE id = ?`)
      .bind(vals.slug, vals.name, vals.description, vals.icon, vals.image_url, vals.is_visible, vals.seo_title, vals.seo_description, now(), cid).run();
    if (!r.meta.changes) throw new HttpError(404, 'Category not found');
    return json({ ok: true });
  }
  if (m === 'DELETE') {
    // Products in this category become uncategorised (ON DELETE SET NULL); they are not deleted.
    const r = await env.DB.prepare('DELETE FROM categories WHERE id = ?').bind(cid).run();
    if (!r.meta.changes) throw new HttpError(404, 'Category not found');
    return json({ ok: true });
  }
  throw new HttpError(405, 'Method not allowed');
}

function validateCategory(data: Record<string, unknown>) {
  const v = new Validator(data);
  const name = v.str('name', { required: true, max: 100 });
  const out = {
    name, slug: v.slug('slug', name), description: v.str('description', { max: 500 }),
    icon: v.str('icon', { max: 40, def: 'box' }) || 'box', image_url: v.url('image_url', { allowRelative: true }),
    is_visible: data.is_visible === undefined ? 1 : v.bool('is_visible') ? 1 : 0,
    seo_title: v.str('seo_title', { max: 120 }), seo_description: v.str('seo_description', { max: 320 }),
  };
  v.assert();
  return out;
}

function validateSubcategory(data: Record<string, unknown>) {
  const v = new Validator(data);
  const name = v.str('name', { required: true, max: 100 });
  const out = {
    name, slug: v.slug('slug', name), description: v.str('description', { max: 500 }), icon: v.str('icon', { max: 40 }),
    image_url: v.url('image_url', { allowRelative: true }), is_visible: data.is_visible === undefined ? 1 : v.bool('is_visible') ? 1 : 0,
  };
  v.assert();
  return out;
}

async function subcategoriesApi(req: Request, env: Env, id?: string): Promise<Response> {
  const sid = parseId(id);
  if (req.method === 'PUT') {
    const row = await env.DB.prepare('SELECT category_id FROM subcategories WHERE id = ?').bind(sid).first<Row>();
    if (!row) throw new HttpError(404, 'Subcategory not found');
    const vals = validateSubcategory(await readJson(req));
    const dup = await env.DB.prepare('SELECT id FROM subcategories WHERE category_id = ? AND slug = ? AND id != ?').bind(row.category_id, vals.slug, sid).first();
    if (dup) throw new HttpError(422, 'Please fix the highlighted fields', { slug: 'Slug already used in this category' });
    await env.DB.prepare('UPDATE subcategories SET slug = ?, name = ?, description = ?, icon = ?, image_url = ?, is_visible = ? WHERE id = ?')
      .bind(vals.slug, vals.name, vals.description, vals.icon, vals.image_url, vals.is_visible, sid).run();
    return json({ ok: true });
  }
  if (req.method === 'DELETE') {
    const r = await env.DB.prepare('DELETE FROM subcategories WHERE id = ?').bind(sid).run();
    if (!r.meta.changes) throw new HttpError(404, 'Subcategory not found');
    return json({ ok: true });
  }
  throw new HttpError(405, 'Method not allowed');
}

// ============================================================== articles
function validateArticle(data: Record<string, unknown>) {
  const v = new Validator(data);
  const title = v.str('title', { required: true, max: 200 });
  const status = v.oneOf('status', ['draft', 'published'] as const, 'draft');
  const out = {
    title, slug: v.slug('slug', title), type: v.oneOf('type', ['blog', 'guide', 'review'] as const, 'blog'),
    excerpt: v.str('excerpt', { max: 400 }), cover_image_url: v.url('cover_image_url', { allowRelative: true }),
    cover_image_alt: v.str('cover_image_alt', { max: 200 }), author: v.str('author', { max: 100, def: 'Scientific World' }) || 'Scientific World',
    content: v.str('content', { max: 100_000 }), article_category_id: v.int('article_category_id', { nullable: true, min: 1 }),
    tags: v.stringList('tags', { maxItems: 20, maxLen: 40 }).join(', '),
    seo_title: v.str('seo_title', { max: 120 }), seo_description: v.str('seo_description', { max: 320 }),
    canonical_url: v.url('canonical_url', { httpsOnly: true }), status, published_at: v.date('published_at'),
    product_ids: v.idList('product_ids'),
  };
  if (typeof data.tags === 'string') out.tags = data.tags.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 20).join(', ');
  if (status === 'published' && out.content.includes('DRAFT TEMPLATE')) v.fail('content', 'Remove the draft template notice and write your own content before publishing');
  v.assert();
  return out;
}

async function articlesApi(req: Request, env: Env, url: URL, id?: string): Promise<Response> {
  const m = req.method;
  if (!id) {
    if (m === 'GET') {
      const type = url.searchParams.get('type');
      const where = type && ['blog', 'guide', 'review'].includes(type) ? 'WHERE a.type = ?' : '';
      const stmt = env.DB.prepare(`SELECT a.id, a.slug, a.type, a.title, a.status, a.published_at, a.updated_at, ac.name AS category_name
        FROM articles a LEFT JOIN article_categories ac ON ac.id = a.article_category_id ${where} ORDER BY a.updated_at DESC LIMIT 500`);
      const { results } = await (where ? stmt.bind(type) : stmt).all<Row>();
      return json(results.map((r) => ({ ...r, path: articlePath(r.type, r.slug) })));
    }
    if (m === 'POST') {
      const a = validateArticle(await readJson(req));
      if (await env.DB.prepare('SELECT id FROM articles WHERE slug = ?').bind(a.slug).first()) throw new HttpError(422, 'Please fix the highlighted fields', { slug: 'Slug already in use' });
      const ts = now();
      const r = await env.DB.prepare(`INSERT INTO articles (slug, type, title, excerpt, cover_image_url, cover_image_alt, author, content, article_category_id, tags,
          seo_title, seo_description, canonical_url, status, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(a.slug, a.type, a.title, a.excerpt, a.cover_image_url, a.cover_image_alt, a.author, a.content, a.article_category_id, a.tags,
          a.seo_title, a.seo_description, a.canonical_url, a.status, a.status === 'published' ? a.published_at ?? ts : a.published_at, ts, ts).run();
      const aid = Number(r.meta.last_row_id);
      await setArticleProducts(env, aid, a.product_ids);
      return json(await getAdminArticle(env, aid), { status: 201 });
    }
  } else {
    const aid = parseId(id);
    if (m === 'GET') return json(await getAdminArticle(env, aid));
    if (m === 'PUT') {
      const a = validateArticle(await readJson(req));
      if (await env.DB.prepare('SELECT id FROM articles WHERE slug = ? AND id != ?').bind(a.slug, aid).first()) throw new HttpError(422, 'Please fix the highlighted fields', { slug: 'Slug already in use' });
      const ts = now();
      const r = await env.DB.prepare(`UPDATE articles SET slug = ?, type = ?, title = ?, excerpt = ?, cover_image_url = ?, cover_image_alt = ?, author = ?, content = ?,
          article_category_id = ?, tags = ?, seo_title = ?, seo_description = ?, canonical_url = ?, status = ?,
          published_at = CASE WHEN ? IS NOT NULL THEN ? WHEN ? = 'published' THEN COALESCE(published_at, ?) ELSE published_at END, updated_at = ? WHERE id = ?`)
        .bind(a.slug, a.type, a.title, a.excerpt, a.cover_image_url, a.cover_image_alt, a.author, a.content, a.article_category_id, a.tags,
          a.seo_title, a.seo_description, a.canonical_url, a.status, a.published_at, a.published_at, a.status, ts, ts, aid).run();
      if (!r.meta.changes) throw new HttpError(404, 'Article not found');
      await setArticleProducts(env, aid, a.product_ids);
      return json(await getAdminArticle(env, aid));
    }
    if (m === 'DELETE') {
      const r = await env.DB.prepare('DELETE FROM articles WHERE id = ?').bind(aid).run();
      if (!r.meta.changes) throw new HttpError(404, 'Article not found');
      return json({ ok: true });
    }
  }
  throw new HttpError(405, 'Method not allowed');
}

async function setArticleProducts(env: Env, articleId: number, ids: number[]) {
  const stmts = [env.DB.prepare('DELETE FROM article_products WHERE article_id = ?').bind(articleId)];
  ids.slice(0, 20).forEach((pid, i) => stmts.push(env.DB.prepare('INSERT OR IGNORE INTO article_products (article_id, product_id, sort_order) SELECT ?, id, ? FROM products WHERE id = ?').bind(articleId, i, pid)));
  await env.DB.batch(stmts);
}

async function getAdminArticle(env: Env, id: number) {
  const [a, ap] = await env.DB.batch([
    env.DB.prepare('SELECT a.*, ac.slug AS category_slug, ac.name AS category_name FROM articles a LEFT JOIN article_categories ac ON ac.id = a.article_category_id WHERE a.id = ?').bind(id),
    env.DB.prepare('SELECT product_id FROM article_products WHERE article_id = ? ORDER BY sort_order').bind(id),
  ]);
  const row = a.results[0] as Row | undefined;
  if (!row) throw new HttpError(404, 'Article not found');
  return toAdminArticle(row, (ap.results as Row[]).map((r) => r.product_id));
}

async function articleCategoriesApi(req: Request, env: Env, id?: string): Promise<Response> {
  if (!id && req.method === 'GET') return json((await env.DB.prepare('SELECT * FROM article_categories ORDER BY sort_order, name').all()).results);
  if (!id && req.method === 'POST') {
    const v = new Validator(await readJson(req));
    const name = v.str('name', { required: true, max: 60 });
    const slug = v.slug('slug', name);
    v.assert();
    if (await env.DB.prepare('SELECT id FROM article_categories WHERE slug = ?').bind(slug).first()) throw new HttpError(422, 'Please fix the highlighted fields', { name: 'Already exists' });
    await env.DB.prepare('INSERT INTO article_categories (slug, name, sort_order) VALUES (?, ?, (SELECT COALESCE(MAX(sort_order),0)+10 FROM article_categories))').bind(slug, name).run();
    return json({ ok: true }, { status: 201 });
  }
  if (id && req.method === 'DELETE') {
    await env.DB.prepare('DELETE FROM article_categories WHERE id = ?').bind(parseId(id)).run();
    return json({ ok: true });
  }
  throw new HttpError(405, 'Method not allowed');
}

// ============================================================== affiliate networks
function validateNetwork(data: Record<string, unknown>) {
  const v = new Validator(data);
  const name = v.str('name', { required: true, max: 100 });
  const domains = v.str('allowed_domains', { max: 1000 }).split(',').map((d) => d.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')).filter(Boolean);
  if (domains.some((d) => !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d))) v.fail('allowed_domains', 'Use comma-separated host names like amazon.in, amzn.to');
  const config = v.str('config_json', { max: 10000 }) || '{}';
  try { JSON.parse(config); } catch { v.fail('config_json', 'Must be valid JSON'); }
  const out = {
    name, slug: v.slug('slug', name), website_url: v.url('website_url', { httpsOnly: true }), allowed_domains: domains.join(','),
    tracking_id: v.str('tracking_id', { max: 200 }), notes: v.str('notes', { max: 2000 }), config_json: config,
    is_enabled: data.is_enabled === undefined ? 1 : v.bool('is_enabled') ? 1 : 0,
  };
  v.assert();
  return out;
}

async function networksApi(req: Request, env: Env, id?: string): Promise<Response> {
  const m = req.method;
  if (!id && m === 'GET') {
    const { results } = await env.DB.prepare('SELECT n.*, (SELECT COUNT(*) FROM products p WHERE p.network_id = n.id) AS product_count FROM affiliate_networks n ORDER BY sort_order, name').all<Row>();
    return json(results.map(toNetwork));
  }
  if (!id && m === 'POST') {
    const n = validateNetwork(await readJson(req));
    if (await env.DB.prepare('SELECT id FROM affiliate_networks WHERE slug = ?').bind(n.slug).first()) throw new HttpError(422, 'Please fix the highlighted fields', { slug: 'Slug already in use' });
    await env.DB.prepare(`INSERT INTO affiliate_networks (slug, name, website_url, allowed_domains, tracking_id, notes, config_json, is_enabled, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(sort_order),0)+10 FROM affiliate_networks))`)
      .bind(n.slug, n.name, n.website_url, n.allowed_domains, n.tracking_id, n.notes, n.config_json, n.is_enabled).run();
    return json({ ok: true }, { status: 201 });
  }
  const nid = parseId(id);
  if (m === 'PUT') {
    const n = validateNetwork(await readJson(req));
    if (await env.DB.prepare('SELECT id FROM affiliate_networks WHERE slug = ? AND id != ?').bind(n.slug, nid).first()) throw new HttpError(422, 'Please fix the highlighted fields', { slug: 'Slug already in use' });
    const r = await env.DB.prepare(`UPDATE affiliate_networks SET slug = ?, name = ?, website_url = ?, allowed_domains = ?, tracking_id = ?, notes = ?, config_json = ?, is_enabled = ?, updated_at = ? WHERE id = ?`)
      .bind(n.slug, n.name, n.website_url, n.allowed_domains, n.tracking_id, n.notes, n.config_json, n.is_enabled, now(), nid).run();
    if (!r.meta.changes) throw new HttpError(404, 'Network not found');
    return json({ ok: true });
  }
  if (m === 'DELETE') {
    const r = await env.DB.prepare('DELETE FROM affiliate_networks WHERE id = ?').bind(nid).run();
    if (!r.meta.changes) throw new HttpError(404, 'Network not found');
    return json({ ok: true });
  }
  throw new HttpError(405, 'Method not allowed');
}

// ============================================================== analytics
async function analytics(env: Env, url: URL): Promise<Response> {
  const days = Math.max(1, Math.min(365, Number(url.searchParams.get('days')) || 30));
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const d = (n: number) => new Date(Date.now() - n * 86400_000).toISOString();
  const res = await env.DB.batch([
    env.DB.prepare('SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS clicks FROM product_clicks WHERE created_at >= ? GROUP BY day ORDER BY day').bind(since),
    env.DB.prepare(`SELECT p.id, p.name, p.slug, COUNT(k.id) AS clicks FROM product_clicks k LEFT JOIN products p ON p.id = k.product_id
      WHERE k.created_at >= ? GROUP BY k.product_slug ORDER BY clicks DESC LIMIT 20`).bind(since),
    env.DB.prepare(`SELECT COALESCE(c.name, 'Uncategorised') AS name, COUNT(k.id) AS clicks FROM product_clicks k LEFT JOIN categories c ON c.id = k.category_id
      WHERE k.created_at >= ? GROUP BY k.category_id ORDER BY clicks DESC LIMIT 20`).bind(since),
    env.DB.prepare(`SELECT COALESCE(n.name, 'No network') AS name, COUNT(k.id) AS clicks FROM product_clicks k LEFT JOIN affiliate_networks n ON n.id = k.network_id
      WHERE k.created_at >= ? GROUP BY k.network_id ORDER BY clicks DESC`).bind(since),
    env.DB.prepare(`SELECT referrer_path AS path, COUNT(*) AS clicks FROM product_clicks WHERE created_at >= ? AND referrer_path != '' GROUP BY referrer_path ORDER BY clicks DESC LIMIT 10`).bind(since),
    env.DB.prepare(`SELECT SUM(created_at >= ?) AS today, SUM(created_at >= ?) AS week, SUM(created_at >= ?) AS month, COUNT(*) AS total FROM product_clicks`)
      .bind(new Date().toISOString().slice(0, 10), d(7), d(30)),
    env.DB.prepare(`SELECT k.created_at, k.product_slug, k.referrer_path, p.name, n.name AS network FROM product_clicks k LEFT JOIN products p ON p.id = k.product_id
      LEFT JOIN affiliate_networks n ON n.id = k.network_id ORDER BY k.id DESC LIMIT 25`),
  ]);
  const t = res[5].results[0] as Row;
  return json({
    days,
    daily: res[0].results, top_products: res[1].results, top_categories: res[2].results, by_network: res[3].results,
    top_referrers: res[4].results, totals: { today: t.today ?? 0, week: t.week ?? 0, month: t.month ?? 0, total: t.total ?? 0 },
    recent: res[6].results,
  });
}

async function earningsApi(req: Request, env: Env, id?: string): Promise<Response> {
  if (!id && req.method === 'GET') {
    const { results } = await env.DB.prepare('SELECT e.*, n.name AS network_name FROM earnings_reports e LEFT JOIN affiliate_networks n ON n.id = e.network_id ORDER BY period_end DESC').all();
    return json(results);
  }
  if (!id && req.method === 'POST') {
    const v = new Validator(await readJson(req));
    const network_id = v.int('network_id', { nullable: true, min: 1 });
    const start = v.date('period_start'); const end = v.date('period_end');
    if (!start) v.fail('period_start', 'Required'); if (!end) v.fail('period_end', 'Required');
    const amount = v.rupeesToPaise('amount');
    if (amount == null) v.fail('amount', 'Enter the amount from your verified network report');
    const notes = v.str('notes', { max: 500 });
    v.assert();
    await env.DB.prepare('INSERT INTO earnings_reports (network_id, period_start, period_end, amount_paise, notes) VALUES (?, ?, ?, ?, ?)')
      .bind(network_id, start!.slice(0, 10), end!.slice(0, 10), amount, notes).run();
    return json({ ok: true }, { status: 201 });
  }
  if (id && req.method === 'DELETE') {
    await env.DB.prepare('DELETE FROM earnings_reports WHERE id = ?').bind(parseId(id)).run();
    return json({ ok: true });
  }
  throw new HttpError(405, 'Method not allowed');
}

// ============================================================== settings
async function settingsApi(req: Request, env: Env): Promise<Response> {
  if (req.method === 'GET') return json(await getAllSettings(env));
  if (req.method === 'PUT') {
    const body = await readJson(req);
    const v = new Validator(body);
    const updates: [string, string][] = [];
    for (const key of ALL_SETTING_KEYS) {
      if (!(key in body)) continue;
      let val: string;
      if (key === 'social_links' || key === 'home_sections') {
        const raw = body[key];
        const parsed = typeof raw === 'string' ? (() => { try { return JSON.parse(raw); } catch { return undefined; } })() : raw;
        if (parsed === undefined || typeof parsed !== 'object') { v.fail(key, 'Invalid value'); continue; }
        if (key === 'social_links') {
          for (const [k, u] of Object.entries(parsed as Record<string, unknown>)) {
            if (u && (typeof u !== 'string' || !/^https:\/\/[^\s]+$/.test(u))) v.fail(key, `${k}: must be an https:// link`);
          }
        } else if (!Array.isArray(parsed)) { v.fail(key, 'Must be a list'); continue; }
        val = JSON.stringify(parsed);
      } else if (key === 'site_url' || key === 'logo_url' || key === 'newsletter_url' || key === 'default_og_image') {
        val = v.url(key, { allowRelative: key !== 'site_url' && key !== 'newsletter_url', httpsOnly: key === 'newsletter_url' });
      } else if (key === 'contact_email') {
        val = v.email(key);
      } else if (key === 'google_site_verification') {
        // Accept either the bare code or the whole <meta name="google-site-verification" content="..."> tag.
        val = v.str(key, { max: 400 });
        const fromTag = val.match(/content\s*=\s*["']([^"']+)["']/i);
        if (fromTag) val = fromTag[1].trim();
        if (val && (val.length > 120 || !/^[A-Za-z0-9_-]+$/.test(val))) v.fail(key, 'Paste the verification meta tag from Google Search Console (or just its content value)');
      } else {
        val = v.str(key, { max: key === 'about_text' || key === 'affiliate_disclosure' ? 10000 : 1000 });
      }
      updates.push([key, val]);
    }
    v.assert();
    if (updates.length) {
      await env.DB.batch(updates.map(([k, val]) => env.DB.prepare(`INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`).bind(k, val, now())));
    }
    return json(await getAllSettings(env));
  }
  throw new HttpError(405, 'Method not allowed');
}

// ============================================================== contact submissions
async function contactApi(req: Request, env: Env, url: URL, id?: string): Promise<Response> {
  if (!id && req.method === 'GET') {
    const status = url.searchParams.get('status');
    const stmt = status && ['new', 'read', 'archived'].includes(status)
      ? env.DB.prepare('SELECT * FROM contact_submissions WHERE status = ? ORDER BY id DESC LIMIT 200').bind(status)
      : env.DB.prepare("SELECT * FROM contact_submissions WHERE status != 'archived' ORDER BY id DESC LIMIT 200");
    return json((await stmt.all()).results);
  }
  const cid = parseId(id);
  if (req.method === 'PUT') {
    const v = new Validator(await readJson(req));
    const status = v.oneOf('status', ['new', 'read', 'archived'] as const, 'read');
    v.assert();
    await env.DB.prepare('UPDATE contact_submissions SET status = ? WHERE id = ?').bind(status, cid).run();
    return json({ ok: true });
  }
  if (req.method === 'DELETE') {
    await env.DB.prepare('DELETE FROM contact_submissions WHERE id = ?').bind(cid).run();
    return json({ ok: true });
  }
  throw new HttpError(405, 'Method not allowed');
}
