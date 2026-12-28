import type { Env } from '../env';
import type { HomeSectionData, ProductFacets } from '../../shared/types';
import { HttpError, json, readJson } from '../lib/http';
import { Validator } from '../lib/validate';
import { countRecent, ipKey, recordEvent } from '../lib/auth';
import {
  ARTICLE_JOINS, ARTICLE_SUMMARY_COLS, PRODUCT_JOINS, PRODUCT_SUMMARY_COLS, type Row,
  toArticleSummary, toCategory, toProductDetail, toProductSummary, toSubcategory,
} from '../lib/mappers';
import { getAllSettings, homeSections, toPublicSettings } from '../lib/settings';
import { didYouMean, indexDocs, normalize, searchDocs, wordMatch, queryTokens, type Indexed, type SearchDoc } from '../../shared/search';

const PUBLIC_CACHE = 'public, max-age=60, s-maxage=60, stale-while-revalidate=300';
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,119}$/;

export function assertSlug(slug: string) {
  if (!SLUG_RE.test(slug)) throw new HttpError(404, 'Not found');
}

// ---------------------------------------------------------------- categories
export async function listCategoryTree(env: Env, includeHidden = false) {
  const vis = includeHidden ? '' : 'WHERE c.is_visible = 1';
  const svis = includeHidden ? '' : 'WHERE s.is_visible = 1';
  const [cats, subs] = await env.DB.batch([
    env.DB.prepare(`SELECT c.*, (SELECT COUNT(DISTINCT p.id) FROM products p LEFT JOIN product_categories pc ON pc.product_id = p.id
        WHERE p.status = 'published' AND (p.category_id = c.id OR pc.category_id = c.id)) AS product_count
      FROM categories c ${vis} ORDER BY c.sort_order, c.name`),
    env.DB.prepare(`SELECT s.*, (SELECT COUNT(*) FROM products p WHERE p.status = 'published' AND p.subcategory_id = s.id) AS product_count
      FROM subcategories s ${svis} ORDER BY s.sort_order, s.name`),
  ]);
  const subsByCat = new Map<number, ReturnType<typeof toSubcategory>[]>();
  for (const r of subs.results as Row[]) {
    const list = subsByCat.get(r.category_id) ?? [];
    list.push(toSubcategory(r));
    subsByCat.set(r.category_id, list);
  }
  return (cats.results as Row[]).map((r) => toCategory(r, subsByCat.get(r.id) ?? []));
}

// ---------------------------------------------------------------- products
export interface ProductQuery {
  q?: string; category?: string; subcategory?: string; brands?: string[]; merchants?: string[];
  minPaise?: number | null; maxPaise?: number | null; flag?: string; sort?: string; ids?: number[];
  page?: number; limit?: number; verifiedPriceOnly?: boolean; skipCount?: boolean;
  searchIds?: number[];
}

// ---------------------------------------------------------------- search index
// The whole published catalogue is small, so it is scored in memory. Each Worker
// isolate keeps the index for a minute, which costs one D1 read per minute at most.
let searchCache: { at: number; index: Indexed[]; cats: { name: string; slug: string; parent: string | null; words: string[] }[] } | null = null;
const SEARCH_TTL_MS = 60_000;
export function clearSearchCache() { searchCache = null; }

