import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useMeta } from '../lib/meta';
import { useSettings } from '../lib/settings';
import { renderMarkdown } from '../../shared/markdown';
import { Breadcrumbs, PageHeader } from '../components/ui';

const UPDATED = '10 December 2026';

function Doc({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  useMeta(title, intro);
  return (
    <>
      <PageHeader title={title} subtitle={intro}><Breadcrumbs items={[{ label: title }]} /></PageHeader>
      <div className="container-sw max-w-3xl py-10"><div className="prose-sw">{children}</div></div>
    </>
  );
}

export function About() {
  const s = useSettings();
  return (
    <Doc title="About Scientific World" intro="Explore. Discover. Upgrade.">
      {s.about_text ? <div dangerouslySetInnerHTML={{ __html: renderMarkdown(s.about_text) }} /> : (
        <>
          <p>Scientific World is a science, technology, mystery and education brand. This website is our product discovery platform: a place to explore gadgets, AI tools, science and space products, creator equipment and much more — with an Indian audience and prices in ₹ in mind.</p>
          <h2>What we do</h2>
          <ul>
            <li>Research and list products we think are genuinely useful or interesting.</li>
            <li>Write buying guides and comparisons in plain language.</li>
            <li>Show prices with the date we last checked them, and never invent prices, ratings or reviews.</li>
          </ul>
          <h2>How we make money</h2>
          <p>Some links on this site are affiliate links. If you buy through one, we may earn a small commission from the retailer at no extra cost to you. Read our <Link to="/affiliate-disclosure">affiliate disclosure</Link> for details.</p>
          <h2>Get in touch</h2>
          <p>Spotted a mistake or have a suggestion? <Link to="/contact">Contact us</Link>.</p>
        </>
      )}
    </Doc>
  );
}

export function AffiliateDisclosure() {
  const s = useSettings();
  return (
    <Doc title="Affiliate disclosure" intro="How Scientific World earns money, in plain language.">
      <p>{s.affiliate_disclosure}</p>
      <h2>What this means for you</h2>
      <ul>
        <li>When you click a “Check price” button, you go to a retailer such as Amazon.in or Flipkart through a tracking link. We may earn a commission if you make a qualifying purchase.</li>
        <li>You never pay more because you used our link.</li>
        <li>A click does not guarantee that we earn anything; commissions depend on each retailer’s and network’s rules.</li>
        <li>Scientific World is not owned by, operated by or officially associated with any retailer. Retailer names and trademarks belong to their owners.</li>
        <li>Unless a page clearly says “sponsored”, no brand has paid for a product to be listed or recommended.</li>
      </ul>
      <h2>Programs we may participate in</h2>
      <p>These may include Amazon Associates (India), Flipkart Affiliate, EarnKaro, Cuelinks, vCommission and direct brand programs. Participation can change over time.</p>
      <p><em>Last updated {UPDATED}.</em></p>
    </Doc>
  );
}

export function Privacy() {
  const s = useSettings();
  return (
    <Doc title="Privacy policy" intro="We collect as little information as possible.">
      <p><em>Last updated {UPDATED}.</em></p>
      <h2>Information we collect</h2>
      <ul>
        <li><strong>Affiliate link clicks.</strong> When you click a “Check price” link we record which product was clicked, its category and affiliate network, the time, and the page on our site you clicked from. We do <strong>not</strong> store your IP address, browser details or any identifier that links clicks to you.</li>
        <li><strong>Contact form.</strong> If you send us a message we store your name, email address and message so that we can read and reply to it.</li>
        <li><strong>Security logs.</strong> To prevent abuse (for example repeated login attempts or spam), we keep short-lived records containing a one-way, salted hash of the IP address. These are deleted automatically within about two days.</li>
      </ul>
      <h2>Information stored on your device</h2>
      <p>Your wishlist, comparison list and recently viewed products are stored in your browser’s local storage. They never leave your device and you can clear them at any time by clearing your browser data. We do not use advertising or tracking cookies. The admin area uses a single essential session cookie for signed-in administrators only.</p>
      <h2>Third parties</h2>
      <p>When you follow an affiliate link, you leave Scientific World and the retailer’s own privacy policy applies. Retailers and affiliate networks may use cookies to attribute your purchase. Our site is hosted on Cloudflare, which processes technical request data to deliver and protect the website.</p>
      <h2>Your rights</h2>
      <p>You can ask us to access or delete a contact-form message you sent. Please <Link to="/contact">contact us</Link>{s.contact_email ? <> or email <a href={`mailto:${s.contact_email}`}>{s.contact_email}</a></> : null}.</p>
      <h2>Changes</h2>
      <p>We may update this policy. The date at the top shows the latest version.</p>
    </Doc>
  );
}

export function Terms() {
  return (
    <Doc title="Terms and conditions" intro="The rules for using Scientific World.">
      <p><em>Last updated {UPDATED}.</em></p>
      <h2>Using this website</h2>
      <p>By using Scientific World you agree to these terms. The site is provided for general information and product discovery. Do not misuse the site, attempt to break its security, or scrape it in a way that harms its operation.</p>
      <h2>Product information</h2>
      <p>We try to keep information accurate, but prices, availability, specifications and offers are set by retailers and can change at any time. Always check the final details on the retailer’s website before buying. Purchases are made with the retailer, not with Scientific World.</p>
      <h2>Content</h2>
      <p>Text, design and the Scientific World logo belong to Scientific World. Product names, images and trademarks belong to their respective owners.</p>
      <h2>Links to other websites</h2>
      <p>We link to third-party websites, including retailers through affiliate links. We are not responsible for their content, products, delivery or policies.</p>
      <h2>Limitation of liability</h2>
      <p>To the extent permitted by law, Scientific World is not liable for losses arising from the use of this website or from purchases made on third-party websites.</p>
      <h2>Governing law</h2>
      <p>These terms are governed by the laws of India.</p>
    </Doc>
  );
}

export function Disclaimer() {
  return (
    <Doc title="Disclaimer" intro="Important information about the content on this site.">
      <ul>
        <li><strong>Prices and availability</strong> are shown as they were when we last checked (the date is shown next to each price). They may have changed since.</li>
        <li><strong>Ratings</strong> are only shown when we can name their source. We do not publish invented reviews or ratings.</li>
        <li><strong>Recommendations</strong> are our honest opinion based on research. They are not professional, medical, financial or safety advice. For supplements and fitness products, consult a qualified professional.</li>
        <li><strong>Affiliate links:</strong> we may earn a commission from qualifying purchases. See our <Link to="/affiliate-disclosure">affiliate disclosure</Link>.</li>
        <li><strong>No official association:</strong> Scientific World is independent and is not affiliated with Amazon, Flipkart or any other retailer or brand unless clearly stated.</li>
      </ul>
    </Doc>
  );
}
