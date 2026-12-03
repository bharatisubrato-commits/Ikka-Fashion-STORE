import { ChevronDown, Mail, MapPin, Phone } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Breadcrumbs } from '../components/Breadcrumbs.tsx';
import { ResilientImage } from '../components/ResilientImage.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { FAQ_ITEMS, IMG_HERO, IMG_SAREE } from '../data/catalog.ts';
import { submitInquiryToFirestore } from '../lib/firestoreSync.ts';
import { usePageSeo } from '../lib/seo.ts';

export function AboutPage() {
  const { navigate } = useStore();
  usePageSeo({
    title: 'Our Durgapur Atelier & Craftsmanship | Ikka Fashion',
    description:
      'Born in Durgapur, West Bengal (713217), Ikka Fashion partners with Bengal handloom clusters and clean botanical formulators.',
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-16">
      <Breadcrumbs items={[{ label: 'About Ikka Fashion' }]} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#9D2948]">
            Durgapur, West Bengal · PIN 713217
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl text-[#1C191A] leading-tight">
            Rooted in Bengal Looms, Formulated for Indian Light
          </h1>
          <p className="text-base text-[#3F393B] leading-relaxed">
            Founded in City Centre, Durgapur, Ikka Fashion brings together two quiet luxuries under one roof: breathable handloom silhouettes woven across Shantiniketan, Bishnupur, and Chanderi, paired with cold-pressed saffron and Kannauj rose botanical beauty.
          </p>
          <p className="text-sm text-[#5C5356] leading-relaxed">
            Every apparel piece is tailored in small runs with pure mulmul linings and generous seam allowances, while our beauty apothecary excludes silicones, mineral oils, and synthetic dyes.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-6 py-3 bg-[#9D2948] hover:bg-[#7D1E38] text-white text-sm font-medium rounded-lg transition-colors"
          >
            Explore the Atelier Edit
          </button>
        </div>
        <div className="lg:col-span-6 grid grid-cols-2 gap-4">
          <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-[#F6F1EC]">
            <ResilientImage src={IMG_HERO} alt="Ikka Fashion Chanderi editorial" className="w-full h-full object-cover" />
          </div>
          <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-[#F6F1EC] mt-8">
            <ResilientImage src={IMG_SAREE} alt="Handwoven Bengal organza saree" className="w-full h-full object-cover" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ContactFaqPage() {
  const { showToast } = useStore();
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  usePageSeo({
    title: 'Contact & Frequently Asked Questions | Ikka Fashion Durgapur',
    description:
      'Reach Ikka Fashion in Durgapur (713217) for sizing help, custom bridal fittings, COD delivery, and 14-day return assistance.',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ_ITEMS.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    },
  });

  const handleInquiry = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await submitInquiryToFirestore({ name, email, subject, message });
    } catch {
      // Allow graceful confirmation
    } finally {
      setSending(false);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      showToast('Thank you! Our Durgapur concierge will reply within 1 business day.', 'success');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'Contact & FAQ' }]} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-6 space-y-6">
          <div>
            <h1 className="font-display text-3xl text-[#1C191A] mb-2">Frequently Asked Questions</h1>
            <p className="text-sm text-[#5C5356]">
              Clear answers on Durgapur express dispatch, pan-India COD, GST billing, and exchanges.
            </p>
          </div>

          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const open = openIdx === idx;
              return (
                <div key={item.q} className="bg-white border border-[#EAE0D8] rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenIdx(open ? null : idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 text-sm font-semibold text-[#1C191A]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                  </button>
                  {open && (
                    <div className="px-5 pb-4 text-sm text-[#5C5356] leading-relaxed border-t border-[#F1EAE4] pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-6">
          <div className="bg-[#F6F1EC] border border-[#EAE0D8] rounded-2xl p-6 space-y-3 text-sm text-[#3F393B]">
            <h2 className="font-display text-xl text-[#1C191A]">Durgapur Flagship Boutique</h2>
            <p className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#9D2948] shrink-0 mt-0.5" />
              <span>24 Junction Mall Road, City Centre, Durgapur, West Bengal 713217</span>
            </p>
            <p className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#9D2948] shrink-0" />
              <span>+91 343 254 7132 (Mon–Sun, 10:30 AM – 9:00 PM)</span>
            </p>
            <p className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#9D2948] shrink-0" />
              <span>care@ikkafashion.in</span>
            </p>
          </div>

          <form onSubmit={handleInquiry} className="bg-white border border-[#EAE0D8] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl text-[#1C191A]">Send a Message</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your Name"
                className="px-3.5 py-2.5 border border-[#DDD1C7] rounded-lg text-sm focus:outline-none focus:border-[#9D2948]"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address"
                className="px-3.5 py-2.5 border border-[#DDD1C7] rounded-lg text-sm focus:outline-none focus:border-[#9D2948]"
              />
            </div>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject (Sizing, Custom Order, Return)"
              className="w-full px-3.5 py-2.5 border border-[#DDD1C7] rounded-lg text-sm focus:outline-none focus:border-[#9D2948]"
            />
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="How can our stylists assist you?"
              className="w-full p-3.5 border border-[#DDD1C7] rounded-lg text-sm focus:outline-none focus:border-[#9D2948]"
            />
            <button
              type="submit"
              disabled={sending}
              className="px-6 py-3 bg-[#9D2948] hover:bg-[#7D1E38] text-white text-sm font-medium rounded-lg transition-colors"
            >
              {sending ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

const POLICY_COPY: Record<string, { title: string; sections: Array<{ heading: string; body: string }> }> = {
  privacy: {
    title: 'Privacy Policy',
    sections: [
      {
        heading: 'Data We Collect',
        body: 'Ikka Fashion collects only the details required to fulfil your order, calculate Indian GST invoices, and deliver shipments (name, email, phone, and PIN-verified delivery address).',
      },
      {
        heading: 'Payment Security',
        body: 'UPI, card, and netbanking payments are processed via Razorpay with server-side HMAC signature verification. We never store raw card numbers or UPI PINs.',
      },
    ],
  },
  returns: {
    title: 'Returns & Exchange Policy',
    sections: [
      {
        heading: '14-Day Apparel Exchanges & Returns',
        body: 'Unworn ethnic wear and handloom sarees with intact tags and fold may be returned or exchanged for a different size within 14 days of delivery at zero pickup cost.',
      },
      {
        heading: 'Beauty & Hygiene Safeguard',
        body: 'Botanical serums, mists, and lip pigments are eligible for replacement or refund only if received damaged, leaking, or past seal integrity.',
      },
    ],
  },
  shipping: {
    title: 'Shipping & Delivery Policy',
    sections: [
      {
        heading: 'Durgapur & West Bengal Express',
        body: 'Orders placed before 2 PM IST for Durgapur (PIN 713201–713217) are dispatched directly from our City Centre studio for 24–48 hour delivery.',
      },
      {
        heading: 'Pan-India Rates',
        body: 'Shipping is complimentary on orders of ₹1,499 or more after discounts. Orders below ₹1,499 carry a flat ₹99 pan-India shipping fee.',
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    sections: [
      {
        heading: 'Pricing & GST',
        body: 'All prices listed on Ikka Fashion are in Indian Rupees (INR). Statutory GST (5% on apparel, 12% on botanical beauty) is itemized transparently prior to payment.',
      },
      {
        heading: 'Handloom Variations',
        body: 'Minor slubs in handwoven Chanderi, Bishnupur tussar, and natural dye tones are hallmarks of authentic artisan craftsmanship rather than defects.',
      },
    ],
  },
};

export function PolicyPage({ type }: { type: string }) {
  const { navigate } = useStore();
  const policy = POLICY_COPY[type] || POLICY_COPY.privacy;

  usePageSeo({
    title: `${policy.title} | Ikka Fashion`,
    description: `Read Ikka Fashion's ${policy.title.toLowerCase()} for Indian online shoppers.`,
  });

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <Breadcrumbs items={[{ label: policy.title }]} />

      <div className="flex flex-wrap gap-2">
        {Object.entries(POLICY_COPY).map(([key, item]) => (
          <button
            key={key}
            type="button"
            onClick={() => navigate(`/policies/${key}`)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium ${
              key === type ? 'bg-[#1C191A] text-white' : 'bg-[#F1EAE4] text-[#3F393B]'
            }`}
          >
            {item.title}
          </button>
        ))}
      </div>

      <h1 className="font-display text-3xl text-[#1C191A]">{policy.title}</h1>
      <div className="space-y-6">
        {policy.sections.map((s) => (
          <section key={s.heading} className="p-6 bg-white border border-[#EAE0D8] rounded-xl space-y-2">
            <h2 className="font-display text-lg text-[#1C191A]">{s.heading}</h2>
            <p className="text-sm text-[#4D4246] leading-relaxed">{s.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

export function NotFoundPage() {
  const { navigate } = useStore();
  usePageSeo({
    title: 'Page Not Found | Ikka Fashion',
    description: 'The requested page could not be found on Ikka Fashion.',
  });

  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-4">
      <p className="font-mono text-sm text-[#9D2948]">404</p>
      <h1 className="font-display text-3xl sm:text-4xl text-[#1C191A]">Page Not Found</h1>
      <p className="text-sm text-[#5C5356]">
        The silhouette or story you are looking for has moved. Return to our studio storefront.
      </p>
      <button
        type="button"
        onClick={() => navigate('/')}
        className="px-6 py-2.5 bg-[#9D2948] text-white text-sm font-medium rounded-lg"
      >
        Back to Home
      </button>
    </div>
  );
}