async function getSearchIndex(env: Env) {
  if (searchCache && Date.now() - searchCache.at < SEARCH_TTL_MS) return searchCache;
  const [prods, extra, cats, subs] = await env.DB.batch([
    env.DB.prepare(`SELECT p.id, p.name, p.brand, p.merchant, p.short_description, p.features_json, c.name AS cname, s.name AS sname
      FROM products p ${PRODUCT_JOINS} WHERE p.status = 'published'`),
    env.DB.prepare(`SELECT pc.product_id, c.name FROM product_categories pc JOIN categories c ON c.id = pc.category_id`),
    env.DB.prepare(`SELECT name, slug FROM categories WHERE is_visible = 1`),
    env.DB.prepare(`SELECT s.name, s.slug, c.slug AS cslug FROM subcategories s JOIN categories c ON c.id = s.category_id WHERE s.is_visible = 1 AND c.is_visible = 1`),
  ]);
  const extraByProduct = new Map<number, string[]>();
  for (const r of extra.results as Row[]) extraByProduct.set(r.product_id, [...(extraByProduct.get(r.product_id) ?? []), r.name]);
  const docs: SearchDoc[] = (prods.results as Row[]).map((r) => {
    let features = '';
    try { const f = JSON.parse(r.features_json || '[]'); if (Array.isArray(f)) features = f.filter((x) => typeof x === 'string').join(' '); } catch { /* ignore bad JSON */ }
    return {
      id: r.id, name: r.name || '', brand: r.brand || '', merchant: r.merchant || '',
      category: [r.cname, r.sname, ...(extraByProduct.get(r.id) ?? [])].filter(Boolean).join(' '),
      text: `${r.short_description || ''} ${features}`,
    };
  });
  const catList = [
    ...(cats.results as Row[]).map((r) => ({ name: r.name as string, slug: r.slug as string, parent: null as string | null })),
    ...(subs.results as Row[]).map((r) => ({ name: r.name as string, slug: r.slug as string, parent: r.cslug as string })),
  ].map((c) => ({ ...c, words: normalize(c.name).split(' ').filter(Boolean) }));
  searchCache = { at: Date.now(), index: indexDocs(docs), cats: catList };
  return searchCache;
}

async function runSearch(env: Env, q: string) {
  const { index } = await getSearchIndex(env);
  const res = searchDocs(index, q);
  return { ...res, didYouMean: res.relaxed || !res.ids.length ? didYouMean(index, q) : null };
}

const FLAGS: Record<string, string> = { featured: 'is_featured', trending: 'is_trending', best_deal: 'is_best_deal', editors_choice: 'is_editors_choice' };

function buildWhere(q: ProductQuery, opts: { skipFacetFilters?: boolean } = {}) {
  const where = ["p.status = 'published'"];
  const binds: unknown[] = [];
  if (q.searchIds) {
    where.push(q.searchIds.length ? `p.id IN (${q.searchIds.map(() => '?').join(',')})` : '0');
    binds.push(...q.searchIds);
  }
  if (q.category) {
    where.push(`(c.slug = ? OR p.id IN (SELECT pc.product_id FROM product_categories pc JOIN categories c2 ON c2.id = pc.category_id WHERE c2.slug = ?))`);
    binds.push(q.category, q.category);
  }
  if (q.subcategory) { where.push('s.slug = ?'); binds.push(q.subcategory); }
  if (q.flag && FLAGS[q.flag]) where.push(`p.${FLAGS[q.flag]} = 1`);
  if (q.ids?.length) { where.push(`p.id IN (${q.ids.map(() => '?').join(',')})`); binds.push(...q.ids); }
  if (q.verifiedPriceOnly) where.push('p.price_paise IS NOT NULL AND p.price_verified_at IS NOT NULL');
  if (!opts.skipFacetFilters) {
    if (q.brands?.length) { where.push(`p.brand IN (${q.brands.map(() => '?').join(',')})`); binds.push(...q.brands); }
    if (q.merchants?.length) { where.push(`p.merchant IN (${q.merchants.map(() => '?').join(',')})`); binds.push(...q.merchants); }
    if (q.minPaise != null) { where.push('p.price_paise >= ?'); binds.push(q.minPaise); }
    if (q.maxPaise != null) { where.push('p.price_paise <= ?'); binds.push(q.maxPaise); }
  }
  return { sql: where.join(' AND '), binds };
}

const SORTS: Record<string, string> = {
  newest: 'p.created_at DESC, p.id DESC',
  price_asc: 'p.price_paise IS NULL, p.price_paise ASC, p.id DESC',
  price_desc: 'p.price_paise IS NULL, p.price_paise DESC, p.id DESC',
  popular: 'click_count DESC, p.created_at DESC',
  featured: 'p.is_featured DESC, p.is_editors_choice DESC, p.created_at DESC',
  name: 'p.name COLLATE NOCASE ASC',
};

