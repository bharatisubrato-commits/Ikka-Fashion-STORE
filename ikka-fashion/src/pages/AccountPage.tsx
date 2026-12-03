import { Heart, LogOut, MapPin, Package, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Breadcrumbs } from '../components/Breadcrumbs.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { fetchUserOrdersFromFirestore } from '../lib/firestoreSync.ts';
import { formatInr, usePageSeo } from '../lib/seo.ts';
import type { Address, Order } from '../types/shop.ts';

export function AccountPage() {
  const { user, authToken, logout, wishlist, products, navigate, showToast, setSession } = useStore();
  const [tab, setTab] = useState<'orders' | 'wishlist' | 'addresses'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  const [newAddress, setNewAddress] = useState({
    label: 'Home',
    fullName: user?.name || '',
    phone: user?.phone || '',
    line1: '',
    city: 'Durgapur',
    state: 'West Bengal',
    pincode: '713217',
  });

  usePageSeo({
    title: 'My Account — Orders, Wishlist & Addresses | Ikka Fashion',
    description: 'View your Ikka Fashion order history, saved wishlist pieces, and delivery addresses.',
  });

  useEffect(() => {
    if (!user) return;
    setLoadingOrders(true);
    const headers: Record<string, string> = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;

    Promise.all([
      fetch('/api/orders/mine', { headers, credentials: 'include' })
        .then((r) => (r.ok ? r.json() : { orders: [] }))
        .catch(() => ({ orders: [] })),
      fetchUserOrdersFromFirestore(user.uid).catch(() => []),
    ])
      .then(([apiRes, fsOrders]) => {
        const merged = new Map<string, Order>();
        for (const o of [...(apiRes.orders || []), ...fsOrders]) {
          merged.set(o.orderNumber, o);
        }
        setOrders(Array.from(merged.values()));
      })
      .finally(() => setLoadingOrders(false));
  }, [user, authToken]);

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl text-[#1C191A]">Sign in to view your account</h1>
        <p className="text-sm text-[#5C5356]">
          Access past orders, saved Durgapur &amp; pan-India addresses, and your curated wishlist.
        </p>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="px-6 py-2.5 bg-[#9D2948] text-white text-sm font-medium rounded-lg"
        >
          Sign In
        </button>
      </div>
    );
  }

  const savedProducts = products.filter((p) => wishlist.includes(p.id));

  const handleSaveAddress = async (e: FormEvent) => {
    e.preventDefault();
    const addr: Address = { id: `addr_${Date.now()}`, ...newAddress };
    const updatedAddresses = [...(user.addresses || []), addr];
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'IkkaWeb',
    };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    try {
      const res = await fetch('/api/account/profile', {
        method: 'PUT',
        headers,
        credentials: 'include',
        body: JSON.stringify({ addresses: updatedAddresses }),
      });
      if (res.ok) {
        const data = await res.json();
        setSession(data.user, authToken);
      } else {
        setSession({ ...user, addresses: updatedAddresses }, authToken);
      }
      setNewAddress((prev) => ({ ...prev, line1: '' }));
      showToast('Address saved to your profile', 'success');
    } catch {
      showToast('Could not save address', 'error');
    }
  };

  const removeAddress = async (id: string) => {
    const updatedAddresses = (user.addresses || []).filter((a) => a.id !== id);
    setSession({ ...user, addresses: updatedAddresses }, authToken);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'IkkaWeb',
    };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    await fetch('/api/account/profile', {
      method: 'PUT',
      headers,
      credentials: 'include',
      body: JSON.stringify({ addresses: updatedAddresses }),
    }).catch(() => {});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'My Account' }]} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 border-b border-[#E9E0DA]">
        <div>
          <h1 className="font-display text-3xl text-[#1C191A]">{user.name}</h1>
          <p className="text-sm text-[#5C5356] mt-0.5">
            {user.email} · {user.role === 'admin' ? 'Studio Admin' : 'Patron'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="px-4 py-2 bg-[#1C191A] text-white text-xs font-medium rounded-lg hover:bg-[#9D2948] transition-colors"
            >
              Open Admin Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={() => void logout().then(() => navigate('/'))}
            className="px-4 py-2 border border-[#DDD1C7] text-[#3F393B] text-xs font-medium rounded-lg inline-flex items-center gap-1.5 hover:border-[#9D2948]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 py-6">
        {[
          { id: 'orders' as const, label: `Orders (${orders.length})`, Icon: Package },
          { id: 'wishlist' as const, label: `Wishlist (${savedProducts.length})`, Icon: Heart },
          { id: 'addresses' as const, label: `Addresses (${user.addresses?.length || 0})`, Icon: MapPin },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              tab === id ? 'bg-[#9D2948] text-white' : 'bg-[#F1EAE4] text-[#3F393B] hover:bg-[#E7DDD4]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {tab === 'orders' && (
        <div className="space-y-4">
          {loadingOrders ? (
            <div className="h-32 bg-[#F6F1EC] rounded-xl animate-pulse" />
          ) : orders.length === 0 ? (
            <div className="p-10 bg-[#F6F1EC] rounded-2xl border border-[#EAE0D8] text-center space-y-3">
              <p className="font-display text-xl text-[#1C191A]">No orders placed yet</p>
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="px-5 py-2 bg-[#9D2948] text-white text-xs font-medium rounded-lg"
              >
                Explore Collection
              </button>
            </div>
          ) : (
            orders.map((ord) => (
              <div key={ord.orderNumber} className="p-5 bg-white border border-[#EAE0D8] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5F63]">
                    <span className="font-mono font-semibold text-[#1C191A]">{ord.orderNumber}</span>
                    <span>·</span>
                    <span>Status: <strong className="text-[#9D2948]">{ord.status}</strong></span>
                    <span>·</span>
                    <span>{ord.paymentStatus}</span>
                  </div>
                  <p className="text-sm text-[#3F393B]">
                    {ord.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}
                  </p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-base font-semibold tabular-nums text-[#1C191A]">
                    {formatInr(ord.total)}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(`/track?order=${encodeURIComponent(ord.orderNumber)}`)}
                    className="px-4 py-2 bg-[#F1EAE4] hover:bg-[#E7DDD4] text-[#1C191A] text-xs font-medium rounded-lg"
                  >
                    Track
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'wishlist' && (
        <div>
          {savedProducts.length === 0 ? (
            <div className="p-10 bg-[#F6F1EC] rounded-2xl border border-[#EAE0D8] text-center space-y-3">
              <p className="font-display text-xl text-[#1C191A]">Your wishlist is empty</p>
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="px-5 py-2 bg-[#9D2948] text-white text-xs font-medium rounded-lg"
              >
                Discover Pieces
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {savedProducts.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-3">
            {(user.addresses || []).length === 0 ? (
              <p className="text-sm text-[#5C5356]">No saved delivery addresses yet.</p>
            ) : (
              user.addresses.map((addr) => (
                <div key={addr.id} className="p-4 bg-white border border-[#EAE0D8] rounded-xl flex justify-between gap-3">
                  <div className="text-sm space-y-0.5">
                    <p className="font-semibold text-[#1C191A]">
                      {addr.label} · {addr.fullName}
                    </p>
                    <p className="text-[#5C5356]">{addr.line1}</p>
                    <p className="text-[#5C5356]">
                      {addr.city}, {addr.state} — {addr.pincode}
                    </p>
                    <p className="text-xs text-[#6B5F63]">{addr.phone}</p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete address"
                    onClick={() => void removeAddress(addr.id)}
                    className="text-[#8E8285] hover:text-[#9D2948] self-start p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSaveAddress} className="lg:col-span-6 bg-[#F6F1EC] border border-[#EAE0D8] rounded-xl p-6 space-y-3">
            <h2 className="font-display text-lg text-[#1C191A] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#9D2948]" />
              <span>Add Delivery Address</span>
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Label (Home / Work)"
                value={newAddress.label}
                onChange={(e) => setNewAddress((a) => ({ ...a, label: e.target.value }))}
                className="px-3 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm"
              />
              <input
                type="tel"
                required
                placeholder="Phone (+91)"
                value={newAddress.phone}
                onChange={(e) => setNewAddress((a) => ({ ...a, phone: e.target.value }))}
                className="px-3 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Recipient Full Name"
              value={newAddress.fullName}
              onChange={(e) => setNewAddress((a) => ({ ...a, fullName: e.target.value }))}
              className="w-full px-3 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm"
            />
            <input
              type="text"
              required
              placeholder="Street Address / Apartment"
              value={newAddress.line1}
              onChange={(e) => setNewAddress((a) => ({ ...a, line1: e.target.value }))}
              className="w-full px-3 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm"
            />
            <div className="grid grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="City"
                value={newAddress.city}
                onChange={(e) => setNewAddress((a) => ({ ...a, city: e.target.value }))}
                className="px-3 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm"
              />
              <input
                type="text"
                required
                placeholder="State"
                value={newAddress.state}
                onChange={(e) => setNewAddress((a) => ({ ...a, state: e.target.value }))}
                className="px-3 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm"
              />
              <input
                type="text"
                required
                maxLength={6}
                placeholder="PIN"
                value={newAddress.pincode}
                onChange={(e) => setNewAddress((a) => ({ ...a, pincode: e.target.value }))}
                className="px-3 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm font-mono"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 bg-[#9D2948] hover:bg-[#7D1E38] text-white text-xs font-medium rounded-lg"
            >
              Save Address
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
