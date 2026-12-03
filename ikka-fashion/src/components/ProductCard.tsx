import { Heart, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../context/StoreContext.tsx';
import { formatInr } from '../lib/seo.ts';
import type { Product } from '../types/shop.ts';
import { ResilientImage } from './ResilientImage.tsx';

export function ProductCard({ product }: { product: Product }) {
  const { navigate, addToCart, toggleWishlist, isWishlisted } = useStore();
  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const wishlisted = isWishlisted(product.id);
  const outOfStock = product.stock <= 0;

  const activeColor = product.colors[selectedColorIdx] || product.colors[0];
  const displayImage = activeColor?.image || product.images[0];

  return (
    <article className="group flex flex-col bg-[#F6F1EC] rounded-xl overflow-hidden border border-[#EAE0D8] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] bg-[#EFE8E2] overflow-hidden">
        <button
          type="button"
          onClick={() => navigate(`/product/${product.slug}`)}
          className="w-full h-full block text-left focus-visible:outline-2 focus-visible:outline-[#9D2948]"
          aria-label={`View ${product.name}`}
        >
          <ResilientImage
            src={displayImage}
            alt={`${product.name} — ${activeColor?.name || product.category}`}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </button>

        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className="absolute top-2 right-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-[#FCFBF9]/90 text-[#1C191A] hover:text-[#9D2948] transition-colors shadow-sm"
        >
          <Heart className={`w-4 h-4 ${wishlisted ? 'fill-[#9D2948] text-[#9D2948]' : ''}`} />
        </button>
      </div>

      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-2 text-xs text-[#6B5F63] truncate">
              <span>{product.category}</span>
              {product.badge && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#9D2948]">{product.badge}</span>
                </>
              )}
            </div>

            {product.colors.length > 1 && (
              <div className="flex items-center gap-1.5 shrink-0" aria-label="Colour variants">
                {product.colors.slice(0, 5).map((col, idx) => (
                  <button
                    key={col.name}
                    type="button"
                    title={col.name}
                    aria-label={`Select ${col.name} variant`}
                    onClick={() => setSelectedColorIdx(idx)}
                    className={`w-3.5 h-3.5 rounded-full border transition-transform ${
                      idx === selectedColorIdx
                        ? 'border-[#9D2948] scale-115 ring-1 ring-[#9D2948]/40'
                        : 'border-black/20 hover:scale-110'
                    }`}
                    style={{ backgroundColor: col.hex }}
                  />
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate(`/product/${product.slug}`)}
            className="text-left font-display text-base sm:text-lg font-medium text-[#1C191A] group-hover:text-[#9D2948] transition-colors line-clamp-1"
          >
            {product.name}
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#E6DCD4]">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-sm sm:text-base font-semibold text-[#1C191A]">
              {formatInr(product.price)}
            </span>
            {product.mrp > product.price && (
              <span className="text-xs text-[#8E8285] line-through">
                {formatInr(product.mrp)}
              </span>
            )}
            {product.discountPercent > 0 && (
              <span className="text-xs font-medium text-[#9D2948]">
                {product.discountPercent}% off
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() =>
              addToCart({
                productId: product.id,
                slug: product.slug,
                name: product.name,
                image: displayImage,
                price: product.price,
                mrp: product.mrp,
                gstRate: product.gstRate,
                size: product.sizes[0] || 'Standard',
                color: activeColor?.name || 'Signature',
                quantity: 1,
              })
            }
            className="min-h-[38px] px-3 py-1.5 bg-[#1C191A] hover:bg-[#9D2948] text-white text-xs font-medium rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-45"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{outOfStock ? 'Sold Out' : 'Add'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="bg-[#F6F1EC] rounded-xl overflow-hidden border border-[#EAE0D8] animate-pulse">
      <div className="aspect-[4/3] bg-[#E8DFD7]" />
      <div className="p-4 space-y-3">
        <div className="h-3 w-28 bg-[#E4D9D0] rounded" />
        <div className="h-5 w-3/4 bg-[#DED2C8] rounded" />
        <div className="h-8 w-full bg-[#E4D9D0] rounded pt-2" />
      </div>
    </div>
  );
}