export async function queryProducts(env: Env, q: ProductQuery, withFacets = false) {
  const page = Math.max(1, Math.min(500, q.page ?? 1));
  const limit = Math.max(1, Math.min(48, q.limit ?? 24));
  let search: Awaited<ReturnType<typeof runSearch>> | null = null;
  if (q.q?.trim()) {
    search = await runSearch(env, q.q);
    q = { ...q, searchIds: search.ids.slice(0, 300) };
  }
  const { sql, binds } = buildWhere(q);
  let order = SORTS[q.sort ?? 'newest'] ?? SORTS.newest;
  const orderBinds: unknown[] = [];
  if (q.sort === 'relevance' || (!SORTS[q.sort ?? ''] && search)) {
    const ranked = (q.searchIds ?? []).slice(0, 100);
    order = ranked.length ? `CASE p.id ${ranked.map(() => 'WHEN ? THEN ?').join(' ')} ELSE 999 END, p.created_at DESC` : SORTS.newest;
    ranked.forEach((id, i) => orderBinds.push(id, i));
  }
  const clickJoin = q.sort === 'popular'
    ? 'LEFT JOIN (SELECT product_id, COUNT(*) AS click_count FROM product_clicks GROUP BY product_id) k ON k.product_id = p.id'
    : '';
  const clickCol = q.sort === 'popular' ? ', COALESCE(k.click_count, 0) AS click_count' : '';
  const stmts = [
    env.DB.prepare(`SELECT ${PRODUCT_SUMMARY_COLS}${clickCol} FROM products p ${PRODUCT_JOINS} ${clickJoin} WHERE ${sql} ORDER BY ${order} LIMIT ? OFFSET ?`)
      .bind(...binds, ...orderBinds, limit, (page - 1) * limit),
    env.DB.prepare(q.skipCount ? 'SELECT 0 AS n' : `SELECT COUNT(*) AS n FROM products p ${PRODUCT_JOINS} WHERE ${sql}`).bind(...(q.skipCount ? [] : binds)),
  ];
  if (withFacets) {
    const f = buildWhere(q, { skipFacetFilters: true });
    stmts.push(
      env.DB.prepare(`SELECT DISTINCT p.brand AS v FROM products p ${PRODUCT_JOINS} WHERE ${f.sql} AND p.brand != '' ORDER BY p.brand COLLATE NOCASE LIMIT 100`).bind(...f.binds),
      env.DB.prepare(`SELECT DISTINCT p.merchant AS v FROM products p ${PRODUCT_JOINS} WHERE ${f.sql} AND p.merchant != '' ORDER BY p.merchant COLLATE NOCASE LIMIT 50`).bind(...f.binds),
      env.DB.prepare(`SELECT MIN(p.price_paise) AS mn, MAX(p.price_paise) AS mx FROM products p ${PRODUCT_JOINS} WHERE ${f.sql}`).bind(...f.binds),
    );
  }
  const res = await env.DB.batch(stmts);
  const items = (res[0].results as Row[]).map(toProductSummary);
  const total = (res[1].results[0] as Row)?.n ?? 0;
  let facets: ProductFacets | undefined;
  if (withFacets) {
    const pr = res[4].results[0] as Row;
    facets = {
      brands: (res[2].results as Row[]).map((r) => r.v),
      merchants: (res[3].results as Row[]).map((r) => r.v),
      min_price_paise: pr?.mn ?? null, max_price_paise: pr?.mx ?? null,
    };
  }
  return {
    items, total, page, page_size: limit, facets,
    ...(search ? { relaxed: search.relaxed, did_you_mean: search.didYouMean } : {}),
  };
}

