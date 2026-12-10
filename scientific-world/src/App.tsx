import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { SettingsProvider } from './lib/settings';
import Home from './pages/Home';

const Categories = lazy(() => import('./pages/Categories'));
const CategoryPage = lazy(() => import('./pages/CategoryPage'));
const Listing = lazy(() => import('./pages/Listing'));
const ProductPage = lazy(() => import('./pages/ProductPage'));
const Compare = lazy(() => import('./pages/Compare'));
const Wishlist = lazy(() => import('./pages/Wishlist'));
const Articles = lazy(() => import('./pages/Articles'));
const ArticlePage = lazy(() => import('./pages/ArticlePage'));
const Contact = lazy(() => import('./pages/Contact'));
const NotFound = lazy(() => import('./pages/NotFound'));
const About = lazy(() => import('./pages/Static').then((m) => ({ default: m.About })));
const Privacy = lazy(() => import('./pages/Static').then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import('./pages/Static').then((m) => ({ default: m.Terms })));
const AffiliateDisclosure = lazy(() => import('./pages/Static').then((m) => ({ default: m.AffiliateDisclosure })));
const Disclaimer = lazy(() => import('./pages/Static').then((m) => ({ default: m.Disclaimer })));
const AdminApp = lazy(() => import('./admin/AdminApp'));

function Loading() {
  return <div className="container-sw py-16" aria-busy="true"><div className="skeleton mx-auto h-8 w-48" /></div>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/admin/*" element={<AdminApp />} />
          <Route element={<SettingsProvider><Layout /></SettingsProvider>}>
            <Route index element={<Home />} />
            <Route path="categories" element={<Categories />} />
            <Route path="categories/:slug" element={<CategoryPage />} />
            <Route path="categories/:slug/:sub" element={<CategoryPage />} />
            <Route path="products" element={<Listing kind="products" />} />
            <Route path="products/:slug" element={<ProductPage />} />
            <Route path="deals" element={<Listing kind="deals" />} />
            <Route path="trending" element={<Listing kind="trending" />} />
            <Route path="latest" element={<Listing kind="latest" />} />
            <Route path="editors-choice" element={<Listing kind="editors-choice" />} />
            <Route path="search" element={<Listing kind="search" />} />
            <Route path="compare" element={<Compare />} />
            <Route path="wishlist" element={<Wishlist />} />
            <Route path="guides" element={<Articles type="guide" />} />
            <Route path="guides/:slug" element={<ArticlePage type="guide" />} />
            <Route path="reviews" element={<Articles type="review" />} />
            <Route path="reviews/:slug" element={<ArticlePage type="review" />} />
            <Route path="blog" element={<Articles type="blog" />} />
            <Route path="blog/:slug" element={<ArticlePage type="blog" />} />
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />
            <Route path="privacy-policy" element={<Privacy />} />
            <Route path="terms" element={<Terms />} />
            <Route path="affiliate-disclosure" element={<AffiliateDisclosure />} />
            <Route path="disclaimer" element={<Disclaimer />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
