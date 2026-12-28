import { useSearchParams } from 'react-router';
import { useMeta } from '../lib/meta';
import { Breadcrumbs, PageHeader } from '../components/ui';
import { ProductBrowser } from '../components/ProductBrowser';

const CONFIG: Record<string, { title: string; subtitle: string; flag?: string; sort?: string; empty?: string }> = {
  products: { title: 'All products', subtitle: 'Browse everything on Scientific World. Filter by price, brand and merchant.' },
  deals: { title: 'Best deals', subtitle: 'Deals we have checked ourselves. Prices change quickly — always confirm on the retailer’s site.', flag: 'best_deal', empty: 'No deals right now. We only list deals we have verified.' },
  trending: { title: 'Trending products', subtitle: 'What Scientific World readers are checking out.', flag: 'trending', sort: 'popular' },
  latest: { title: 'Latest products', subtitle: 'The newest additions to Scientific World.', sort: 'newest' },
  'editors-choice': { title: 'Editor’s choice', subtitle: 'Products our team recommends after research and comparison.', flag: 'editors_choice', sort: 'featured' },
  search: { title: 'Search', subtitle: '', sort: 'relevance' },
};

export default function Listing({ kind }: { kind: keyof typeof CONFIG }) {
  const c = CONFIG[kind];
  const [sp] = useSearchParams();
  const q = sp.get('q') || '';
  const flag = kind === 'products' ? sp.get('flag') || undefined : c.flag;
  const title = kind === 'search' ? (q ? `Results for “${q}”` : 'Search products') : c.title;
  useMeta(title, c.subtitle);
  return (
    <>
      <PageHeader title={title} subtitle={kind === 'search' ? 'Search across all products, brands and categories.' : c.subtitle}>
        <Breadcrumbs items={[{ label: kind === 'search' ? 'Search' : c.title }]} />
      </PageHeader>
      <div className="container-sw py-8">
        <ProductBrowser key={kind} flag={flag} defaultSort={c.sort} emptyMessage={c.empty} showSearch={kind === 'search'} />
      </div>
    </>
  );
}
