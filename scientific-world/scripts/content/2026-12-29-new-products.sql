-- Six products added 2026-12-29 from the owner's affiliate links and screenshots.
-- Cosmic Globe Jupiter: Flipkart influencer link supplied by the owner. Details are taken only from the
-- owner's screenshot of the listing (name, 8 inch diameter, illuminated, hanging).
-- Price is intentionally left empty: the site shows "Check latest price".
INSERT INTO products (slug, name, short_description, description, image_url, image_alt, brand, merchant, network_id,
  category_id, subcategory_id, affiliate_url, specs_json, features_json, pros_json, cons_json, availability, status,
  seo_title, seo_description, published_at)
VALUES (
  'cosmic-globe-jupiter-hanging-planet-lamp',
  'Cosmic Globe Exports Hanging Jupiter Planet Globe (8 inch, Illuminated)',
  'An 8 inch illuminated Jupiter globe that hangs from the ceiling: a striking space decor piece for a bedroom, study or kids room.',
  'This hanging globe is printed with Jupiter''s natural cloud bands, including the Great Red Spot, and lights up from inside. At 8 inches across it works as a statement piece above a bed or study desk, and as a talking point for anyone who loves astronomy.

**Did you know?** Jupiter is so big that more than 1,300 Earths could fit inside it, and the Great Red Spot is a storm wider than our whole planet.

Before you buy, open the listing and check what is in the box (cable, ceiling fitting, bulb) and how it is powered, as these details are not confirmed here.',
  '/media/products/cosmic-globe-jupiter-hanging-lamp.webp',
  'Glowing Jupiter planet globe hanging from the ceiling above a bed in a dim bedroom',
  'Cosmic Globe Exports', 'Flipkart',
  (SELECT id FROM affiliate_networks WHERE id = 2),
  (SELECT id FROM categories WHERE slug = 'science-space'),
  (SELECT id FROM subcategories WHERE slug = 'solar-system-models'),
  'https://www.flipkart.com/cosmic-globe-exports-anging-jupiter-planet-illuminated-giant-decorative-world-map/p/itm03779716d39dd?pid=GLBHQ4R4WUZT9ZYA&marketplace=FLIPKART&cmpid=content_appretar_Stationery&affid=inf_c4abe7b2-e75e-4b0f-ad64-5cb98c8295b1',
  '[{"key":"Planet","value":"Jupiter (natural colours)"},{"key":"Diameter","value":"8 inch"},{"key":"Type","value":"Hanging, illuminated globe"}]',
  '["Realistic Jupiter cloud bands with the Great Red Spot","Lights up from inside","Hangs from the ceiling","8 inch diameter"]',
  '["Eye-catching space decor for a bedroom or study","Great gift for astronomy and science lovers"]',
  '["Check power source, cable length and ceiling fitting on the listing"]',
  'unknown', 'published',
  'Hanging Jupiter Planet Globe (8 inch, illuminated): space room decor',
  'An 8 inch illuminated Jupiter globe that hangs from the ceiling. Space decor for bedrooms and study rooms. See details and check the latest price on Flipkart.',
  strftime('%Y-%m-%dT%H:%M:%fZ','now')
);
INSERT OR IGNORE INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p, categories c
WHERE p.slug = 'cosmic-globe-jupiter-hanging-planet-lamp' AND c.slug = 'home-lifestyle';

-- Kmjsa mini karaoke speaker: Flipkart influencer link from the owner; details from the owner's screenshot only.
INSERT INTO products (slug, name, short_description, description, image_url, image_alt, brand, merchant, network_id,
  category_id, subcategory_id, affiliate_url, specs_json, features_json, pros_json, cons_json, availability, status,
  seo_title, seo_description, published_at)
