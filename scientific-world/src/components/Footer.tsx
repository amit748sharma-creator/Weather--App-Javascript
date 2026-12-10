import { Link } from 'react-router';
import { LogoMark } from './Logo';
import { useSettings } from '../lib/settings';

const COLS = [
  { title: 'Explore', links: [['Categories', '/categories'], ['All products', '/products'], ['Best deals', '/deals'], ['Trending', '/trending'], ['Latest', '/latest'], ['Editor’s choice', '/editors-choice']] },
  { title: 'Read', links: [['Buying guides', '/guides'], ['Reviews', '/reviews'], ['Blog', '/blog'], ['Compare products', '/compare'], ['Wishlist', '/wishlist']] },
  { title: 'Company', links: [['About us', '/about'], ['Contact', '/contact'], ['Affiliate disclosure', '/affiliate-disclosure'], ['Privacy policy', '/privacy-policy'], ['Terms', '/terms'], ['Disclaimer', '/disclaimer']] },
];

export function Footer() {
  const s = useSettings();
  const socials = Object.entries(s.social_links || {}).filter(([, u]) => typeof u === 'string' && u.startsWith('https://'));
  return (
    <footer className="border-t border-ink-800 bg-ink-950 text-slate-300">
      <div className="container-sw grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Link to="/" className="inline-flex items-center gap-2.5 text-white" aria-label="Scientific World home">
            {s.logo_url ? <img src={s.logo_url} alt="" className="h-8 w-8 rounded-lg" /> : <LogoMark size={32} />}
            <span className="font-display font-bold tracking-[0.08em]">SCIENTIFIC WORLD</span>
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-400">{s.footer_text || 'Science, technology and smart products, explored and compared for India.'}</p>
          {socials.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {socials.map(([name, url]) => (
                <li key={name}><a href={url} target="_blank" rel="noopener noreferrer me" className="chip border-ink-700 py-1.5 capitalize text-slate-300 hover:border-cyan-glow hover:text-white">{name}</a></li>
              ))}
            </ul>
          )}
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-white">{c.title}</h2>
            <ul className="mt-3 space-y-1">
              {c.links.map(([label, to]) => <li key={to}><Link to={to} className="inline-block py-1 text-sm text-slate-400 hover:text-cyan-glow">{label}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-ink-800">
        <div className="container-sw flex flex-col gap-2 py-5 text-xs text-slate-500 sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} Scientific World. Not affiliated with or endorsed by any retailer. Prices in ₹ (INR).</p>
          <p>We may earn a commission from qualifying purchases. <Link to="/affiliate-disclosure" className="underline hover:text-slate-300">Learn more</Link></p>
        </div>
      </div>
    </footer>
  );
}
