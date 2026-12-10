// Generates migrations/0002_seed_reference_data.sql (categories, subcategories,
// affiliate networks, article categories, default settings and DRAFT guide templates).
// Run: node scripts/gen-seed-migration.mjs   (only needed if you change this data)
import { writeFileSync } from 'node:fs';

const slugify = (s) => s.toLowerCase().replace(/&/g, ' and ').replace(/[’'"]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const q = (v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);

const categories = [
  ['technology', 'Technology & Gadgets', 'cpu', 'Smartphones, laptops, audio, accessories and the latest gadgets.', ['Smartphones','Laptops','Tablets','Smartwatches','Fitness Bands','Wireless Earbuds','Headphones','Bluetooth Speakers','Power Banks','Chargers','Mobile Accessories','Keyboards','Gaming Mice','Monitors','SSDs','External Hard Drives','Wi-Fi Routers','Webcams','Projectors','Smart Glasses','Drones','Computer Accessories','Printers','Networking Equipment']],
  ['ai-tools', 'AI, Software & Digital Tools', 'sparkles', 'AI tools, creative software, hosting, security and online learning.', ['AI Writing Tools','AI Image Generators','AI Video Generators','AI Voice Generators','AI Research Tools','AI Productivity Tools','Video Editing Software','Photo Editing Software','Graphic Design Tools','Thumbnail Makers','Website Builders','Web Hosting','Domain Services','VPN Services','Password Managers','Cloud Storage','SEO Tools','Coding Platforms','Online Courses','Stock Footage','Stock Music','Productivity Software']],
  ['science-space', 'Science & Space', 'telescope', 'Telescopes, microscopes, STEM kits and space-inspired products.', ['Telescopes','Binoculars','Microscopes','Science Experiment Kits','Physics Kits','Chemistry Kits','Robotics Kits','Arduino Kits','Astronomy Books','Space Posters','Solar System Models','Planetarium Projectors','Star Maps','STEM Learning Kits','Science Toys','Educational Models','Scientific Instruments']],
  ['creator-equipment', 'Creator & Production Equipment', 'mic', 'Microphones, lights, cameras and gear for YouTubers and podcasters.', ['Microphones','Wireless Microphones','Studio Lights','Ring Lights','Tripods','Gimbals','Cameras','Camera Lenses','Teleprompters','Green Screens','Capture Cards','Podcast Equipment','Backdrops','Creator Desks','Recording Accessories','Video Editing Accessories','Audio Interfaces']],
  ['gaming', 'Gaming & Entertainment', 'gamepad-2', 'Consoles, gaming PCs, headsets, controllers and accessories.', ['Gaming Laptops','Gaming PCs','Gaming Consoles','Gaming Chairs','Gaming Keyboards','Gaming Headsets','Controllers','VR Headsets','Racing Wheels','Streaming Accessories','Games','Gaming Subscriptions','Gaming Monitors']],
  ['fitness', 'Fitness & Gym', 'dumbbell', 'Home gym equipment, supplements, trackers and recovery gear.', ['Dumbbells','Resistance Bands','Gym Gloves','Gym Belts','Gym Bags','Protein Supplements','Creatine','Shakers','Yoga Mats','Foam Rollers','Massage Guns','Smart Scales','Running Shoes','Sportswear','Fitness Trackers','Home Gym Equipment','Sports Accessories']],
  ['home-lifestyle', 'Home & Smart Lifestyle', 'house', 'Smart home devices, appliances, kitchen gadgets and workspace upgrades.', ['Smart Bulbs','Smart Plugs','Security Cameras','Air Purifiers','Water Purifiers','Vacuum Cleaners','Kitchen Gadgets','Coffee Machines','Mini Projectors','Desk Accessories','Ergonomic Chairs','Home Appliances','Cleaning Gadgets','Smart Home Devices','Home Decor','Storage Solutions']],
  ['books-education', 'Books & Education', 'book-open', 'Science, psychology and self-improvement books, puzzles and learning platforms.', ['Science Books','Psychology Books','Philosophy Books','Space Books','Mystery Books','Self-Improvement Books','Brain Puzzles','Rubik’s Cubes','Educational Subscriptions','Online Learning Platforms','Mathematics Books','Physics Books','History Books','General Knowledge Books']],
  ['fashion-personal-care', 'Fashion & Personal Care', 'watch', 'Watches, eyewear, shoes, bags, grooming and skincare.', ['Watches','Sunglasses','Shoes','Clothing','Bags','Grooming Products','Skincare','Personal Care Appliances','Fashion Accessories']],
  ['other', 'Other Categories', 'layout-grid', 'Travel, outdoors, car and bike accessories, toys, gifts and more.', ['Travel Accessories','Camping Equipment','Car Accessories','Motorcycle Accessories','Photography Accessories','Stationery','Toys','Board Games','Pet Accessories','Kitchen Products','Gifts','Office Accessories','Outdoor Equipment']],
];

const networks = [
  ['amazon-in', 'Amazon Associates India', 'https://affiliate-program.amazon.in/', 'amazon.in,www.amazon.in,amzn.to,amzn.in'],
  ['flipkart', 'Flipkart Affiliate', 'https://affiliate.flipkart.com/', 'flipkart.com,www.flipkart.com,dl.flipkart.com,fkrt.it,fkrt.co'],
  ['earnkaro', 'EarnKaro', 'https://earnkaro.com/', 'earnkaro.com,ekaro.in,fktr.in,ajiio.in'],
  ['cuelinks', 'Cuelinks', 'https://www.cuelinks.com/', 'linksredirect.com,clnk.in,cuelinks.com'],
  ['vcommission', 'vCommission', 'https://www.vcommission.com/', ''],
  ['direct-brand', 'Direct brand program', '', ''],
  ['other', 'Other network', '', ''],
];

const articleCats = ['Technology','AI','Science','Space','Gadgets','Gaming','Fitness','Creator Tools','Education','Lifestyle'];

const homeSections = [
  { id: 'featured', title: 'Featured picks', subtitle: 'Hand-picked by the Scientific World team', enabled: true, source: { kind: 'flag', value: 'featured' }, limit: 8 },
  { id: 'trending', title: 'Trending gadgets', subtitle: 'Products our readers are checking out', enabled: true, source: { kind: 'flag', value: 'trending' }, limit: 8 },
  { id: 'ai-tools', title: 'Best AI tools', subtitle: 'Writing, image, video, voice and research tools', enabled: true, source: { kind: 'category', value: 'ai-tools' }, limit: 8 },
  { id: 'creator', title: 'Creator equipment', subtitle: 'Microphones, lights, tripods and gimbals', enabled: true, source: { kind: 'category', value: 'creator-equipment' }, limit: 8 },
  { id: 'science', title: 'Science & space products', subtitle: 'Telescopes, microscopes and STEM kits', enabled: true, source: { kind: 'category', value: 'science-space' }, limit: 8 },
  { id: 'gaming', title: 'Gaming essentials', subtitle: 'Controllers, headsets and gaming gear', enabled: true, source: { kind: 'category', value: 'gaming' }, limit: 8 },
  { id: 'fitness', title: 'Fitness products', subtitle: 'Home gym, trackers and recovery', enabled: true, source: { kind: 'category', value: 'fitness' }, limit: 8 },
  { id: 'under-500', title: 'Best products under ₹500', subtitle: 'Verified prices only', enabled: true, source: { kind: 'price_max', value: '500' }, limit: 8 },
  { id: 'under-1000', title: 'Best products under ₹1,000', subtitle: 'Verified prices only', enabled: true, source: { kind: 'price_max', value: '1000' }, limit: 8 },
  { id: 'under-5000', title: 'Best products under ₹5,000', subtitle: 'Verified prices only', enabled: true, source: { kind: 'price_max', value: '5000' }, limit: 8 },
  { id: 'guides', title: 'Latest buying guides', subtitle: 'Honest, research-based recommendations', enabled: true, source: { kind: 'articles', value: 'guide' }, limit: 3 },
  { id: 'articles', title: 'Featured articles', subtitle: 'Science, technology and discovery', enabled: true, source: { kind: 'articles', value: 'blog' }, limit: 3 },
];

const settings = {
  site_title: 'SCIENTIFIC WORLD',
  site_tagline: 'Explore. Discover. Upgrade.',
  site_description: 'Discover gadgets, AI tools, science & space products and creator equipment, compared honestly for India with prices in ₹.',
  site_url: '',
  logo_url: '',
  default_og_image: '/og-image.png',
  social_links: JSON.stringify({ youtube: '', instagram: '', x: '', facebook: '', telegram: '' }),
  home_sections: JSON.stringify(homeSections),
  hero_title: 'Explore. Discover. Upgrade.',
  hero_subtitle: 'Gadgets, AI tools, science kits and creator gear — handpicked, compared honestly, with prices in ₹ and the date we last checked them.',
  footer_text: 'Science, technology and smart products, explored and compared for India.',
  affiliate_disclosure: 'Scientific World is reader-supported. Some links on this site are affiliate links: if you buy through them we may earn a commission from qualifying purchases, at no extra cost to you. This never changes the price you pay. Prices and availability are set by the retailer and may change; always check the retailer\'s site before you buy.',
  contact_email: '',
  contact_phone: '',
  contact_address: '',
  google_site_verification: '',
  newsletter_url: '',
  about_text: '',
};

const guides = [
  ['best-gadgets-under-1000', 'Best gadgets under ₹1,000', 'Gadgets'],
  ['best-ai-tools-for-creators', 'Best AI tools for creators', 'AI'],
  ['best-microphones-for-youtube', 'Best microphones for YouTube', 'Creator Tools'],
  ['best-budget-laptops-for-editing', 'Best budget laptops for video editing', 'Technology'],
  ['best-telescopes-for-beginners', 'Best telescopes for beginners', 'Space'],
  ['useful-science-products', 'Useful science products for curious minds', 'Science'],
  ['best-creator-equipment', 'Best creator equipment for starting a channel', 'Creator Tools'],
];
const guideTemplate = (title) => `> **DRAFT TEMPLATE — not published.** Replace every bracketed note with your own research before publishing. Do not publish recommendations you have not verified.

## Who this guide is for

[Describe the reader and their budget.]

## How we chose

[Explain your criteria: what you tested, compared or researched, and your sources.]

## Our picks

[Link real products you have added in the admin panel using the "Products in this article" field. Each product will appear as a card with an honest "Check price" button.]

### [Product name]

- **Best for:** [use case]
- **Why we like it:** [your own words]
- **Keep in mind:** [honest limitation]

## What to look for when buying

[Key specifications explained in plain language.]

## FAQ

**[Question]**
[Answer]

---

*${title} — prices change often. Always check the latest price on the retailer's site.*`;

let sql = '-- Reference data: categories, networks, settings and DRAFT guide templates.\n-- Generated by scripts/gen-seed-migration.mjs. Contains NO products.\n\n';
categories.forEach(([slug, name, icon, desc, subs], i) => {
  sql += `INSERT INTO categories (slug, name, icon, description, sort_order) VALUES (${q(slug)}, ${q(name)}, ${q(icon)}, ${q(desc)}, ${(i + 1) * 10});\n`;
  subs.forEach((s, j) => {
    sql += `INSERT INTO subcategories (category_id, slug, name, sort_order) VALUES ((SELECT id FROM categories WHERE slug = ${q(slug)}), ${q(slugify(s))}, ${q(s)}, ${(j + 1) * 10});\n`;
  });
});
sql += '\n';
networks.forEach(([slug, name, url, domains], i) => {
  sql += `INSERT INTO affiliate_networks (slug, name, website_url, allowed_domains, sort_order) VALUES (${q(slug)}, ${q(name)}, ${q(url)}, ${q(domains)}, ${(i + 1) * 10});\n`;
});
sql += '\n';
articleCats.forEach((n, i) => { sql += `INSERT INTO article_categories (slug, name, sort_order) VALUES (${q(slugify(n))}, ${q(n)}, ${(i + 1) * 10});\n`; });
sql += '\n';
for (const [k, v] of Object.entries(settings)) sql += `INSERT INTO site_settings (key, value) VALUES (${q(k)}, ${q(v)});\n`;
sql += '\n';
guides.forEach(([slug, title, cat]) => {
  sql += `INSERT INTO articles (slug, type, title, excerpt, content, article_category_id, status) VALUES (${q(slug)}, 'guide', ${q(title)}, ${q('[Draft template] Write a one-sentence summary of this guide.')}, ${q(guideTemplate(title))}, (SELECT id FROM article_categories WHERE slug = ${q(slugify(cat))}), 'draft');\n`;
});
writeFileSync(new URL('../migrations/0002_seed_reference_data.sql', import.meta.url), sql);
console.log('wrote migrations/0002_seed_reference_data.sql', categories.reduce((a, c) => a + c[4].length, 0), 'subcategories');