VALUES (
  'kmjsa-mini-karaoke-bluetooth-speaker-with-mic',
  'Kmjsa Mini Karaoke Machine with Wireless Mic (Portable Bluetooth Speaker)',
  'A small Bluetooth speaker with a wireless karaoke mic and RGB light ring: fun for kids, parties and family sing-alongs.',
  'A compact, carry-anywhere karaoke set: a cube-shaped Bluetooth speaker with a carry strap and a colourful light ring, plus a wireless microphone. Play songs from your phone and sing along.

**Science corner:** a microphone turns your voice''s air vibrations into an electrical signal, and the speaker does the reverse, pushing air with a vibrating cone to turn that signal back into sound.

Check the listing for the number of mics in the box, battery life and the recommended age before you buy.',
  '/media/products/kmjsa-mini-karaoke-speaker.webp',
  'Pink mini karaoke Bluetooth speaker with a rainbow light ring and a matching wireless microphone',
  'Kmjsa', 'Flipkart',
  (SELECT id FROM affiliate_networks WHERE id = 2),
  (SELECT id FROM categories WHERE slug = 'technology'),
  (SELECT id FROM subcategories WHERE slug = 'bluetooth-speakers'),
  'https://www.flipkart.com/kmjsa-karaoke-machine-kids-adults-wireless-mics-portable-bluetooth-speaker-3-years/p/itmee5d7bfe40db9?pid=MTYH5EFU9QXC4YFN&marketplace=FLIPKART&cmpid=content_appretar_ToysAndSS_Toy_facebook&affid=inf_c4abe7b2-e75e-4b0f-ad64-5cb98c8295b1',
  '[{"key":"Type","value":"Portable Bluetooth karaoke speaker"},{"key":"Microphone","value":"Wireless"},{"key":"Lighting","value":"RGB light ring"}]',
  '["Wireless karaoke microphone","Bluetooth speaker for phone music","Colourful RGB light ring","Carry strap"]',
  '["Fun party and family gift","Small and easy to carry"]',
  '["Check mic count, battery life and age guidance on the listing"]',
  'unknown', 'published',
  'Kmjsa Mini Karaoke Machine with Wireless Mic: portable Bluetooth speaker',
  'Mini Bluetooth karaoke speaker with a wireless mic and RGB lights, for kids and adults. See details and check the latest price on Flipkart.',
  strftime('%Y-%m-%dT%H:%M:%fZ','now')
);
INSERT OR IGNORE INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p, categories c
WHERE p.slug = 'kmjsa-mini-karaoke-bluetooth-speaker-with-mic' AND c.slug = 'gaming';

-- boAt Airdopes Prime 511: Myntra link via the owner's Meta (Facebook) affiliate account.
INSERT INTO products (slug, name, short_description, description, image_url, image_alt, brand, merchant, network_id,
  category_id, subcategory_id, affiliate_url, specs_json, features_json, pros_json, cons_json, availability, status,
  seo_title, seo_description, published_at)
VALUES (
  'boat-airdopes-prime-511-tws-earbuds',
  'boAt Airdopes Prime 511 True Wireless Earbuds (Green)',
  'True wireless (TWS) in-ear earbuds from boAt in a green finish, with a compact charging case.',
  'boAt''s Airdopes Prime 511 are true wireless in-ear earbuds: no cable between the buds, and a pocket-size case that stores and charges them. This listing is the green colour.

**Science corner:** "true wireless" means each earbud has its own battery and Bluetooth radio; usually one bud receives the music from your phone and relays it to the other.

Check the listing for battery life, noise cancellation, water resistance and warranty, as those details are not confirmed here.',
  '/media/products/boat-airdopes-prime-511.webp',
  'Green boAt Airdopes Prime 511 earbuds floating above their open charging case',
  'boAt', 'Myntra',
  (SELECT id FROM affiliate_networks WHERE slug = 'other'),
  (SELECT id FROM categories WHERE slug = 'technology'),
  (SELECT id FROM subcategories WHERE slug = 'wireless-earbuds'),
  'https://www.myntra.com/Headphones/boAt/boAt-Airdopes-Prime-511-True-Wireless-In-Ear-Headphones/36481536/buy?utm_source=ugc_affiliate_meta&utm_medium=fb_affiliate&utm_campaign=1MztfUNl79dkU7x8&affiliate_id=1MztfUNl79dkU7x8',
  '[{"key":"Type","value":"True wireless in-ear earbuds"},{"key":"Colour","value":"Green"}]',
  '["True wireless, no cable between earbuds","In-ear design","Charging case included"]',
  '["Well-known Indian audio brand","Compact case fits in a pocket"]',
  '["Check battery life, ANC and warranty on the listing"]',
  'unknown', 'published',
  'boAt Airdopes Prime 511 True Wireless Earbuds (Green)',
  'boAt Airdopes Prime 511 true wireless in-ear earbuds in green. See details and check the latest price on Myntra.',
  strftime('%Y-%m-%dT%H:%M:%fZ','now')
);

