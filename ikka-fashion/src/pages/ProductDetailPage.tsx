import { Check, Heart, Minus, Plus, Ruler, ShieldCheck, ShoppingBag, Star, Truck, ZoomIn } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Breadcrumbs } from '../components/Breadcrumbs.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import { ResilientImage } from '../components/ResilientImage.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { INITIAL_REVIEWS } from '../data/catalog.ts';
import { submitReviewToFirestore } from '../lib/firestoreSync.ts';
import { formatInr, usePageSeo } from '../lib/seo.ts';
import type { Review } from '../types/shop.ts';

export function ProductDetailPage({ slug }: { slug: string }) {
  const {
    products,
    addToCart,
    toggleWishlist,
    isWishlisted,
    navigate,
    user,
    showToast,
  } = useStore();

  const product = useMemo(
    () => products.find((p) => p.slug === slug || p.id === slug),
    [products, slug]
  );

  const [activeImage, setActiveImage] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [qty, setQty] = useState(1);
  const [pincode, setPincode] = useState('713217');
  const [deliveryNote, setDeliveryNote] = useState(
    'Express Durgapur (713217) studio dispatch: arrives within 24–48 hours.'
  );
  const [showSizeGuide, setShowSizeGuide] = useState(false);

  const [reviews, setReviews] = useState<Review[]>(INITIAL_REVIEWS);
  const [reviewText, setReviewText] = useState('');
  const [reviewRating, setReviewRating] = useState(5);

  useEffect(() => {
    if (product) {
      setActiveImage(0);
      setSelectedSize(product.sizes[0] || 'Standard');
      setSelectedColor(product.colors[0]?.name || 'Signature');
      setQty(1);
      fetch(`/api/products/${encodeURIComponent(product.slug)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { reviews?: Review[] } | null) => {
          if (data?.reviews?.length) setReviews(data.reviews);
          else setReviews(INITIAL_REVIEWS.filter((r) => r.productId === product.id));
        })
        .catch(() => {
          setReviews(INITIAL_REVIEWS.filter((r) => r.productId === product.id));
        });
    }
  }, [product]);

  const jsonLd = useMemo(() => {
    if (!product) return undefined;
    return {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description,
      sku: product.sku,
      brand: { '@type': 'Brand', name: 'Ikka Fashion' },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: product.price,
        availability:
          product.stock > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
      },
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: product.rating,
        reviewCount: product.reviewCount,
      },
    };
  }, [product]);

  usePageSeo({
    title: product ? `${product.name} | Ikka Fashion` : 'Creation Not Found | Ikka Fashion',
    description: product
      ? `${product.name} at ${formatInr(product.price)}. ${product.description.slice(0, 110)}`
      : 'Explore women’s ethnic wear and botanical beauty from Ikka Fashion.',
    jsonLd,
  });

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl text-[#1C191A] mb-3">Creation Not Found</h1>
        <p className="text-sm text-[#5C5356] mb-6">
          This item may have sold out or moved to a seasonal archive.
        </p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-6 py-2.5 bg-[#9D2948] text-white text-sm font-medium rounded-lg"
        >
          Return to Shop
        </button>
      </div>
    );
  }

  const wishlisted = isWishlisted(product.id);
  const related = products
    .filter((p) => p.id !== product.id && p.category === product.category)
    .concat(products.filter((p) => p.id !== product.id && p.category !== product.category))
    .slice(0, 3);

  const checkPincode = (e: FormEvent) => {
    e.preventDefault();
    const clean = pincode.replace(/\D/g, '');
    if (clean.length !== 6) {
      setDeliveryNote('Please enter a valid 6-digit Indian PIN code.');
      return;
    }
    if (clean.startsWith('7132')) {
      setDeliveryNote(`Durgapur local express (${clean}): 24–48 hour delivery · COD eligible.`);
    } else if (clean.startsWith('7')) {
      setDeliveryNote(`West Bengal & East India (${clean}): 2–3 business days · COD eligible.`);
    } else {
      setDeliveryNote(`Pan-India air dispatch to ${clean}: 3–5 business days · COD eligible.`);
    }
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast('Please sign in to post a verified review', 'info');
      navigate('/login');
      return;
    }
    if (reviewText.trim().length < 5) {
      showToast('Please write a few words about your experience', 'error');
      return;
    }
    const newReview: Review = {
      id: `rev_${Date.now()}`,
      productId: product.id,
      userId: user.uid,
      authorName: user.name,
      rating: reviewRating,
      comment: reviewText.trim(),
      city: 'India',
      createdAt: new Date().toISOString(),
    };
    setReviews((prev) => [newReview, ...prev]);
    setReviewText('');
    void submitReviewToFirestore(newReview).catch(() => {});
    showToast('Thank you for sharing your review', 'success');
  };

  const handleAdd = (goCheckout = false) => {
    if (product.stock <= 0) return;
    const matchedColor = product.colors.find((c) => c.name === selectedColor);
    const chosenImage = matchedColor?.image || product.images[activeImage] || product.images[0];
    addToCart({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: chosenImage,
      price: product.price,
      mrp: product.mrp,
      gstRate: product.gstRate,
      size: selectedSize || product.sizes[0] || 'Standard',
      color: selectedColor || product.colors[0]?.name || 'Signature',
      quantity: qty,
    });
    if (goCheckout) navigate('/checkout');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-28 md:pb-16">
      <Breadcrumbs
        items={[
          { label: 'Shop', to: '/shop' },
          { label: product.category, to: `/shop?category=${encodeURIComponent(product.category)}` },
          { label: product.name },
        ]}
      />

      {/* Contiguous PDP Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Sticky Gallery with Zoom */}
        <div className="lg:col-span-7 lg:sticky lg:top-24 space-y-4">
          <div
            className="relative aspect-[4/3] bg-[#F6F1EC] rounded-2xl overflow-hidden border border-[#EAE0D8] cursor-zoom-in"
            onMouseEnter={() => setZoomed(true)}
            onMouseLeave={() => setZoomed(false)}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - rect.left) / rect.width) * 100;
              const y = ((e.clientY - rect.top) / rect.height) * 100;
              setZoomPos({ x, y });
            }}
            onClick={() => setZoomed((z) => !z)}
          >
            <div
              className="w-full h-full transition-transform duration-200"
              style={
                zoomed
                  ? { transform: 'scale(1.65)', transformOrigin: `${zoomPos.x}% ${zoomPos.y}%` }
                  : undefined
              }
            >
              <ResilientImage
                src={product.images[activeImage] || product.images[0]}
                alt={`${product.name} view ${activeImage + 1}`}
                eager
                className="w-full h-full object-cover"
              />
            </div>
            <span className="absolute bottom-3 right-3 px-2.5 py-1 bg-[#1C191A]/75 text-white text-xs rounded-md inline-flex items-center gap-1.5 pointer-events-none">
              <ZoomIn className="w-3.5 h-3.5" />
              <span>{zoomed ? 'Click to reset' : 'Hover or tap to zoom'}</span>
            </span>
          </div>

          {product.images.length > 1 && (
            <div className="flex items-center gap-3">
              {product.images.map((img, i) => (
                <button
                  key={`${img}-${i}`}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  className={`w-20 h-16 rounded-lg overflow-hidden border-2 transition-all ${
                    activeImage === i ? 'border-[#9D2948]' : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <ResilientImage
                    src={img}
                    alt={`${product.name} thumbnail ${i + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Purchase Module */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#6B5F63] mb-2">
              <span>{product.category}</span>
              <span aria-hidden="true">·</span>
              <span>SKU {product.sku}</span>
              {product.badge && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#9D2948]">{product.badge}</span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl text-[#1C191A] leading-tight">
              {product.name}
            </h1>

            <div className="flex items-center gap-2 mt-2.5 text-sm text-[#3F393B]">
              <Star className="w-4 h-4 fill-[#9D2948] text-[#9D2948]" />
              <span className="font-semibold tabular-nums">{product.rating.toFixed(1)}</span>
              <span className="text-[#6B5F63] tabular-nums">({reviews.length} verified reviews)</span>
            </div>
          </div>

          {/* INR Pricing & GST */}
          <div className="p-4 bg-[#F6F1EC] rounded-xl border border-[#EAE0D8] space-y-1">
            <div className="flex items-baseline gap-3 tabular-nums">
              <span className="text-2xl font-semibold text-[#1C191A]">
                {formatInr(product.price)}
              </span>
              {product.mrp > product.price && (
                <span className="text-sm text-[#8E8285] line-through">
                  MRP {formatInr(product.mrp)}
                </span>
              )}
              {product.discountPercent > 0 && (
                <span className="text-sm font-semibold text-[#9D2948]">
                  Save {product.discountPercent}%
                </span>
              )}
            </div>
            <p className="text-xs text-[#5C5356]">
              + {product.gstRate}% GST calculated transparently at checkout · Stock status:{' '}
              <strong className={product.stock > 0 ? 'text-emerald-800' : 'text-[#9D2948]'}>
                {product.stock > 5
                  ? `In Stock (${product.stock} ready)`
                  : product.stock > 0
                  ? `Only ${product.stock} left`
                  : 'Currently Out of Stock'}
              </strong>
            </p>
          </div>

          {/* Colour Selector */}
          {product.colors.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#1C191A]">
                Shade: <span className="font-normal text-[#5C5356]">{selectedColor}</span>
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                {product.colors.map((c) => {
                  const active = selectedColor === c.name;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => {
                        setSelectedColor(c.name);
                        if (c.image) {
                          const imgIdx = product.images.indexOf(c.image);
                          if (imgIdx >= 0) setActiveImage(imgIdx);
                        }
                      }}
                      className={`px-3 py-2 rounded-lg border text-xs font-medium inline-flex items-center gap-2 transition-colors ${
                        active
                          ? 'border-[#9D2948] bg-[#F4E6E8]/60 text-[#1C191A]'
                          : 'border-[#DDD1C7] bg-white text-[#3F393B] hover:border-[#9D2948]/50'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#1C191A]">
                Size / Variant: <span className="font-normal text-[#5C5356]">{selectedSize}</span>
              </p>
              <button
                type="button"
                onClick={() => setShowSizeGuide((v) => !v)}
                className="text-xs text-[#9D2948] hover:underline inline-flex items-center gap-1"
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>Size Guide</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSelectedSize(sz)}
                  className={`min-w-[48px] min-h-[40px] px-3.5 rounded-lg border text-xs font-medium transition-colors ${
                    selectedSize === sz
                      ? 'bg-[#1C191A] text-white border-[#1C191A]'
                      : 'bg-white text-[#1C191A] border-[#DDD1C7] hover:border-[#1C191A]'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
            {showSizeGuide && (
              <div className="p-3 bg-[#F6F1EC] rounded-lg border border-[#EAE0D8] text-xs text-[#3F393B] space-y-1">
                <p className="font-semibold text-[#1C191A]">Indian Women’s Measurement Guide (Inches)</p>
                <p>XS: Bust 32 · Waist 26 | S: Bust 34 · Waist 28 | M: Bust 36 · Waist 30</p>
                <p>L: Bust 38 · Waist 32 | XL: Bust 40 · Waist 34 | XXL: Bust 42 · Waist 36</p>
              </div>
            )}
          </div>

          {/* Quantity & Primary Actions */}
          <div className="flex items-center gap-3 pt-1">
            <div className="inline-flex items-center border border-[#DDD1C7] rounded-lg bg-white h-11">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="w-10 h-full flex items-center justify-center text-[#3F393B] hover:text-[#9D2948]"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-8 text-center text-sm font-medium tabular-nums">{qty}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQty((q) => Math.min(product.stock || 1, q + 1))}
                className="w-10 h-full flex items-center justify-center text-[#3F393B] hover:text-[#9D2948]"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={product.stock <= 0}
              onClick={() => handleAdd(false)}
              className="flex-1 h-11 bg-[#9D2948] hover:bg-[#7D1E38] text-white text-sm font-medium rounded-lg inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-45"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{product.stock > 0 ? 'Add to Bag' : 'Out of Stock'}</span>
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label="Save to wishlist"
              className="w-11 h-11 rounded-lg border border-[#DDD1C7] bg-white flex items-center justify-center hover:border-[#9D2948] transition-colors"
            >
              <Heart className={`w-5 h-5 ${wishlisted ? 'fill-[#9D2948] text-[#9D2948]' : 'text-[#3F393B]'}`} />
            </button>
          </div>

          <button
            type="button"
            disabled={product.stock <= 0}
            onClick={() => handleAdd(true)}
            className="w-full h-11 border border-[#1C191A] text-[#1C191A] hover:bg-[#1C191A] hover:text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-45"
          >
            Buy Now (UPI / Card / COD)
          </button>

          {/* PIN Code Delivery Check */}
          <form onSubmit={checkPincode} className="p-4 bg-white rounded-xl border border-[#EAE0D8] space-y-2.5">
            <label htmlFor="pin-check" className="text-xs font-semibold text-[#1C191A] flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-[#9D2948]" />
              <span>Check Delivery &amp; COD Availability</span>
            </label>
            <div className="flex gap-2">
              <input
                id="pin-check"
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="Enter 6-digit PIN (e.g. 713217)"
                className="flex-1 px-3 py-2 border border-[#DDD1C7] rounded-lg text-sm font-mono focus:outline-none focus:border-[#9D2948]"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-[#F1EAE4] hover:bg-[#E7DDD4] text-[#1C191A] text-xs font-medium rounded-lg"
              >
                Check
              </button>
            </div>
            <p className="text-xs text-[#5C5356]">{deliveryNote}</p>
          </form>

          {/* Description & Highlights */}
          <div className="space-y-4 pt-2 border-t border-[#E9E0DA]">
            <p className="text-sm text-[#3F393B] leading-relaxed">{product.description}</p>
            <ul className="space-y-2">
              {product.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2 text-xs sm:text-sm text-[#3F393B]">
                  <Check className="w-4 h-4 text-[#9D2948] shrink-0 mt-0.5" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-2 text-xs text-[#6B5F63] pt-1">
              <ShieldCheck className="w-4 h-4 text-[#9D2948]" />
              <span>100% authentic craftsmanship · Easy 14-day return &amp; exchange</span>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-16 pt-12 border-t border-[#E9E0DA] grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-2xl text-[#1C191A]">Customer Reviews</h2>
          <p className="text-sm text-[#5C5356]">
            Rated {product.rating.toFixed(1)} out of 5 across verified Indian deliveries.
          </p>

          <form onSubmit={handleReviewSubmit} className="p-5 bg-[#F6F1EC] rounded-xl border border-[#EAE0D8] space-y-3">
            <h3 className="text-sm font-semibold text-[#1C191A]">Write a Review</h3>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`Rate ${star} stars`}
                  onClick={() => setReviewRating(star)}
                  className="p-1"
                >
                  <Star
                    className={`w-5 h-5 ${
                      star <= reviewRating ? 'fill-[#9D2948] text-[#9D2948]' : 'text-[#C8BCB6]'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Share fit, fabric feel, or skincare results..."
              className="w-full p-3 bg-white border border-[#DDD1C7] rounded-lg text-sm focus:outline-none focus:border-[#9D2948]"
            />
            <button
              type="submit"
              className="px-5 py-2 bg-[#1C191A] hover:bg-[#9D2948] text-white text-xs font-medium rounded-lg transition-colors"
            >
              Submit Review
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {reviews.length === 0 ? (
            <p className="text-sm text-[#5C5356]">Be the first patron to review this creation.</p>
          ) : (
            reviews.map((rev) => (
              <article key={rev.id} className="p-5 bg-white rounded-xl border border-[#EAE0D8] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#1C191A]">{rev.authorName}</span>
                  <span className="text-xs text-[#6B5F63]">{rev.city}</span>
                </div>
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-[#9D2948] text-[#9D2948]" />
                  ))}
                </div>
                <p className="text-sm text-[#3F393B] leading-relaxed">{rev.comment}</p>
              </article>
            ))
          )}
        </div>
      </section>

      {/* Related Products */}
      <section className="mt-16 pt-12 border-t border-[#E9E0DA]">
        <h2 className="font-display text-2xl text-[#1C191A] mb-6">Pair It With</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {related.map((item) => (
            <ProductCard key={item.id} product={item} />
          ))}
        </div>
      </section>

      {/* Mobile Sticky Bottom Buy Bar */}
      <div className="md:hidden fixed bottom-14 left-0 right-0 z-30 bg-[#FCFBF9]/95 backdrop-blur-md border-t border-[#E9E0DA] px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="tabular-nums">
          <p className="text-xs text-[#6B5F63] truncate max-w-[160px]">{product.name}</p>
          <p className="text-sm font-semibold text-[#1C191A]">{formatInr(product.price)}</p>
        </div>
        <button
          type="button"
          disabled={product.stock <= 0}
          onClick={() => handleAdd(false)}
          className="px-5 py-2.5 bg-[#9D2948] text-white text-xs font-medium rounded-lg whitespace-nowrap shrink-0"
        >
          Add to Bag
        </button>
      </div>
    </div>
  );
}