function parseProductQuery(url: URL): ProductQuery {
  const p = url.searchParams;
  const list = (k: string) => (p.get(k) || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20);
  const rupees = (k: string) => { const v = Number(p.get(k)); return p.get(k) && Number.isFinite(v) && v >= 0 ? Math.round(v * 100) : null; };
  return {
    q: (p.get('q') || '').slice(0, 100),
    category: p.get('category') || undefined,
    subcategory: p.get('subcategory') || undefined,
    brands: list('brand'), merchants: list('merchant'),
    minPaise: rupees('min'), maxPaise: rupees('max'),
    flag: p.get('flag') || undefined, sort: p.get('sort') || 'newest',
    ids: list('ids').map(Number).filter((n) => Number.isInteger(n) && n > 0),
    page: Number(p.get('page')) || 1, limit: Number(p.get('limit')) || 24,
  };
}

export async function getPublishedProduct(env: Env, slug: string) {
  return env.DB.prepare(`SELECT p.*, c.slug AS category_slug, c.name AS category_name, c.icon AS category_icon,
      s.slug AS subcategory_slug, s.name AS subcategory_name, n.name AS network_name
    FROM products p ${PRODUCT_JOINS} LEFT JOIN affiliate_networks n ON n.id = p.network_id
    WHERE p.slug = ? AND p.status = 'published'`).bind(slug).first<Row>();
}

// ---------------------------------------------------------------- articles
export async function getPublishedArticle(env: Env, slug: string) {
  return env.DB.prepare(`SELECT a.*, ac.slug AS category_slug, ac.name AS category_name FROM articles a ${ARTICLE_JOINS}
    WHERE a.slug = ? AND a.status = 'published'`).bind(slug).first<Row>();
}