-- MFD Home Furnishing bicycle wall lamp: Myntra link via the owner's Meta (Facebook) affiliate account.
INSERT INTO products (slug, name, short_description, description, image_url, image_alt, brand, merchant, network_id,
  category_id, subcategory_id, affiliate_url, specs_json, features_json, pros_json, cons_json, availability, status,
  seo_title, seo_description, published_at)
VALUES (
  'mfd-home-furnishing-bicycle-wall-lamp',
  'MFD Home Furnishing Gold-Toned & Black Iron Quirky Bicycle Wall Lamp',
  'A quirky iron wall lamp shaped like a bicycle, with a gold-toned finish and an exposed vintage-style bulb.',
  'This wall lamp turns a simple light into decor: an iron frame shaped like a bicycle, finished in gold and black, holding an exposed vintage-style bulb. It suits a study, cafe-style corner, balcony wall or bedroom.

**Science corner:** vintage "filament" bulbs glow because current heats a thin wire until it shines. Modern LED filament bulbs copy that look while using much less power.

Check the listing for whether a bulb is included, the size and how it is wired before you buy.',
  '/media/products/mfd-bicycle-wall-lamp.webp',
  'Gold-toned iron bicycle-shaped wall lamp with a glowing vintage bulb on a striped wall',
  'MFD Home Furnishing', 'Myntra',
  (SELECT id FROM affiliate_networks WHERE slug = 'other'),
  (SELECT id FROM categories WHERE slug = 'home-lifestyle'),
  (SELECT id FROM subcategories WHERE slug = 'home-decor'),
  'https://www.myntra.com/Wall-Lamps/MFD+HOME+FURNISHING/MFD-HOME-FURNISHING-Gold-Toned--Black-Iron-Quirky-Wall-Lamp/14845218/buy?utm_source=ugc_affiliate_meta&utm_medium=fb_affiliate&utm_campaign=1MztfUNl79dkU7x8&affiliate_id=1MztfUNl79dkU7x8',
  '[{"key":"Type","value":"Wall lamp"},{"key":"Material","value":"Iron"},{"key":"Colour","value":"Gold-toned and black"},{"key":"Design","value":"Bicycle"}]',
  '["Bicycle-shaped iron frame","Gold-toned and black finish","Holds an exposed vintage-style bulb"]',
  '["Statement decor piece","Works as a gift for a new home"]',
  '["Check bulb inclusion, size and wiring on the listing"]',
  'unknown', 'published',
  'MFD Home Furnishing Bicycle Wall Lamp: gold-toned iron quirky decor',
  'Quirky gold-toned iron bicycle wall lamp with a vintage-style bulb. See details and check the latest price on Myntra.',
  strftime('%Y-%m-%dT%H:%M:%fZ','now')
);

-- XERGY astronaut galaxy projector: Myntra link via the owner's Meta (Facebook) affiliate account.
INSERT INTO products (slug, name, short_description, description, image_url, image_alt, brand, merchant, network_id,
  category_id, subcategory_id, affiliate_url, specs_json, features_json, pros_json, cons_json, availability, status,
  seo_title, seo_description, published_at)
