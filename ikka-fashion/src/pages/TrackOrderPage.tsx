import { Check, Package, Search, Truck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Breadcrumbs } from '../components/Breadcrumbs.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { formatInr, usePageSeo } from '../lib/seo.ts';
import type { OrderStatus } from '../types/shop.ts';

const TIMELINE_STEPS: OrderStatus[] = ['Placed', 'Confirmed', 'Packed', 'Shipped', 'Delivered'];

interface TrackingDetails {
  orderNumber: string;
  status: OrderStatus;
  courierName: string;
  trackingNumber: string;
  destinationCity: string;
  estimatedDelivery: string;
  paymentMethod: string;
  paymentStatus: string;
  itemCount: number;
  total: number;
  updatedAt: string;
}

export function TrackOrderPage() {
  const { currentPath } = useStore();
  const [orderInput, setOrderInput] = useState('IKKA-2026-1042');
  const [tracking, setTracking] = useState<TrackingDetails | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  usePageSeo({
    title: 'Track Your Order | Ikka Fashion India',
    description:
      'Track your Ikka Fashion shipment in real time from Placed, Confirmed, Packed, Shipped to Delivered across India.',
  });

  const lookupOrder = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/orders/track/${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Order not found');
      setTracking(data.tracking);
    } catch (err) {
      setTracking(null);
      setError(err instanceof Error ? err.message : 'Unable to find order');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(currentPath.split('?')[1] || '');
    const paramOrder = params.get('order') || 'IKKA-2026-1042';
    setOrderInput(paramOrder);
    void lookupOrder(paramOrder);
  }, [currentPath]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void lookupOrder(orderInput);
  };

  const currentIndex = tracking ? TIMELINE_STEPS.indexOf(tracking.status) : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'Track Order' }]} />

      <div className="space-y-2 mb-8">
        <h1 className="font-display text-3xl sm:text-4xl text-[#1C191A]">Order Tracking</h1>
        <p className="text-sm text-[#5C5356]">
          Enter your Ikka Fashion order number (try <span className="font-mono text-[#1C191A]">IKKA-2026-1042</span>) to check dispatch &amp; courier status.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 mb-10">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#6B5F63] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={orderInput}
            onChange={(e) => setOrderInput(e.target.value)}
            placeholder="e.g. IKKA-2026-1042"
            aria-label="Order Number"
            className="w-full pl-10 pr-4 py-3 bg-white border border-[#DDD1C7] rounded-xl text-sm font-mono uppercase focus:outline-none focus:border-[#9D2948]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 bg-[#9D2948] hover:bg-[#7D1E38] text-white text-sm font-medium rounded-xl transition-colors whitespace-nowrap shrink-0"
        >
          {loading ? 'Checking...' : 'Track Shipment'}
        </button>
      </form>

      {error && (
        <div className="p-4 bg-[#F4E6E8] border border-[#E8CED2] text-sm text-[#7D1E38] rounded-xl mb-6">
          {error}
        </div>
      )}

      {tracking && (
        <div className="bg-white border border-[#EAE0D8] rounded-2xl p-6 sm:p-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#EAE0D8]">
            <div>
              <p className="text-xs font-mono text-[#9D2948]">{tracking.orderNumber}</p>
              <h2 className="font-display text-2xl text-[#1C191A] mt-0.5">
                Status: {tracking.status}
              </h2>
              <p className="text-xs text-[#6B5F63] mt-1">
                Destination: {tracking.destinationCity} · {tracking.estimatedDelivery}
              </p>
            </div>
            <div className="text-left sm:text-right text-xs space-y-1 tabular-nums">
              <p className="font-semibold text-sm text-[#1C191A]">{formatInr(tracking.total)}</p>
              <p className="text-[#6B5F63]">
                {tracking.itemCount} item(s) · {tracking.paymentStatus}
              </p>
            </div>
          </div>

          {/* 5-Stage Timeline */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
            {TIMELINE_STEPS.map((step, idx) => {
              const reached = idx <= currentIndex;
              const isCurrent = idx === currentIndex;
              return (
                <div
                  key={step}
                  className={`p-4 rounded-xl border transition-colors ${
                    isCurrent
                      ? 'border-[#9D2948] bg-[#F4E6E8]/60'
                      : reached
                      ? 'border-[#D9C9CE] bg-[#F6F1EC]'
                      : 'border-[#EAE0D8] bg-[#FCFBF9] opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono text-[#6B5F63]">0{idx + 1}</span>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center ${
                        reached ? 'bg-[#9D2948] text-white' : 'bg-[#EAE0D8] text-[#6B5F63]'
                      }`}
                    >
                      {reached ? <Check className="w-3.5 h-3.5" /> : <Package className="w-3.5 h-3.5" />}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#1C191A]">{step}</p>
                </div>
              );
            })}
          </div>

          <div className="p-4 bg-[#F6F1EC] rounded-xl border border-[#EAE0D8] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[#1C191A]">
              <Truck className="w-4 h-4 text-[#9D2948]" />
              <span>
                Courier Partner: <strong>{tracking.courierName}</strong>
              </span>
            </div>
            <div className="font-mono text-[#3F393B]">
              AWB / Tracking ID: <strong>{tracking.trackingNumber}</strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
