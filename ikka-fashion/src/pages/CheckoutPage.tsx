import { CheckCircle2, CreditCard, Lock, ShieldCheck, Smartphone, Truck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Breadcrumbs } from '../components/Breadcrumbs.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { persistOrderToFirestore } from '../lib/firestoreSync.ts';
import { formatInr, usePageSeo } from '../lib/seo.ts';
import type { Address, Order, PaymentMethod } from '../types/shop.ts';

interface PricingSummary {
  subtotal: number;
  discount: number;
  couponCode: string;
  gstAmount: number;
  shippingFee: number;
  total: number;
}

export function CheckoutPage() {
  const { cart, clearCart, user, authToken, navigate, showToast, refreshProducts } = useStore();

  usePageSeo({
    title: 'Checkout — UPI, Card & Cash on Delivery | Ikka Fashion',
    description:
      'Complete your Ikka Fashion order securely with Razorpay UPI, cards, netbanking, or Cash on Delivery across India.',
  });

  const [fullName, setFullName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [line1, setLine1] = useState(user?.addresses?.[0]?.line1 || '');
  const [city, setCity] = useState(user?.addresses?.[0]?.city || 'Durgapur');
  const [stateName, setStateName] = useState(user?.addresses?.[0]?.state || 'West Bengal');
  const [pincode, setPincode] = useState(user?.addresses?.[0]?.pincode || '713217');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [couponMessage, setCouponMessage] = useState('');
  const [pricing, setPricing] = useState<PricingSummary | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('RAZORPAY_UPI');
  const [submitting, setSubmitting] = useState(false);

  // Razorpay Test Mode Simulator modal state
  const [razorpayModal, setRazorpayModal] = useState<{
    orderId: string;
    amountInPaise: number;
    keyId: string;
    mode: 'razorpay' | 'simulator';
  } | null>(null);
  const [upiId, setUpiId] = useState('patron@okaxis');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (user) {
      if (!fullName) setFullName(user.name);
      if (!email) setEmail(user.email);
      if (!phone && user.phone) setPhone(user.phone);
    }
  }, [user, fullName, email, phone]);

  // Recalculate totals authoritatively on the server whenever cart or coupon changes
  useEffect(() => {
    if (cart.length === 0) {
      setPricing(null);
      return;
    }
    fetch('/api/checkout/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'IkkaWeb' },
      body: JSON.stringify({
        items: cart.map((c) => ({
          productId: c.productId,
          quantity: c.quantity,
          size: c.size,
          color: c.color,
        })),
        couponCode: appliedCoupon,
      }),
    })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || 'Coupon invalid');
        setPricing(data);
        setCouponMessage(appliedCoupon ? `Coupon ${appliedCoupon} applied.` : '');
      })
      .catch((err: Error) => {
        setCouponMessage(err.message);
        if (appliedCoupon) setAppliedCoupon('');
      });
  }, [cart, appliedCoupon]);

  const applyCoupon = (e: FormEvent) => {
    e.preventDefault();
    setAppliedCoupon(couponInput.trim().toUpperCase());
  };

  const buildAddress = (): Address => ({
    id: `addr_${Date.now()}`,
    label: 'Delivery',
    fullName: fullName.trim(),
    phone: phone.trim(),
    line1: line1.trim(),
    city: city.trim(),
    state: stateName.trim(),
    pincode: pincode.trim(),
  });

  const handleCheckoutSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    if (!fullName.trim() || !phone.trim() || !line1.trim() || pincode.trim().length !== 6) {
      showToast('Please enter your complete shipping address and 6-digit PIN code', 'error');
      return;
    }

    setSubmitting(true);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'IkkaWeb',
    };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;

    try {
      const payload = {
        items: cart.map((c) => ({
          productId: c.productId,
          quantity: c.quantity,
          size: c.size,
          color: c.color,
        })),
        couponCode: appliedCoupon,
        paymentMethod,
        shippingAddress: buildAddress(),
        customerEmail: email.trim(),
      };

      if (paymentMethod === 'COD') {
        const res = await fetch('/api/orders/cod', {
          method: 'POST',
          headers,
          credentials: 'include',
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to place COD order');
        setConfirmedOrder(data.order);
        clearCart();
        void persistOrderToFirestore(data.order).catch(() => {});
        void refreshProducts();
        showToast(`Order ${data.order.orderNumber} confirmed!`, 'success');
      } else {
        const res = await fetch('/api/payments/razorpay/create-order', {
          method: 'POST',
          headers,
          credentials: 'include',
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to start Razorpay checkout');
        setRazorpayModal({
          orderId: data.orderId,
          amountInPaise: data.amountInPaise,
          keyId: data.keyId,
          mode: data.mode,
        });
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Checkout failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const completeRazorpayTestPayment = async () => {
    if (!razorpayModal) return;
    setSubmitting(true);
    try {
      const paymentId = `pay_test_${Date.now()}`;
      const sigRes = await fetch('/api/payments/razorpay/simulate-signature', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'IkkaWeb' },
        body: JSON.stringify({
          razorpay_order_id: razorpayModal.orderId,
          razorpay_payment_id: paymentId,
        }),
      });
      const sigData = await sigRes.json();
      if (!sigRes.ok) throw new Error(sigData.error || 'Unable to sign test payment');

      const verifyRes = await fetch('/api/payments/razorpay/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'IkkaWeb' },
        credentials: 'include',
        body: JSON.stringify({
          razorpay_order_id: razorpayModal.orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: sigData.razorpay_signature,
        }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok) throw new Error(verifyData.error || 'Signature verification failed');

      setRazorpayModal(null);
      setConfirmedOrder(verifyData.order);
      clearCart();
      void persistOrderToFirestore(verifyData.order).catch(() => {});
      void refreshProducts();
      showToast(`Payment verified! Order ${verifyData.order.orderNumber} confirmed.`, 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Payment failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14">
        <div className="bg-white border border-[#EAE0D8] rounded-2xl p-8 space-y-6">
          <div className="flex items-center gap-3 text-emerald-800">
            <CheckCircle2 className="w-8 h-8 shrink-0" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider">Order Confirmed</p>
              <h1 className="font-display text-2xl sm:text-3xl text-[#1C191A]">
                Thank you, {confirmedOrder.customerName}
              </h1>
            </div>
          </div>

          <div className="p-4 bg-[#F6F1EC] rounded-xl border border-[#EAE0D8] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <p className="text-[#6B5F63]">Order Number</p>
              <p className="font-mono font-semibold text-[#1C191A] mt-0.5">{confirmedOrder.orderNumber}</p>
            </div>
            <div>
              <p className="text-[#6B5F63]">Payment</p>
              <p className="font-semibold text-[#1C191A] mt-0.5">{confirmedOrder.paymentStatus}</p>
            </div>
            <div>
              <p className="text-[#6B5F63]">Courier</p>
              <p className="font-semibold text-[#1C191A] mt-0.5">{confirmedOrder.courierName}</p>
            </div>
            <div>
              <p className="text-[#6B5F63]">Total Paid / Due</p>
              <p className="font-semibold text-[#1C191A] tabular-nums mt-0.5">
                {formatInr(confirmedOrder.total)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate(`/track?order=${encodeURIComponent(confirmedOrder.orderNumber)}`)}
              className="px-6 py-2.5 bg-[#9D2948] hover:bg-[#7D1E38] text-white text-sm font-medium rounded-lg transition-colors"
            >
              Track Shipment Timeline
            </button>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="px-5 py-2.5 border border-[#DDD1C7] text-[#1C191A] text-sm font-medium rounded-lg hover:bg-[#F6F1EC]"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl text-[#1C191A]">Your bag is empty</h1>
        <p className="text-sm text-[#5C5356]">Add pieces from Ikka Fashion before checking out.</p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-6 py-2.5 bg-[#9D2948] text-white text-sm font-medium rounded-lg"
        >
          Browse Collection
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'Checkout' }]} />
      <h1 className="font-display text-3xl text-[#1C191A] mb-8">Secure Checkout</h1>

      <form onSubmit={handleCheckoutSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Shipping & Payment */}
        <div className="lg:col-span-7 space-y-8">
          <section className="bg-white border border-[#EAE0D8] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl text-[#1C191A]">1. Delivery Details (India)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#3F393B] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ananya Chatterjee"
                  className="w-full px-3.5 py-2.5 border border-[#DDD1C7] rounded-lg text-sm focus:outline-none focus:border-[#9D2948]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3F393B] mb-1">Mobile Number (+91)</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98300 00000"
                  className="w-full px-3.5 py-2.5 border border-[#DDD1C7] rounded-lg text-sm focus:outline-none focus:border-[#9D2948]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3F393B] mb-1">Email for Invoice &amp; Tracking</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.in"
                className="w-full px-3.5 py-2.5 border border-[#DDD1C7] rounded-lg text-sm focus:outline-none focus:border-[#9D2948]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3F393B] mb-1">House / Flat / Street Address</label>
              <input
                type="text"
                required
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                placeholder="24 Junction Mall Road, City Centre"
                className="w-full px-3.5 py-2.5 border border-[#DDD1C7] rounded-lg text-sm focus:outline-none focus:border-[#9D2948]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#3F393B] mb-1">City</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#DDD1C7] rounded-lg text-sm focus:outline-none focus:border-[#9D2948]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3F393B] mb-1">State</label>
                <input
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#DDD1C7] rounded-lg text-sm focus:outline-none focus:border-[#9D2948]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3F393B] mb-1">PIN Code</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#DDD1C7] rounded-lg text-sm font-mono focus:outline-none focus:border-[#9D2948]"
                />
              </div>
            </div>
          </section>

          <section className="bg-white border border-[#EAE0D8] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl text-[#1C191A]">2. Payment Method (Razorpay Test Mode / COD)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  id: 'RAZORPAY_UPI' as PaymentMethod,
                  title: 'UPI (GPay, PhonePe, Paytm)',
                  sub: 'Instant Razorpay test verification',
                  Icon: Smartphone,
                },
                {
                  id: 'RAZORPAY_CARD' as PaymentMethod,
                  title: 'Credit / Debit Card',
                  sub: 'Visa, Mastercard, RuPay',
                  Icon: CreditCard,
                },
                {
                  id: 'RAZORPAY_NETBANKING' as PaymentMethod,
                  title: 'Netbanking',
                  sub: 'SBI, HDFC, ICICI, Axis & more',
                  Icon: Lock,
                },
                {
                  id: 'COD' as PaymentMethod,
                  title: 'Cash on Delivery (COD)',
                  sub: 'Pay in cash/UPI at doorstep (up to ₹25,000)',
                  Icon: Truck,
                },
              ].map(({ id, title, sub, Icon }) => {
                const selected = paymentMethod === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPaymentMethod(id)}
                    className={`p-4 rounded-xl border text-left flex items-start gap-3 transition-colors ${
                      selected
                        ? 'border-[#9D2948] bg-[#F4E6E8]/55'
                        : 'border-[#DDD1C7] bg-[#FCFBF9] hover:border-[#9D2948]/40'
                    }`}
                  >
                    <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${selected ? 'text-[#9D2948]' : 'text-[#5C5356]'}`} />
                    <div>
                      <p className="text-sm font-semibold text-[#1C191A]">{title}</p>
                      <p className="text-xs text-[#6B5F63] mt-0.5">{sub}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right: Server-Calculated Order Summary */}
        <aside className="lg:col-span-5 bg-[#F6F1EC] border border-[#EAE0D8] rounded-2xl p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="font-display text-xl text-[#1C191A]">Order Summary</h2>

          <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={`${item.productId}-${item.size}-${item.color}`} className="flex justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-[#1C191A] truncate">{item.name}</p>
                  <p className="text-xs text-[#6B5F63]">
                    {item.size} · {item.color} × {item.quantity}
                  </p>
                </div>
                <span className="font-medium text-[#1C191A] tabular-nums shrink-0">
                  {formatInr(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          {/* Coupon Input */}
          <div className="pt-3 border-t border-[#E6DCD4] space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Coupon code (IKKA10, DURGAPUR15)"
                className="flex-1 px-3 py-2 bg-white border border-[#DDD1C7] rounded-lg text-xs font-mono uppercase focus:outline-none focus:border-[#9D2948]"
              />
              <button
                type="button"
                onClick={applyCoupon}
                className="px-4 py-2 bg-[#1C191A] text-white text-xs font-medium rounded-lg hover:bg-[#9D2948] transition-colors"
              >
                Apply
              </button>
            </div>
            {couponMessage && (
              <p className="text-xs text-[#9D2948]">{couponMessage}</p>
            )}
          </div>

          {pricing && (
            <div className="space-y-2 pt-3 border-t border-[#E6DCD4] text-sm tabular-nums">
              <div className="flex justify-between text-[#5C5356]">
                <span>Subtotal</span>
                <span>{formatInr(pricing.subtotal)}</span>
              </div>
              {pricing.discount > 0 && (
                <div className="flex justify-between text-emerald-800">
                  <span>Coupon ({pricing.couponCode})</span>
                  <span>−{formatInr(pricing.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#5C5356]">
                <span>GST (5% apparel / 12% beauty)</span>
                <span>{formatInr(pricing.gstAmount)}</span>
              </div>
              <div className="flex justify-between text-[#5C5356]">
                <span>Shipping</span>
                <span>{pricing.shippingFee === 0 ? 'Free' : formatInr(pricing.shippingFee)}</span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#1C191A] pt-3 border-t border-[#DDD1C7]">
                <span>Total Payable (INR)</span>
                <span>{formatInr(pricing.total)}</span>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !pricing}
            className="w-full py-3.5 bg-[#9D2948] hover:bg-[#7D1E38] text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
          >
            {submitting
              ? 'Processing...'
              : paymentMethod === 'COD'
              ? `Place COD Order (${pricing ? formatInr(pricing.total) : ''})`
              : `Pay ${pricing ? formatInr(pricing.total) : ''} via Razorpay`}
          </button>

          <p className="text-xs text-[#6B5F63] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#9D2948] shrink-0" />
            <span>Prices &amp; taxes are verified server-side prior to order confirmation.</span>
          </p>
        </aside>
      </form>

      {/* Razorpay Test Mode Interactive Verification Modal */}
      {razorpayModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-[#EAE0D8]">
            <div className="flex items-center justify-between border-b border-[#EAE0D8] pb-4">
              <div>
                <p className="text-xs font-mono text-[#9D2948]">RAZORPAY TEST MODE</p>
                <h3 className="font-display text-xl text-[#1C191A]">Ikka Fashion Studio</h3>
              </div>
              <span className="text-base font-semibold tabular-nums text-[#1C191A]">
                {formatInr(razorpayModal.amountInPaise / 100)}
              </span>
            </div>

            <div className="space-y-3 text-sm">
              <p className="text-xs text-[#6B5F63] font-mono">Order ID: {razorpayModal.orderId}</p>
              {paymentMethod === 'RAZORPAY_UPI' && (
                <div>
                  <label className="block text-xs font-medium text-[#3F393B] mb-1">Test UPI ID</label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    className="w-full px-3 py-2 border border-[#DDD1C7] rounded-lg text-sm font-mono"
                  />
                </div>
              )}
              {paymentMethod === 'RAZORPAY_CARD' && (
                <p className="text-xs text-[#5C5356] p-3 bg-[#F6F1EC] rounded-lg">
                  Test Card: 4111 •••• •••• 1111 · Exp 12/29 · Any 3-digit CVV
                </p>
              )}
              {paymentMethod === 'RAZORPAY_NETBANKING' && (
                <p className="text-xs text-[#5C5356] p-3 bg-[#F6F1EC] rounded-lg">
                  Test Bank Selected: State Bank of India (Success Flow)
                </p>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRazorpayModal(null)}
                className="flex-1 py-2.5 border border-[#DDD1C7] text-sm font-medium rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={completeRazorpayTestPayment}
                className="flex-1 py-2.5 bg-[#9D2948] hover:bg-[#7D1E38] text-white text-sm font-medium rounded-lg transition-colors"
              >
                {submitting ? 'Verifying...' : 'Authorize Test Payment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