VALUES (
  'xergy-astronaut-galaxy-projector-night-lamp',
  'XERGY Astronaut Galaxy Projector Night Lamp with Remote (360°)',
  'An astronaut-shaped night lamp that projects a starry galaxy and nebula onto your walls and ceiling, controlled with a remote.',
  'Turn a bedroom into a planetarium: this astronaut figure projects a colourful nebula and star field from its helmet onto the walls and ceiling. A remote control is included, and the head can be angled to aim the projection (the listing calls it 360°).

**Science corner:** real nebulae are giant clouds of gas and dust where new stars are born. Their colours come from glowing gases, such as hydrogen, which shines red-pink.

Check the listing for power source, projection modes and timer options before you buy.',
  '/media/products/xergy-astronaut-galaxy-projector.webp',
  'White astronaut galaxy projector lamp beaming a pink nebula, with a remote control in a hand',
  'XERGY', 'Myntra',
  (SELECT id FROM affiliate_networks WHERE slug = 'other'),
  (SELECT id FROM categories WHERE slug = 'science-space'),
  (SELECT id FROM subcategories WHERE slug = 'planetarium-projectors'),
  'https://www.myntra.com/Table-Lamps/XERGY/XERGY-Astronaut-Galaxy-Projector-360-Galaxy-Space-Light-Night-Lamp-With-Remote-/42414446/buy?utm_source=ugc_affiliate_meta&utm_medium=fb_affiliate&utm_campaign=1MztfUNl79dkU7x8&affiliate_id=1MztfUNl79dkU7x8',
  '[{"key":"Type","value":"Galaxy / star projector night lamp"},{"key":"Design","value":"Astronaut"},{"key":"Control","value":"Remote control"},{"key":"Colour","value":"Multicoloured"}]',
  '["Projects galaxy, nebula and stars","Astronaut design","Remote control included","Adjustable head (listed as 360°)"]',
  '["Great gift for kids and space lovers","Doubles as a night light"]',
  '["Check power source and projection modes on the listing"]',
  'unknown', 'published',
  'XERGY Astronaut Galaxy Projector Night Lamp with Remote',
  'Astronaut galaxy projector night lamp with remote: stars and nebula on your ceiling. See details and check the latest price on Myntra.',
  strftime('%Y-%m-%dT%H:%M:%fZ','now')
);
INSERT OR IGNORE INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p, categories c
WHERE p.slug = 'xergy-astronaut-galaxy-projector-night-lamp' AND c.slug IN ('home-lifestyle', 'other');

-- Civilizations Beyond Earth (book): Flipkart influencer link from the owner; details from the owner's screenshot.
INSERT INTO products (slug, name, short_description, description, image_url, image_alt, brand, merchant, network_id,
  category_id, subcategory_id, affiliate_url, specs_json, features_json, pros_json, cons_json, availability, status,
  seo_title, seo_description, published_at)
VALUES (
  'civilizations-beyond-earth-extraterrestrial-life-and-society',
  'Civilizations Beyond Earth: Extraterrestrial Life and Society (Book)',
  'A book edited by Douglas A. Vakoch and Albert A. Harrison on the search for intelligent alien life and what contact could mean for human society.',
  'Astronomers around the world are pointing telescopes at the sky, searching for signs of intelligent life. This book, edited by Douglas A. Vakoch and Albert A. Harrison, asks the next question: if we do find someone out there, what happens to us?

It is a good pick for readers who already enjoy space science and want to go deeper into SETI (the Search for Extraterrestrial Intelligence) and its human side.

**Did you know?** The Drake Equation, written in 1961, was the first attempt to estimate how many talking civilisations might exist in our galaxy.

Check the listing for format (paperback or hardcover) and page count.',
  '/media/products/civilizations-beyond-earth-book.webp',
  'Cover of Civilizations Beyond Earth: Earth at the centre surrounded by panels of other worlds',
  'Douglas A. Vakoch & Albert A. Harrison (eds.)', 'Flipkart',
  (SELECT id FROM affiliate_networks WHERE id = 2),
  (SELECT id FROM categories WHERE slug = 'science-space'),
  (SELECT id FROM subcategories WHERE slug = 'astronomy-books'),
  'https://www.flipkart.com/civilizations-beyond-earth/p/itmfbthcgfygtdmn?pid=9781782383154&marketplace=FLIPKART&cmpid=content_appretar_Book&affid=inf_c4abe7b2-e75e-4b0f-ad64-5cb98c8295b1',
  '[{"key":"Editors","value":"Douglas A. Vakoch, Albert A. Harrison"},{"key":"ISBN","value":"9781782383154"},{"key":"Topic","value":"Extraterrestrial life, SETI and society"}]',
  '["Edited collection on the search for alien intelligence","Covers what contact could mean for society"]',
  '["Deep read for serious space fans","Great for SETI and astrobiology curiosity"]',
  '["Academic in tone: not a light beginner book"]',
  'unknown', 'published',
  'Civilizations Beyond Earth: Extraterrestrial Life and Society (book)',
  'Book edited by Douglas A. Vakoch and Albert A. Harrison on alien life, SETI and human society. Check the latest price on Flipkart.',
  strftime('%Y-%m-%dT%H:%M:%fZ','now')
);
INSERT OR IGNORE INTO product_categories (product_id, category_id)
SELECT p.id, c.id FROM products p, categories c
WHERE p.slug = 'civilizations-beyond-earth-extraterrestrial-life-and-society' AND c.slug = 'books-education';
