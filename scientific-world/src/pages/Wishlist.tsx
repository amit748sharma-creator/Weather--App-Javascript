import { Link } from 'react-router';
import { Heart } from 'lucide-react';
import type { ProductSummary } from '../../shared/types';
import { useApi } from '../lib/useApi';
import { useMeta } from '../lib/meta';
import { useIds, wishlist } from '../lib/store';
import { Breadcrumbs, EmptyState, ErrorState, GridSkeleton, PageHeader } from '../components/ui';
import { ProductGrid } from '../components/ProductCard';

export default function Wishlist() {
  useMeta('Your wishlist');
  const ids = useIds('sw_wishlist');
  const shown = ids.slice(0, 48);
  const { data, error, loading, reload } = useApi<{ items: ProductSummary[] }>(shown.length ? `/api/products?ids=${shown.join(',')}&limit=48` : null);
  const ordered = data ? shown.map((id) => data.items.find((p) => p.id === id)).filter((p): p is ProductSummary => !!p) : [];
  return (
    <>
      <PageHeader title="Your wishlist" subtitle="Saved on this device only — no account needed. Clearing your browser data will clear this list.">
        <Breadcrumbs items={[{ label: 'Wishlist' }]} />
      </PageHeader>
      <div className="container-sw py-8">
        {ids.length === 0 && <EmptyState icon={<Heart className="h-7 w-7" />} title="Your wishlist is empty" message="Tap the heart on any product to save it here." action={<Link to="/products" className="btn-primary">Browse products</Link>} />}
        {loading && <GridSkeleton count={4} />}
        {error && <ErrorState message={error.message} onRetry={reload} />}
        {ordered.length > 0 && (
          <>
            <div className="mb-4 flex justify-end"><button type="button" className="btn-outline" onClick={() => wishlist.clear()}>Clear wishlist</button></div>
            <ProductGrid products={ordered} />
          </>
        )}
        {data && ids.length > 0 && ordered.length === 0 && <EmptyState title="Saved products are no longer available" message="They may have been removed." action={<button className="btn-outline" onClick={() => wishlist.clear()}>Clear list</button>} />}
      </div>
    </>
  );
}
