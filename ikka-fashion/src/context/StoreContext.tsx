import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { INITIAL_PRODUCTS } from '../data/catalog.ts';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { syncFirebaseUserProfile } from '../lib/firestoreSync.ts';
import type { AuthUser, CartItem, Product } from '../types/shop.ts';

const CART_KEY = 'ikka_cart_v1';
const WISHLIST_KEY = 'ikka_wishlist_v1';

interface ToastState {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'error';
}

interface StoreContextValue {
  products: Product[];
  productsLoading: boolean;
  refreshProducts: () => Promise<void>;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  isCartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (item: CartItem) => void;
  updateCartQty: (productId: string, size: string, color: string, qty: number) => void;
  removeFromCart: (productId: string, size: string, color: string) => void;
  clearCart: () => void;
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
  user: AuthUser | null;
  authToken: string | null;
  authLoading: boolean;
  setSession: (user: AuthUser | null, token: string | null) => void;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  currentPath: string;
  navigate: (to: string) => void;
  toast: ToastState | null;
  showToast: (message: string, tone?: 'info' | 'success' | 'error') => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function readLocalStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [productsLoading, setProductsLoading] = useState<boolean>(true);
  const [cart, setCart] = useState<CartItem[]>(() => readLocalStorage<CartItem[]>(CART_KEY, []));
  const [wishlist, setWishlist] = useState<string[]>(() =>
    readLocalStorage<string[]>(WISHLIST_KEY, [])
  );
  const [isCartOpen, setCartOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [currentPath, setCurrentPath] = useState<string>(
    () => window.location.pathname + window.location.search
  );
  const [toast, setToast] = useState<ToastState | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const showToast = useCallback(
    (message: string, tone: 'info' | 'success' | 'error' = 'info') => {
      const id = Date.now();
      setToast({ id, message, tone });
      window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3600);
    },
    []
  );

  const navigate = useCallback((to: string) => {
    if (window.location.pathname + window.location.search !== to) {
      window.history.pushState({}, '', to);
    }
    setCurrentPath(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => {
      setCurrentPath(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const refreshProducts = useCallback(async () => {
    setProductsLoading(true);
    try {
      const res = await fetch('/api/products');
      if (res.ok) {
        const data = (await res.json()) as { products?: Product[] };
        if (Array.isArray(data.products) && data.products.length > 0) {
          setProducts(data.products);
        }
      }
    } catch {
      // Keep initial catalog on network hiccup
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProducts();
  }, [refreshProducts]);

  // Restore cookie session & listen to Firebase Auth state
  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { user: null }))
      .then((data: { user: AuthUser | null }) => {
        if (active && data.user) {
          setUser(data.user);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          const res = await fetch('/api/auth/firebase-sync', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${idToken}`,
              'X-Requested-With': 'IkkaWeb',
            },
            credentials: 'include',
          });
          if (res.ok && active) {
            const data = (await res.json()) as { user: AuthUser; token: string };
            setUser(data.user);
            setAuthToken(data.token);
            void syncFirebaseUserProfile(fbUser.uid, data.user.name, data.user.email).catch(
              () => {}
            );
          }
        } catch {
          // Ignore sync failure if offline
        }
      }
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Persist cart & wishlist to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore quota error
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore quota error
    }
  }, [wishlist]);

  const setSession = useCallback((nextUser: AuthUser | null, token: string | null) => {
    setUser(nextUser);
    setAuthToken(token);
  }, []);

  const loginWithGoogle = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();
      const res = await fetch('/api/auth/firebase-sync', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'X-Requested-With': 'IkkaWeb',
        },
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Unable to complete sign-in');
      const data = (await res.json()) as { user: AuthUser; token: string };
      setUser(data.user);
      setAuthToken(data.token);
      await syncFirebaseUserProfile(cred.user.uid, data.user.name, data.user.email).catch(() => {});
      showToast(`Welcome back, ${data.user.name}`, 'success');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Google sign-in was cancelled',
        'error'
      );
    }
  }, [showToast]);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'X-Requested-With': 'IkkaWeb' },
        credentials: 'include',
      });
      if (auth.currentUser) {
        await signOut(auth);
      }
    } catch {
      // continue local cleanup
    }
    setUser(null);
    setAuthToken(null);
    showToast('Signed out safely', 'info');
  }, [showToast]);

  const addToCart = useCallback(
    (item: CartItem) => {
      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === item.productId && i.size === item.size && i.color === item.color
        );
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            quantity: Math.min(10, updated[idx].quantity + item.quantity),
          };
          return updated;
        }
        return [...prev, item];
      });
      setCartOpen(true);
      showToast(`Added ${item.name} to bag`, 'success');
    },
    [showToast]
  );

  const updateCartQty = useCallback(
    (productId: string, size: string, color: string, qty: number) => {
      if (qty <= 0) {
        setCart((prev) =>
          prev.filter(
            (i) => !(i.productId === productId && i.size === size && i.color === color)
          )
        );
        return;
      }
      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId && i.size === size && i.color === color
            ? { ...i, quantity: Math.min(10, qty) }
            : i
        )
      );
    },
    []
  );

  const removeFromCart = useCallback((productId: string, size: string, color: string) => {
    setCart((prev) =>
      prev.filter((i) => !(i.productId === productId && i.size === size && i.color === color))
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
        showToast(exists ? 'Removed from wishlist' : 'Saved to wishlist', 'info');
        return next;
      });
    },
    [showToast]
  );

  const isWishlisted = useCallback(
    (productId: string) => wishlist.includes(productId),
    [wishlist]
  );

  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((sum, i) => sum + i.price * i.quantity, 0),
    [cart]
  );

  const value: StoreContextValue = {
    products,
    productsLoading,
    refreshProducts,
    cart,
    cartCount,
    cartSubtotal,
    isCartOpen,
    setCartOpen,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    wishlist,
    toggleWishlist,
    isWishlisted,
    user,
    authToken,
    authLoading,
    setSession,
    loginWithGoogle,
    logout,
    currentPath,
    navigate,
    toast,
    showToast,
    searchQuery,
    setSearchQuery,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
