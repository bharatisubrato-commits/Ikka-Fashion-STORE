import { ArrowLeft, ArrowRight, Check, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard.tsx';
import { ResilientImage } from '../components/ResilientImage.tsx';
import { useStore } from '../context/StoreContext.tsx';
import {
  IMG_HERO,
  IMG_LEHENGA,
  IMG_SAREE,
  IMG_SERUM,
  TESTIMONIALS,
} from '../data/catalog.ts';
import { usePageSeo } from '../lib/seo.ts';
import type { ProductCategory } from '../types/shop.ts';

const HERO_SLIDES = [
  {
    kicker: 'Autumn Winter Atelier · Durgapur 713217',
    title: 'Handwoven Grace for Modern Indian Wardrobes',
    subtitle:
      'Small-batch Chanderi kurtas, Bengal organza sarees, and saffron botanical skincare crafted for effortless elegance.',
    ctaLabel: 'Explore Collection',
    ctaPath: '/shop',
    image: IMG_HERO,
    alt: 'Model wearing ivory Chanderi silk kurta set in sunlit courtyard',
  },
  {
    kicker: 'Bengal Handloom Heritage',
    title: 'Featherlight Organza & Bishnupur Tussar',
    subtitle:
      'Woven by master artisans in Shantiniketan and Bankura with antique tissue zari borders.',
    ctaLabel: 'Shop Handloom Sarees',
    ctaPath: '/shop?category=Handloom+Sarees',
    image: IMG_SAREE,
    alt: 'Dusty rose handwoven Bengal organza saree with gold border',
  },
  {
    kicker: 'Clean Indian Botanicals',
    title: 'Kumkum Saffron & Kannauj Rose Elixirs',
    subtitle:
      'Cold-infused facial serums and velvet kokum-butter lip pigments calibrated for Indian skin.',
    ctaLabel: 'Shop Clean Beauty',
    ctaPath: '/shop?category=Beauty',
    image: IMG_SERUM,
    alt: 'Botanical rose and saffron facial serum bottle on travertine stone',
  },
];

const CATEGORY_TILES: Array<{
  title: ProductCategory;
  caption: string;
  image: string;
}> = [
  {
    title: 'Ethnic Wear',
    caption: 'Chanderi & Chikankari',
    image: IMG_HERO,
  },
  {
    title: 'Handloom Sarees',
    caption: 'Organza & Tussar',
    image: IMG_SAREE,
  },
  {
    title: 'Festive & Bridal',
    caption: 'Zardozi & Lehengas',
    image: IMG_LEHENGA,
  },
  {
    title: 'Botanical Skincare',
    caption: 'Saffron & Rose Mist',
    image: IMG_SERUM,
  },
  {
    title: 'Clean Makeup',
    caption: 'Velvet Matte Tints',
    image: '/src/assets/images/product_beauty_lipstick_1796316666481.jpg',
  },
];

export function HomePage() {
  const { products, productsLoading, navigate, showToast } = useStore();
  const [slideIdx, setSlideIdx] = useState(0);
  const [collectionTab, setCollectionTab] = useState<'best' | 'new'>('best');
  const [copiedCode, setCopiedCode] = useState(false);

  usePageSeo({
    title: "Ikka Fashion — Women's Ethnic Wear & Botanical Beauty | Durgapur",
    description:
      'Shop handcrafted Chanderi kurtas, Bengal organza sarees, festive silhouettes, and botanical skincare at Ikka Fashion, Durgapur (713217). Free shipping over ₹1,499.',
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const currentSlide = HERO_SLIDES[slideIdx];
  const filteredSpotlight =
    collectionTab === 'best'
      ? products.filter((p) => p.badge === 'Best Seller' || p.featured).slice(0, 12)
      : products.filter((p) => p.badge === 'New Arrival' || p.badge === 'Limited Run').slice(0, 12);

  const handleCopyCoupon = () => {
    void navigator.clipboard?.writeText('IKKA10');
    setCopiedCode(true);
    showToast('Coupon IKKA10 copied for checkout', 'success');
    window.setTimeout(() => setCopiedCode(false), 2500);
  };

  return (
    <div>
      {/* Editorial Hero Showcase */}
      <section className="relative bg-[#1C191A] text-white overflow-hidden">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[500px] lg:min-h-[580px]">
          <div className="lg:col-span-6 flex flex-col justify-center px-6 sm:px-10 lg:px-12 py-12 lg:py-16 z-10 bg-gradient-to-br from-[#1C191A] via-[#261E21] to-[#1C191A]">
            <p className="text-xs font-medium tracking-widest uppercase text-[#E8CED2] mb-4">
              {currentSlide.kicker}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[3.25rem] font-medium leading-[1.12] tracking-tight text-white [text-wrap:balance] mb-5">
              {currentSlide.title}
            </h1>
            <p className="text-sm sm:text-base text-[#DED5D8] leading-relaxed max-w-lg mb-8">
              {currentSlide.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigate(currentSlide.ctaPath)}
                className="px-6 py-3 bg-[#9D2948] hover:bg-[#7D1E38] text-white text-sm font-medium rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{currentSlide.ctaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/track')}
                className="px-5 py-3 border border-white/25 hover:border-white/50 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Track an Order
              </button>
            </div>

            <div className="flex items-center gap-4 mt-10 pt-6 border-t border-white/10">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous hero slide"
                  onClick={() =>
                    setSlideIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
                  }
                  className="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center hover:bg-white/10 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next hero slide"
                  onClick={() => setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)}
                  className="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center hover:bg-white/10 transition-colors"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                {HERO_SLIDES.map((slide, idx) => (
                  <button
                    key={slide.title}
                    type="button"
                    aria-label={`Show slide ${idx + 1}`}
                    onClick={() => setSlideIdx(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === slideIdx ? 'w-7 bg-[#E8CED2]' : 'w-2 bg-white/30'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[300px] lg:min-h-full bg-[#2B2326]">
            <motion.div
              key={currentSlide.image}
              initial={{ opacity: 0.7 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4 }}
              className="w-full h-full"
            >
              <ResilientImage
                src={currentSlide.image}
                alt={currentSlide.alt}
                eager
                className="w-full h-full object-cover lg:h-full"
              />
            </motion.div>
            <div className="absolute inset-0 bg-gradient-to-t from-[#1C191A]/50 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#1C191A]/35 lg:via-transparent lg:to-transparent pointer-events-none" />
          </div>
        </div>
      </section>

      {/* Trust & Service Bar */}
      <section className="border-b border-[#E9E0DA] bg-[#F6F1EC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { Icon: ShieldCheck, title: 'Secure Payment', sub: 'Razorpay UPI, Cards & Netbanking' },
            { Icon: Truck, title: 'Cash on Delivery', sub: 'Free shipping above ₹1,499' },
            { Icon: RotateCcw, title: '14-Day Easy Returns', sub: 'Complimentary size exchange' },
            { Icon: Check, title: 'Durgapur Flagship', sub: 'City Centre 713217 Studio' },
          ].map(({ Icon, title, sub }) => (
            <div key={title} className="flex items-start gap-3">
              <Icon className="w-5 h-5 text-[#9D2948] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs sm:text-sm font-semibold text-[#1C191A]">{title}</p>
                <p className="text-xs text-[#6B5F63]">{sub}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Category Tiles */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex items-end justify-between mb-8 gap-4">
          <div>
            <p className="text-xs font-medium tracking-wider uppercase text-[#9D2948] mb-1">
              Curated Departments
            </p>
            <h2 className="font-display text-2xl sm:text-3xl text-[#1C191A]">
              Shop by Category
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="text-sm font-medium text-[#9D2948] hover:text-[#7D1E38] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>View all {products.length} pieces</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {CATEGORY_TILES.map((cat) => (
            <button
              key={cat.title}
              type="button"
              onClick={() => navigate(`/shop?category=${encodeURIComponent(cat.title)}`)}
              className="group text-left bg-[#F6F1EC] rounded-xl overflow-hidden border border-[#EAE0D8] hover:border-[#9D2948]/40 transition-all"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#EFE8E2]">
                <ResilientImage
                  src={cat.image}
                  alt={cat.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-3.5">
                <p className="font-display text-base font-medium text-[#1C191A] group-hover:text-[#9D2948] transition-colors">
                  {cat.title}
                </p>
                <p className="text-xs text-[#6B5F63] mt-0.5">{cat.caption}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Best Sellers & New Arrivals Segmented Collection */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium tracking-wider uppercase text-[#9D2948] mb-1">
              Season Highlights
            </p>
            <h2 className="font-display text-2xl sm:text-3xl text-[#1C191A]">
              {collectionTab === 'best' ? 'Most-Loved Signatures' : 'Fresh Atelier Arrivals'}
            </h2>
          </div>

          <div className="inline-flex items-center p-1 bg-[#F1EAE4] rounded-lg self-start">
            <button
              type="button"
              onClick={() => setCollectionTab('best')}
              className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                collectionTab === 'best'
                  ? 'bg-white text-[#1C191A] shadow-xs'
                  : 'text-[#5C5356] hover:text-[#1C191A]'
              }`}
            >
              Best Sellers
            </button>
            <button
              type="button"
              onClick={() => setCollectionTab('new')}
              className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                collectionTab === 'new'
                  ? 'bg-white text-[#1C191A] shadow-xs'
                  : 'text-[#5C5356] hover:text-[#1C191A]'
              }`}
            >
              New Arrivals
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {productsLoading
            ? Array.from({ length: 6 }).map((_, idx) => <ProductCardSkeleton key={idx} />)
            : filteredSpotlight.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
        </div>
      </section>

      {/* Editorial Offer Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="bg-[#F4E6E8] border border-[#E8CED2] rounded-2xl p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#9D2948]">
              Durgapur Studio Privilege · Valid Across India
            </p>
            <h2 className="font-display text-2xl sm:text-3xl text-[#1C191A]">
              Enjoy 10% off above ₹1,499 with code <span className="font-mono">IKKA10</span>
            </h2>
            <p className="text-sm text-[#4D4246]">
              Or unlock 15% off festive weaves above ₹3,500 using <span className="font-mono font-medium">DURGAPUR15</span> at checkout.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleCopyCoupon}
              className="px-5 py-3 bg-white border border-[#D8B9BF] text-[#1C191A] text-sm font-medium rounded-lg hover:border-[#9D2948] transition-colors whitespace-nowrap shrink-0"
            >
              {copiedCode ? 'Copied IKKA10' : 'Copy IKKA10'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="px-6 py-3 bg-[#9D2948] hover:bg-[#7D1E38] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Shop Now
            </button>
          </div>
        </div>
      </section>

      {/* Customer Testimonials */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="mb-8">
          <p className="text-xs font-medium tracking-wider uppercase text-[#9D2948] mb-1">
            Verified Patrons
          </p>
          <h2 className="font-display text-2xl sm:text-3xl text-[#1C191A]">
            From Durgapur to Bengaluru
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {TESTIMONIALS.map((t) => (
            <blockquote
              key={t.name}
              className="bg-[#F6F1EC] border border-[#EAE0D8] rounded-xl p-6 flex flex-col justify-between gap-4"
            >
              <p className="text-sm text-[#3F393B] leading-relaxed">“{t.quote}”</p>
              <footer className="pt-3 border-t border-[#E6DCD4]">
                <p className="text-sm font-semibold text-[#1C191A]">{t.name}</p>
                <p className="text-xs text-[#6B5F63]">{t.role}</p>
              </footer>
            </blockquote>
          ))}
        </div>
      </section>
    </div>
  );
}
