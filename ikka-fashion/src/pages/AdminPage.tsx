import { BarChart3, Box, Lock, Plus, Tag, Trash2, Truck, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Breadcrumbs } from '../components/Breadcrumbs.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { formatInr, usePageSeo } from '../lib/seo.ts';
import type { Coupon, Order, OrderStatus, Product, ProductCategory } from '../types/shop.ts';

interface AdminOverview {
  stats: {
    totalRevenue: number;
    totalOrders: number;
    activeProducts: number;
    lowStockCount: number;
  };
  products: Product[];
  orders: Order[];
  coupons: Coupon[];
  customers: Array<{
    uid: string;
    name: string;
    email: string;
    phone?: string;
    role: string;
    createdAt: string;
  }>;
}

const ORDER_STATUSES: OrderStatus[] = ['Placed', 'Confirmed', 'Packed', 'Shipped', 'Delivered'];
const CATEGORIES: ProductCategory[] = [
  'Ethnic Wear',
  'Handloom Sarees',
  'Festive & Bridal',
  'Botanical Skincare',
  'Clean Makeup',
];

export function AdminPage() {
  const { user, authToken, setSession, loginWithGoogle, showToast, refreshProducts } = useStore();
  const [bootstrapStatus, setBootstrapStatus] = useState<{ configured: boolean } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [tab, setTab] = useState<'products' | 'orders' | 'coupons' | 'customers'>('products');
  const [loading, setLoading] = useState(false);

  // Add Product form state
  const [newProd, setNewProd] = useState({
    name: '',
    category: 'Ethnic Wear' as ProductCategory,
    mrp: 3999,
    price: 3299,
    stock: 15,
    gstRate: 5,
    badge: 'New Arrival' as Product['badge'],
    description: '',
  });

  // Add Coupon form state
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    discountType: 'PERCENT' as 'PERCENT' | 'FLAT',
    discountValue: 15,
    minOrderAmount: 2000,
    description: '',
  });

  usePageSeo({
    title: 'Studio Admin Dashboard | Ikka Fashion',
    description: 'Manage Ikka Fashion catalog inventory, INR pricing, orders, courier tracking, and coupons.',
  });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/admin/overview', {
        headers,
        credentials: 'include',
      });
      if (res.ok) {
        const data = (await res.json()) as AdminOverview;
        setOverview(data);
      }
    } catch {
      // handled by UI gate
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    fetch('/api/admin/bootstrap-status')
      .then((r) => r.json())
      .then((data) => setBootstrapStatus(data))
      .catch(() => setBootstrapStatus({ configured: false }));
  }, []);

  useEffect(() => {
    if (user?.role === 'admin') {
      void loadOverview();
    }
  }, [user, loadOverview]);

  const handlePasscodeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const endpoint = bootstrapStatus?.configured ? '/api/admin/passcode-login' : '/api/admin/bootstrap';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'IkkaWeb' },
        credentials: 'include',
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Admin verification failed');
      setSession(data.user, data.token);
      setBootstrapStatus({ configured: true });
      setPasscode('');
      showToast('Studio Admin access granted', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to authenticate', 'error');
    }
  };

  const handleAddProduct = async (e: FormEvent) => {
    e.preventDefault();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'IkkaWeb',
    };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(newProd),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Failed to add product', 'error');
      return;
    }
    setNewProd({
      name: '',
      category: 'Ethnic Wear',
      mrp: 3999,
      price: 3299,
      stock: 15,
      gstRate: 5,
      badge: 'New Arrival',
      description: '',
    });
    await loadOverview();
    await refreshProducts();
    showToast('Product added to catalog', 'success');
  };

  const handleUpdateStock = async (product: Product, delta: number) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'IkkaWeb',
    };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const res = await fetch(`/api/admin/products/${product.id}`, {
      method: 'PUT',
      headers,
      credentials: 'include',
      body: JSON.stringify({ stock: Math.max(0, product.stock + delta) }),
    });
    if (res.ok) {
      await loadOverview();
      await refreshProducts();
    }
  };

  const handleDeleteProduct = async (id: string) => {
    const headers: Record<string, string> = { 'X-Requested-With': 'IkkaWeb' };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const res = await fetch(`/api/admin/products/${id}`, {
      method: 'DELETE',
      headers,
      credentials: 'include',
    });
    if (res.ok) {
      await loadOverview();
      await refreshProducts();
      showToast('Product removed', 'info');
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    patch: { status?: OrderStatus; courierName?: string; trackingNumber?: string }
  ) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'IkkaWeb',
    };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      headers,
      credentials: 'include',
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await loadOverview();
      showToast('Order dispatch updated', 'success');
    }
  };

  const handleCreateCoupon = async (e: FormEvent) => {
    e.preventDefault();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'IkkaWeb',
    };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const res = await fetch('/api/admin/coupons', {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(newCoupon),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Could not create coupon', 'error');
      return;
    }
    setNewCoupon({ code: '', discountType: 'PERCENT', discountValue: 15, minOrderAmount: 2000, description: '' });
    await loadOverview();
    showToast(`Coupon ${data.coupon.code} active`, 'success');
  };

  if (user?.role !== 'admin') {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <Breadcrumbs items={[{ label: 'Studio Admin' }]} />
        <div className="bg-white border border-[#EAE0D8] rounded-2xl p-7 space-y-5">
          <div className="flex items-center gap-2.5 text-[#9D2948]">
            <Lock className="w-5 h-5" />
            <h1 className="font-display text-2xl text-[#1C191A]">
              {bootstrapStatus?.configured ? 'Studio Admin Sign In' : 'Claim Studio Admin Passcode'}
            </h1>
          </div>
          <p className="text-sm text-[#5C5356] leading-relaxed">
            {bootstrapStatus?.configured
              ? 'Enter your studio passcode or sign in with the verified store owner Google account.'
              : 'Set an initial 8+ character studio admin passcode to protect your Ikka Fashion inventory and orders.'}
          </p>

          <form onSubmit={handlePasscodeSubmit} className="space-y-3">
            <input
              type="password"
              required
              minLength={8}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={bootstrapStatus?.configured ? 'Enter admin passcode' : 'Choose admin passcode (min 8 chars)'}
              className="w-full px-3.5 py-2.5 border border-[#DDD1C7] rounded-lg text-sm focus:outline-none focus:border-[#9D2948]"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#9D2948] hover:bg-[#7D1E38] text-white text-sm font-medium rounded-lg transition-colors"
            >
              {bootstrapStatus?.configured ? 'Unlock Admin Dashboard' : 'Set Passcode & Open Dashboard'}
            </button>
          </form>

          <div className="pt-2 border-t border-[#EAE0D8]">
            <button
              type="button"
              onClick={() => void loginWithGoogle()}
              className="w-full py-2.5 border border-[#DDD1C7] hover:bg-[#F6F1EC] text-sm font-medium text-[#1C191A] rounded-lg"
            >
              Sign in with Store Owner Google Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <Breadcrumbs items={[{ label: 'Studio Admin' }]} />

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#9D2948]">
            Durgapur Studio Console
          </p>
          <h1 className="font-display text-3xl text-[#1C191A]">Ikka Fashion Admin</h1>
        </div>
      </div>

      {/* KPI Strip */}
      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Sales (INR)', value: formatInr(overview.stats.totalRevenue), Icon: BarChart3 },
            { label: 'Total Orders', value: String(overview.stats.totalOrders), Icon: Truck },
            { label: 'Catalog SKUs', value: String(overview.stats.activeProducts), Icon: Box },
            { label: 'Low Stock Alerts', value: String(overview.stats.lowStockCount), Icon: Tag },
          ].map(({ label, value, Icon }) => (
            <div key={label} className="p-5 bg-[#F6F1EC] border border-[#EAE0D8] rounded-xl space-y-1">
              <div className="flex items-center justify-between text-xs text-[#6B5F63]">
                <span>{label}</span>
                <Icon className="w-4 h-4 text-[#9D2948]" />
              </div>
              <p className="font-display text-2xl font-semibold text-[#1C191A] tabular-nums">{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'products' as const, label: 'Products & Stock', Icon: Box },
          { id: 'orders' as const, label: 'Orders & Dispatch', Icon: Truck },
          { id: 'coupons' as const, label: 'Coupons', Icon: Tag },
          { id: 'customers' as const, label: 'Customers', Icon: Users },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              tab === id ? 'bg-[#1C191A] text-white' : 'bg-[#F1EAE4] text-[#3F393B] hover:bg-[#E7DDD4]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {loading && !overview && (
        <div className="h-48 bg-[#F6F1EC] rounded-2xl animate-pulse" />
      )}

      {/* Products Tab */}
      {overview && tab === 'products' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 bg-white border border-[#EAE0D8] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F6F1EC] text-xs text-[#5C5356] border-b border-[#EAE0D8]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Product</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium text-right">Price</th>
                    <th className="px-4 py-3 font-medium text-center">Stock</th>
                    <th className="px-4 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EAE4]">
                  {overview.products.map((prod) => (
                    <tr key={prod.id}>
                      <td className="px-4 py-3 font-medium text-[#1C191A]">{prod.name}</td>
                      <td className="px-4 py-3 text-xs text-[#6B5F63]">{prod.category}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatInr(prod.price)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-2 tabular-nums">
                          <button
                            type="button"
                            onClick={() => void handleUpdateStock(prod, -1)}
                            className="w-6 h-6 rounded border border-[#DDD1C7] text-xs"
                          >
                            -
                          </button>
                          <span className={prod.stock <= 10 ? 'text-[#9D2948] font-semibold' : ''}>
                            {prod.stock}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleUpdateStock(prod, 1)}
                            className="w-6 h-6 rounded border border-[#DDD1C7] text-xs"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          aria-label={`Delete ${prod.name}`}
                          onClick={() => void handleDeleteProduct(prod.id)}
                          className="text-[#8E8285] hover:text-[#9D2948] p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <form onSubmit={handleAddProduct} className="lg:col-span-4 bg-[#F6F1EC] border border-[#EAE0D8] rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-lg text-[#1C191A] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#9D2948]" />
              <span>Add Catalog Creation</span>
            </h2>
            <input
              type="text"
              required
              placeholder="Product Name"
              value={newProd.name}
              onChange={(e) => setNewProd((p) => ({ ...p, name: e.target.value }))}
              className="w-full px-3 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm"
            />
            <select
              value={newProd.category}
              onChange={(e) => setNewProd((p) => ({ ...p, category: e.target.value as ProductCategory }))}
              className="w-full px-3 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-[#5C5356] mb-0.5">MRP (₹)</label>
                <input
                  type="number"
                  required
                  value={newProd.mrp}
                  onChange={(e) => setNewProd((p) => ({ ...p, mrp: Number(e.target.value) }))}
                  className="w-full px-2.5 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5C5356] mb-0.5">Sale (₹)</label>
                <input
                  type="number"
                  required
                  value={newProd.price}
                  onChange={(e) => setNewProd((p) => ({ ...p, price: Number(e.target.value) }))}
                  className="w-full px-2.5 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5C5356] mb-0.5">Stock</label>
                <input
                  type="number"
                  required
                  value={newProd.stock}
                  onChange={(e) => setNewProd((p) => ({ ...p, stock: Number(e.target.value) }))}
                  className="w-full px-2.5 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm tabular-nums"
                />
              </div>
            </div>
            <textarea
              rows={3}
              required
              placeholder="Original fabric / botanical description"
              value={newProd.description}
              onChange={(e) => setNewProd((p) => ({ ...p, description: e.target.value }))}
              className="w-full p-3 bg-white border border-[#DDD1C7] rounded-lg text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#9D2948] hover:bg-[#7D1E38] text-white text-xs font-medium rounded-lg"
            >
              Publish Product
            </button>
          </form>
        </div>
      )}

      {/* Orders & Courier Tracking Tab */}
      {overview && tab === 'orders' && (
        <div className="space-y-4">
          {overview.orders.map((ord) => (
            <div key={ord.id} className="p-5 bg-white border border-[#EAE0D8] rounded-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-[#1C191A]">{ord.orderNumber}</span>
                  <span className="text-[#6B5F63]">·</span>
                  <span>{ord.customerName} ({ord.shippingAddress.city})</span>
                  <span className="text-[#6B5F63]">·</span>
                  <span className="font-semibold tabular-nums">{formatInr(ord.total)}</span>
                  <span className="text-[#6B5F63]">·</span>
                  <span>{ord.paymentMethod} ({ord.paymentStatus})</span>
                </div>
                <p className="text-xs text-[#6B5F63]">
                  Courier: {ord.courierName || 'Unassigned'} · Tracking: {ord.trackingNumber || 'Pending'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={ord.status}
                  onChange={(e) => void handleUpdateOrder(ord.id, { status: e.target.value as OrderStatus })}
                  aria-label={`Order status for ${ord.orderNumber}`}
                  className="px-3 py-1.5 bg-[#F6F1EC] border border-[#DDD1C7] rounded-lg text-xs font-medium"
                >
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input
                  type="text"
                  defaultValue={ord.trackingNumber || ''}
                  placeholder="AWB Tracking #"
                  onBlur={(e) => {
                    if (e.target.value !== (ord.trackingNumber || '')) {
                      void handleUpdateOrder(ord.id, { trackingNumber: e.target.value });
                    }
                  }}
                  className="px-3 py-1.5 border border-[#DDD1C7] rounded-lg text-xs font-mono w-40"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Coupons Tab */}
      {overview && tab === 'coupons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-3">
            {overview.coupons.map((c) => (
              <div key={c.code} className="p-4 bg-white border border-[#EAE0D8] rounded-xl flex items-center justify-between">
                <div>
                  <p className="font-mono font-semibold text-sm text-[#9D2948]">{c.code}</p>
                  <p className="text-xs text-[#5C5356] mt-0.5">{c.description}</p>
                </div>
                <span className="text-xs font-medium tabular-nums text-[#1C191A]">
                  Min {formatInr(c.minOrderAmount)}
                </span>
              </div>
            ))}
          </div>
          <form onSubmit={handleCreateCoupon} className="lg:col-span-5 bg-[#F6F1EC] border border-[#EAE0D8] rounded-xl p-5 space-y-3">
            <h2 className="font-display text-lg text-[#1C191A]">Create / Update Coupon</h2>
            <input
              type="text"
              required
              placeholder="Code (e.g. PUJO20)"
              value={newCoupon.code}
              onChange={(e) => setNewCoupon((c) => ({ ...c, code: e.target.value.toUpperCase() }))}
              className="w-full px-3 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm font-mono uppercase"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={newCoupon.discountType}
                onChange={(e) => setNewCoupon((c) => ({ ...c, discountType: e.target.value as 'PERCENT' | 'FLAT' }))}
                className="px-2.5 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm"
              >
                <option value="PERCENT">% Off</option>
                <option value="FLAT">Flat ₹</option>
              </select>
              <input
                type="number"
                required
                placeholder="Value"
                value={newCoupon.discountValue}
                onChange={(e) => setNewCoupon((c) => ({ ...c, discountValue: Number(e.target.value) }))}
                className="px-2.5 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm tabular-nums"
              />
              <input
                type="number"
                required
                placeholder="Min ₹"
                value={newCoupon.minOrderAmount}
                onChange={(e) => setNewCoupon((c) => ({ ...c, minOrderAmount: Number(e.target.value) }))}
                className="px-2.5 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm tabular-nums"
              />
            </div>
            <input
              type="text"
              placeholder="Short description"
              value={newCoupon.description}
              onChange={(e) => setNewCoupon((c) => ({ ...c, description: e.target.value }))}
              className="w-full px-3 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#9D2948] text-white text-xs font-medium rounded-lg"
            >
              Save Coupon
            </button>
          </form>
        </div>
      )}

      {/* Customers Tab */}
      {overview && tab === 'customers' && (
        <div className="bg-white border border-[#EAE0D8] rounded-2xl overflow-hidden">
          {overview.customers.length === 0 ? (
            <p className="p-8 text-sm text-[#5C5356]">No registered patrons in this session yet.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F6F1EC] text-xs text-[#5C5356] border-b border-[#EAE0D8]">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EAE4]">
                {overview.customers.map((c) => (
                  <tr key={c.uid}>
                    <td className="px-4 py-3 font-medium text-[#1C191A]">{c.name}</td>
                    <td className="px-4 py-3 text-[#5C5356]">{c.email}</td>
                    <td className="px-4 py-3 text-[#5C5356]">{c.phone || '—'}</td>
                    <td className="px-4 py-3 text-xs uppercase text-[#9D2948]">{c.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
