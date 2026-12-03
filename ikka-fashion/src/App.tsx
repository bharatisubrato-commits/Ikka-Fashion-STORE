import { CartDrawer } from './components/CartDrawer.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { StoreProvider, useStore } from './context/StoreContext.tsx';
import { AccountPage } from './pages/AccountPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { AuthPage } from './pages/AuthPages.tsx';
import { CheckoutPage } from './pages/CheckoutPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { ProductDetailPage } from './pages/ProductDetailPage.tsx';
import { ShopPage } from './pages/ShopPage.tsx';
import { AboutPage, ContactFaqPage, NotFoundPage, PolicyPage } from './pages/StaticPages.tsx';
import { TrackOrderPage } from './pages/TrackOrderPage.tsx';

function StoreRouter() {
  const { currentPath, toast } = useStore();
  const pathname = currentPath.split('?')[0].replace(/\/+$/, '') || '/';

  const renderPage = () => {
    if (pathname === '/') return <HomePage />;
    if (pathname === '/shop') return <ShopPage />;
    if (pathname.startsWith('/product/')) {
      const slug = decodeURIComponent(pathname.slice('/product/'.length));
      return <ProductDetailPage slug={slug} />;
    }
    if (pathname === '/checkout') return <CheckoutPage />;
    if (pathname === '/login') return <AuthPage initialMode="login" />;
    if (pathname === '/register') return <AuthPage initialMode="register" />;
    if (pathname === '/forgot-password') return <AuthPage initialMode="forgot" />;
    if (pathname === '/account') return <AccountPage />;
    if (pathname === '/track') return <TrackOrderPage />;
    if (pathname === '/about') return <AboutPage />;
    if (pathname === '/contact') return <ContactFaqPage />;
    if (pathname.startsWith('/policies/')) {
      const type = pathname.slice('/policies/'.length);
      return <PolicyPage type={type} />;
    }
    if (pathname === '/admin') return <AdminPage />;
    return <NotFoundPage />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FCFBF9] text-[#1C191A]">
      <Header />
      <main className="flex-1">{renderPage()}</main>
      <Footer />
      <CartDrawer />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-18 md:bottom-6 right-4 z-50 px-4 py-3 rounded-xl shadow-lg text-xs sm:text-sm font-medium border ${
            toast.tone === 'error'
              ? 'bg-[#7D1E38] text-white border-[#9D2948]'
              : 'bg-[#1C191A] text-white border-white/10'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <StoreRouter />
      </StoreProvider>
    </ErrorBoundary>
  );
}