async function listArticles(env: Env, type: string | null, category: string | null, page: number, limit: number) {
  const where = ["a.status = 'published'"];
  const binds: unknown[] = [];
  if (type && ['blog', 'guide', 'review'].includes(type)) { where.push('a.type = ?'); binds.push(type); }
  if (category) { where.push('ac.slug = ?'); binds.push(category); }
  const w = where.join(' AND ');
  const [rows, count] = await env.DB.batch([
    env.DB.prepare(`SELECT ${ARTICLE_SUMMARY_COLS} FROM articles a ${ARTICLE_JOINS} WHERE ${w} ORDER BY a.published_at DESC, a.id DESC LIMIT ? OFFSET ?`)
      .bind(...binds, limit, (page - 1) * limit),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM articles a ${ARTICLE_JOINS} WHERE ${w}`).bind(...binds),
  ]);
  return { items: (rows.results as Row[]).map(toArticleSummary), total: (count.results[0] as Row).n, page, page_size: limit };
}

// ---------------------------------------------------------------- handler
export async function handlePublicApi(req: Request, env: Env, url: URL, parts: string[]): Promise<Response> {
  const [resource, slug, extra] = parts; // parts after /api/
  const method = req.method;

  if (method === 'GET' && resource === 'settings') {
    return json(toPublicSettings(await getAllSettings(env)), { cache: PUBLIC_CACHE });
  }

  if (method === 'GET' && resource === 'home') {
    const all = await getAllSettings(env);
    const sections: HomeSectionData[] = [];
    const configs = homeSections(all).filter((s) => s.enabled);
    await Promise.all(configs.map(async (cfg, idx) => {
      const limit = Math.max(1, Math.min(12, cfg.limit || 8));
      const data: HomeSectionData = { ...cfg, link: '/products' };
      if (cfg.source.kind === 'articles') {
        data.articles = (await listArticles(env, cfg.source.value, null, 1, limit)).items;
        data.link = cfg.source.value === 'guide' ? '/guides' : cfg.source.value === 'review' ? '/reviews' : '/blog';
      } else {
        const q: ProductQuery = { limit, sort: 'featured', skipCount: true };
        if (cfg.source.kind === 'flag') { q.flag = cfg.source.value; q.sort = 'newest'; data.link = cfg.source.value === 'trending' ? '/trending' : cfg.source.value === 'best_deal' ? '/deals' : cfg.source.value === 'editors_choice' ? '/editors-choice' : '/products?flag=' + cfg.source.value; }
        if (cfg.source.kind === 'category') { q.category = cfg.source.value; data.link = `/categories/${cfg.source.value}`; }
        if (cfg.source.kind === 'price_max') { q.maxPaise = Math.round(Number(cfg.source.value) * 100); q.verifiedPriceOnly = true; q.sort = 'featured'; data.link = `/products?max=${Number(cfg.source.value)}&sort=price_asc`; }
        if (cfg.source.kind === 'latest') { q.sort = 'newest'; data.link = '/latest'; }
        data.products = (await queryProducts(env, q)).items;
      }
      sections[idx] = data;
    }));
    const categories = await listCategoryTree(env);
    return json({ sections: sections.filter(Boolean), categories: categories.map((c) => ({ ...c, subcategories: [] })) }, { cache: PUBLIC_CACHE });
  }

  if (method === 'GET' && resource === 'categories') {
    const tree = await listCategoryTree(env);
    if (!slug) return json(tree, { cache: PUBLIC_CACHE });
    assertSlug(slug);
    const cat = tree.find((c) => c.slug === slug);
    if (!cat) throw new HttpError(404, 'Category not found');
    if (extra) {
      const sub = cat.subcategories.find((s) => s.slug === extra);
      if (!sub) throw new HttpError(404, 'Subcategory not found');
      return json({ category: cat, subcategory: sub }, { cache: PUBLIC_CACHE });
    }
    return json({ category: cat }, { cache: PUBLIC_CACHE });
  }

  if (method === 'GET' && resource === 'suggest') {
    const q = (url.searchParams.get('q') || '').slice(0, 100);
    if (q.trim().length < 2 || !queryTokens(q).length) return json({ products: [], categories: [], did_you_mean: null }, { cache: PUBLIC_CACHE });
    const { cats } = await getSearchIndex(env);
    const search = await runSearch(env, q);
    const ids = search.relaxed ? [] : search.ids.slice(0, 6);
    const rows = ids.length
      ? (await env.DB.prepare(`SELECT p.id, p.slug, p.name, p.image_url, p.brand, c.name AS category_name FROM products p ${PRODUCT_JOINS}
          WHERE p.status = 'published' AND p.id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results as Row[]
      : [];
    const byId = new Map(rows.map((r) => [r.id, r]));
    const products = ids.map((id) => byId.get(id)).filter(Boolean).map((r) => ({
      slug: r!.slug, name: r!.name, image_url: r!.image_url || '', brand: r!.brand || '', category_name: r!.category_name ?? null,
    }));
    const tokens = queryTokens(q);
    const categories = cats
      .map((c) => ({ c, score: tokens.reduce((sum, t) => sum + Math.max(0, ...c.words.map((w) => wordMatch(t, w))), 0) }))
      .filter((x) => x.score >= tokens.length * 0.5)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(({ c }) => ({ name: c.name, url: c.parent ? `/categories/${c.parent}/${c.slug}` : `/categories/${c.slug}` }));
    return json({ products, categories, did_you_mean: search.didYouMean }, { cache: PUBLIC_CACHE });
  }

  if (method === 'GET' && resource === 'products' && !slug) {
    const q = parseProductQuery(url);
    const result = await queryProducts(env, q, url.searchParams.get('facets') === '1');
    return json(result, { cache: PUBLIC_CACHE });
  }

  if (method === 'GET' && resource === 'products' && slug) {
    assertSlug(slug);
    const row = await getPublishedProduct(env, slug);
    if (!row) throw new HttpError(404, 'Product not found');
    const product = toProductDetail(row);
    const [similar, related] = await env.DB.batch([
      env.DB.prepare(`SELECT ${PRODUCT_SUMMARY_COLS} FROM products p ${PRODUCT_JOINS} WHERE p.status = 'published' AND p.id != ? AND p.subcategory_id IS NOT NULL AND p.subcategory_id = ? ORDER BY p.is_featured DESC, p.created_at DESC LIMIT 8`)
        .bind(row.id, row.subcategory_id ?? -1),
      env.DB.prepare(`SELECT ${PRODUCT_SUMMARY_COLS} FROM products p ${PRODUCT_JOINS} WHERE p.status = 'published' AND p.id != ? AND p.category_id = ? AND (p.subcategory_id IS NULL OR p.subcategory_id != ?) ORDER BY p.is_featured DESC, p.created_at DESC LIMIT 8`)
        .bind(row.id, row.category_id ?? -1, row.subcategory_id ?? -1),
    ]);
    return json({
      product,
      similar: (similar.results as Row[]).map(toProductSummary),
      related: (related.results as Row[]).map(toProductSummary),
    }, { cache: PUBLIC_CACHE });
  }

  if (method === 'GET' && resource === 'compare') {
    const ids = (url.searchParams.get('ids') || '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 4);
    if (!ids.length) return json({ items: [] });
    const { results } = await env.DB.prepare(`SELECT p.*, c.slug AS category_slug, c.name AS category_name, c.icon AS category_icon,
        s.slug AS subcategory_slug, s.name AS subcategory_name, n.name AS network_name
      FROM products p ${PRODUCT_JOINS} LEFT JOIN affiliate_networks n ON n.id = p.network_id
      WHERE p.status = 'published' AND p.id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all<Row>();
    const byId = new Map(results.map((r) => [r.id, toProductDetail(r)]));
    return json({ items: ids.map((id) => byId.get(id)).filter(Boolean) }, { cache: PUBLIC_CACHE });
  }

  if (method === 'GET' && resource === 'articles' && !slug) {
    const p = url.searchParams;
    const page = Math.max(1, Number(p.get('page')) || 1);
    const limit = Math.max(1, Math.min(30, Number(p.get('limit')) || 12));
    return json(await listArticles(env, p.get('type'), p.get('category'), page, limit), { cache: PUBLIC_CACHE });
  }

  if (method === 'GET' && resource === 'articles' && slug) {
    assertSlug(slug);
    const row = await getPublishedArticle(env, slug);
    if (!row) throw new HttpError(404, 'Article not found');
    const prods = await env.DB.prepare(`SELECT ${PRODUCT_SUMMARY_COLS} FROM article_products ap JOIN products p ON p.id = ap.product_id ${PRODUCT_JOINS}
      WHERE ap.article_id = ? AND p.status = 'published' ORDER BY ap.sort_order`).bind(row.id).all<Row>();
    return json({
      ...toArticleSummary(row), content: row.content, seo_title: row.seo_title, seo_description: row.seo_description,
      canonical_url: row.canonical_url, products: prods.results.map(toProductSummary),
    }, { cache: PUBLIC_CACHE });
  }

  if (method === 'GET' && resource === 'article-categories') {
    const { results } = await env.DB.prepare('SELECT id, slug, name FROM article_categories ORDER BY sort_order, name').all();
    return json(results, { cache: PUBLIC_CACHE });
  }

  if (method === 'POST' && resource === 'contact') {
    return handleContact(req, env);
  }

  throw new HttpError(404, 'Not found');
}

async function handleContact(req: Request, env: Env): Promise<Response> {
  const body = await readJson(req);
  // Honeypot: real visitors never see or fill the "website" field.
  if (typeof body.website === 'string' && body.website.trim() !== '') return json({ ok: true, message: 'Thank you. Your message has been received.' });
  const started = Number(body.started_at);
  if (!Number.isFinite(started) || Date.now() - started < 3000) {
    throw new HttpError(400, 'Please take a moment to fill in the form, then try again.');
  }
  const key = await ipKey(req, env, 'contact');
  if ((await countRecent(env, key, 60)) >= 5) throw new HttpError(429, 'Too many messages. Please try again later.');
  const v = new Validator(body);
  const name = v.str('name', { required: true, max: 100, min: 2 });
  const email = v.email('email', { required: true });
  const subject = v.str('subject', { max: 150 });
  const message = v.str('message', { required: true, max: 5000, min: 10 });
  v.assert();
  await recordEvent(env, key);
  await env.DB.prepare('INSERT INTO contact_submissions (name, email, subject, message) VALUES (?, ?, ?, ?)').bind(name, email, subject, message).run();
  return json({ ok: true, message: 'Thank you. Your message has been saved and the Scientific World team will read it.' }, { status: 201 });
}
