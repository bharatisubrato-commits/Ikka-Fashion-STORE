import { Home, Package, Search, ShoppingBag, Store, User, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useStore } from '../context/StoreContext.tsx';

export function Header() {
  const {
    cartCount,
    setCartOpen,
    navigate,
    currentPath,
    user,
    searchQuery,
    setSearchQuery,
  } = useStore();
  const [searchOpen, setSearchOpen] = useState(false);

  const pathname = currentPath.split('?')[0];

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    navigate(`/shop${searchQuery.trim() ? `?q=${encodeURIComponent(searchQuery.trim())}` : ''}`);
  };

  const isCategoryRoute = pathname === '/shop' && currentPath.includes('category=');
  const isSareesRoute = pathname === '/shop' && currentPath.includes('Handloom');
  const isBeautyRoute =
    pathname === '/shop' &&
    (currentPath.includes('Beauty') ||
      currentPath.includes('Botanical') ||
      currentPath.includes('Clean'));

  const navLinkClass = (active: boolean) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b ${
      active
        ? 'text-[#9D2948] border-[#9D2948]'
        : 'text-[#3F393B] border-transparent hover:text-[#1C191A] hover:border-[#1C191A]/30'
    }`;

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#FCFBF9]/95 backdrop-blur-md border-b border-[#E9E0DA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="font-display text-xl md:text-2xl font-semibold tracking-tight text-[#1C191A] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#9D2948] rounded"
          >
            Ikka Fashion
          </button>

          {/* Zone 2: Concise single-line navigation */}
          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-7">
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className={navLinkClass(pathname === '/shop' && !isCategoryRoute)}
            >
              Shop All
            </button>
            <button
              type="button"
              onClick={() => navigate('/shop?category=Handloom+Sarees')}
              className={navLinkClass(isSareesRoute)}
            >
              Sarees
            </button>
            <button
              type="button"
              onClick={() => navigate('/shop?category=Beauty')}
              className={navLinkClass(isBeautyRoute)}
            >
              Beauty
            </button>
            <button type="button" onClick={() => navigate('/track')} className={navLinkClass(pathname === '/track')}>
              Track Order
            </button>
            <button type="button" onClick={() => navigate('/about')} className={navLinkClass(pathname === '/about')}>
              About
            </button>
          </nav>

          {/* Zone 3: Search, Account & Primary Bag Action */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search catalog"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#3F393B] hover:text-[#9D2948] transition-colors rounded-lg focus-visible:outline-2 focus-visible:outline-[#9D2948]"
            >
              {searchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => navigate(user ? '/account' : '/login')}
              aria-label={user ? 'My Account' : 'Sign In'}
              className="hidden sm:flex min-h-[44px] px-2.5 items-center gap-1.5 text-sm font-medium text-[#3F393B] hover:text-[#9D2948] whitespace-nowrap shrink-0 transition-colors rounded-lg focus-visible:outline-2 focus-visible:outline-[#9D2948]"
            >
              <User className="w-4 h-4" />
              <span>{user ? user.name.split(' ')[0] : 'Sign In'}</span>
            </button>

            {user?.role === 'admin' && (
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="hidden lg:inline-flex min-h-[44px] px-3 items-center text-xs font-semibold tracking-wide text-[#9D2948] hover:text-[#7D1E38] whitespace-nowrap shrink-0"
              >
                Admin
              </button>
            )}

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open shopping bag with ${cartCount} items`}
              className="min-h-[40px] px-4 py-2 bg-[#1C191A] hover:bg-[#9D2948] text-white text-xs sm:text-sm font-medium rounded-lg inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#9D2948]"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">Bag ({cartCount})</span>
            </button>
          </div>
        </div>

        {/* Expandable Search Drawer */}
        {searchOpen && (
          <div className="border-t border-[#E9E0DA] bg-[#FCFBF9] px-4 py-3">
            <form onSubmit={handleSearchSubmit} className="max-w-3xl mx-auto flex items-center gap-2">
              <Search className="w-4 h-4 text-[#5C5356] shrink-0" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Chanderi kurtas, organza sarees, saffron serum..."
                autoFocus
                className="w-full bg-transparent text-sm text-[#1C191A] placeholder:text-[#8E8285] focus:outline-none py-1.5"
              />
              <button
                type="submit"
                className="px-4 py-1.5 bg-[#9D2948] text-white text-xs font-medium rounded-md whitespace-nowrap shrink-0 hover:bg-[#7D1E38] transition-colors"
              >
                Search
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Mobile Ergonomic Thumb Navigation (compact 56px) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#FCFBF9]/95 backdrop-blur-md border-t border-[#E9E0DA] grid grid-cols-4 items-center"
      >
        {[
          { path: '/', label: 'Home', Icon: Home },
          { path: '/shop', label: 'Shop', Icon: Store },
          { path: '/track', label: 'Track', Icon: Package },
          { path: user ? '/account' : '/login', label: user ? 'Account' : 'Sign In', Icon: User },
        ].map(({ path, label, Icon }) => {
          const active = pathname === path;
          return (
            <button
              key={path}
              type="button"
              onClick={() => navigate(path)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? 'text-[#9D2948]' : 'text-[#5C5356]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium tracking-tight">{label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
