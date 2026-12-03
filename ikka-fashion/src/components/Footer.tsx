import { useState, type FormEvent } from 'react';
import { useStore } from '../context/StoreContext.tsx';
import { submitNewsletterToFirestore } from '../lib/firestoreSync.ts';

export function Footer() {
  const { navigate, showToast } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    const clean = email.trim();
    if (!clean || !clean.includes('@')) {
      showToast('Please enter a valid email address', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await submitNewsletterToFirestore(clean);
    } catch {
      // Allow graceful confirmation if offline
    } finally {
      setSubmitting(false);
      setEmail('');
      showToast('Welcome to Ikka Fashion Journal. Use code IKKA10 at checkout.', 'success');
    }
  };

  return (
    <footer className="bg-[#1C191A] text-[#F6F1EC] mt-20 pb-20 md:pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
          <div className="md:col-span-4 space-y-4">
            <p className="font-display text-2xl tracking-tight text-white">Ikka Fashion</p>
            <p className="text-sm text-[#CFC5C8] leading-relaxed max-w-sm">
              Handloom Indian silhouettes and cold-pressed botanical beauty, curated from our flagship studio in Durgapur, West Bengal.
            </p>
            <div className="text-xs text-[#B6AAAE] space-y-1 pt-1">
              <p>24 Junction Mall Road, City Centre</p>
              <p>Durgapur, West Bengal 713217 · India</p>
              <p>care@ikkafashion.in · +91 343 254 7132</p>
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-[#E8CED2] uppercase">
              Collections
            </h3>
            <ul className="space-y-2 text-sm text-[#CFC5C8]">
              <li>
                <button type="button" onClick={() => navigate('/shop')} className="hover:text-white transition-colors">
                  All Creations
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/shop?category=Handloom+Sarees')}
                  className="hover:text-white transition-colors"
                >
                  Handloom Sarees
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/shop?category=Ethnic+Wear')}
                  className="hover:text-white transition-colors"
                >
                  Ethnic Wear
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/shop?category=Beauty')}
                  className="hover:text-white transition-colors"
                >
                  Botanical Beauty
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-[#E8CED2] uppercase">
              Customer Care
            </h3>
            <ul className="space-y-2 text-sm text-[#CFC5C8]">
              <li>
                <button type="button" onClick={() => navigate('/track')} className="hover:text-white transition-colors">
                  Track Order
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/about')} className="hover:text-white transition-colors">
                  Our Durgapur Atelier
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/contact')} className="hover:text-white transition-colors">
                  Contact &amp; FAQ
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('/admin')} className="hover:text-white transition-colors">
                  Studio Admin
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-[#E8CED2] uppercase">
              Private Notes &amp; Early Previews
            </h3>
            <p className="text-sm text-[#CFC5C8]">
              Receive seasonal weave dispatches and receive 10% off your first order with code <span className="font-mono text-white">IKKA10</span>.
            </p>
            <form onSubmit={handleSubscribe} className="flex gap-2 pt-1">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.in"
                aria-label="Email address for newsletter"
                className="flex-1 min-w-0 px-3.5 py-2.5 bg-white/5 border border-white/15 rounded-lg text-sm text-white placeholder:text-[#9A8F93] focus:outline-none focus:border-[#E8CED2]"
              />
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2.5 bg-[#9D2948] hover:bg-[#7D1E38] text-white text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors disabled:opacity-60"
              >
                {submitting ? 'Joining...' : 'Join'}
              </button>
            </form>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#9A8F93]">
          <p>© {new Date().getFullYear()} Ikka Fashion Studio, Durgapur (713217). All prices in INR inclusive of statutory documentation.</p>
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => navigate('/policies/privacy')} className="hover:text-white transition-colors">
              Privacy
            </button>
            <button type="button" onClick={() => navigate('/policies/returns')} className="hover:text-white transition-colors">
              Returns
            </button>
            <button type="button" onClick={() => navigate('/policies/shipping')} className="hover:text-white transition-colors">
              Shipping
            </button>
            <button type="button" onClick={() => navigate('/policies/terms')} className="hover:text-white transition-colors">
              Terms
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
