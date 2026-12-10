-- ================================================================
-- LOCAL DEVELOPMENT SAMPLE DATA ONLY. NEVER RUN THIS ON PRODUCTION.
-- These are clearly-labelled fake test items used to exercise the UI
-- and tests. Names start with "[DEV SAMPLE]", links point to
-- example.com (a reserved test domain) and nothing here is a real
-- product, price or recommendation.
-- Apply with: npm run db:seed:local
-- ================================================================
INSERT INTO products (slug, name, short_description, description, brand, merchant, category_id, subcategory_id, network_id,
  price_paise, original_price_paise, price_verified_at, affiliate_url, features_json, pros_json, cons_json, specs_json,
  is_featured, is_trending, is_best_deal, is_editors_choice, status, published_at)
VALUES
('dev-sample-telescope', '[DEV SAMPLE] Test Telescope 70mm', 'Placeholder item for local testing.', 'This is **not a real product**. It exists only to test layouts locally.',
 'DevBrand', 'Example Store', (SELECT id FROM categories WHERE slug='science-space'), (SELECT id FROM subcategories WHERE slug='telescopes'),
 (SELECT id FROM affiliate_networks WHERE slug='other'), 899900, 1199900, '2026-12-01T00:00:00.000Z', 'https://example.com/dev-telescope',
 '["Test feature A","Test feature B"]', '["Test pro"]', '["Test con"]', '[{"key":"Aperture","value":"70 mm (test)"},{"key":"Weight","value":"2 kg (test)"}]', 1, 1, 0, 1, 'published', '2026-12-01T00:00:00.000Z'),
('dev-sample-microphone', '[DEV SAMPLE] Test USB Microphone', 'Placeholder item for local testing.', 'Not a real product.',
 'DevBrand', 'Example Store', (SELECT id FROM categories WHERE slug='creator-equipment'), (SELECT id FROM subcategories WHERE slug='microphones' AND category_id=(SELECT id FROM categories WHERE slug='creator-equipment')),
 (SELECT id FROM affiliate_networks WHERE slug='other'), 249900, NULL, '2026-12-01T00:00:00.000Z', 'https://example.com/dev-mic',
 '["Test cardioid pattern"]', '[]', '[]', '[{"key":"Connection","value":"USB-C (test)"}]', 1, 1, 1, 0, 'published', '2026-12-02T00:00:00.000Z'),
('dev-sample-earbuds', '[DEV SAMPLE] Test Wireless Earbuds', 'Placeholder item for local testing.', 'Not a real product.',
 'OtherDevBrand', 'Example Market', (SELECT id FROM categories WHERE slug='technology'), (SELECT id FROM subcategories WHERE slug='wireless-earbuds'),
 (SELECT id FROM affiliate_networks WHERE slug='other'), 99900, 149900, '2026-12-01T00:00:00.000Z', 'https://example.com/dev-earbuds',
 '["Test battery life"]', '["Light"]', '["Test con"]', '[{"key":"Battery","value":"20 h (test)"},{"key":"Bluetooth","value":"5.3 (test)"}]', 0, 1, 1, 0, 'published', '2026-12-03T00:00:00.000Z'),
('dev-sample-cable', '[DEV SAMPLE] Test Charging Cable', 'Placeholder item with unknown price.', 'Not a real product. Price intentionally unknown.',
 'DevBrand', 'Example Store', (SELECT id FROM categories WHERE slug='technology'), (SELECT id FROM subcategories WHERE slug='chargers'),
 NULL, NULL, NULL, NULL, '', '[]', '[]', '[]', '[]', 0, 0, 0, 0, 'published', '2026-12-04T00:00:00.000Z'),
('dev-sample-ai-tool', '[DEV SAMPLE] Test AI Writing Tool', 'Placeholder item for local testing.', 'Not a real product.',
 'DevAI', 'Example SaaS', (SELECT id FROM categories WHERE slug='ai-tools'), (SELECT id FROM subcategories WHERE slug='ai-writing-tools'),
 (SELECT id FROM affiliate_networks WHERE slug='other'), 45000, NULL, '2026-12-01T00:00:00.000Z', 'https://example.com/dev-ai',
 '["Test templates"]', '[]', '[]', '[]', 1, 0, 0, 0, 'published', '2026-12-05T00:00:00.000Z'),
('dev-sample-draft', '[DEV SAMPLE] Draft Item', 'Should never be visible publicly.', '', 'DevBrand', 'Example Store',
 (SELECT id FROM categories WHERE slug='gaming'), NULL, NULL, 100000, NULL, '2026-12-01T00:00:00.000Z', 'https://example.com/dev-draft',
 '[]', '[]', '[]', '[]', 0, 0, 0, 0, 'draft', NULL);

INSERT INTO articles (slug, type, title, excerpt, content, article_category_id, status, published_at)
VALUES ('dev-sample-article', 'blog', '[DEV SAMPLE] Test article', 'Placeholder article for local testing.',
 replace('## Test heading\n\nThis is a **test** paragraph with a [link](https://example.com).\n\n- item one\n- item two', '\n', char(10)), (SELECT id FROM article_categories WHERE slug='science'), 'published', '2026-12-05T00:00:00.000Z');
