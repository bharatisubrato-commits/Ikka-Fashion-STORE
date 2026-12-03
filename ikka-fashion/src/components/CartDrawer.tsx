import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatInr } from '../lib/seo.ts';
import { ResilientImage } from './ResilientImage.tsx';

export function CartDrawer() {
  const {
    cart,
    cartCount,
    cartSubtotal,
    isCartOpen,
    setCartOpen,
    updateCartQty,
    removeFromCart,
    navigate,
  } = useStore();

  if (!isCartOpen) return null;

  const freeShippingThreshold = 1499;
  const remainingForFree = Math.max(0, freeShippingThreshold - cartSubtotal);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Bag">
      <div
        className="fixed inset-0 bg-[#1C191A]/45 backdrop-blur-xs"
        onClick={() => setCartOpen(false)}
      />

      <aside className="relative z-10 w-full max-w-md bg-[#FCFBF9] h-full flex flex-col shadow-2xl border-l border-[#E9E0DA]">
        <div className="px-6 py-4 border-b border-[#E9E0DA] flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl text-[#1C191A]">Shopping Bag</h2>
            <p className="text-xs text-[#5C5356] tabular-nums">{cartCount} item(s) selected</p>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close bag"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#5C5356] hover:text-[#1C191A] rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free shipping indicator */}
        <div className="px-6 py-3 bg-[#F4E6E8]/60 border-b border-[#E8CED2] text-xs text-[#3F393B]">
          {remainingForFree === 0 ? (
            <span>Complimentary pan-India shipping unlocked on your bag.</span>
          ) : (
            <span>
              Add <strong className="tabular-nums text-[#9D2948]">{formatInr(remainingForFree)}</strong> more for complimentary pan-India shipping.
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {cart.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <ShoppingBag className="w-10 h-10 mx-auto text-[#8E8285]" />
              <p className="font-display text-lg text-[#1C191A]">Your bag is empty</p>
              <p className="text-sm text-[#5C5356]">
                Explore Bengal handloom sarees, Chanderi kurtas, and botanical skincare.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/shop');
                }}
                className="px-6 py-2.5 bg-[#9D2948] text-white text-sm font-medium rounded-lg hover:bg-[#7D1E38] transition-colors"
              >
                Browse Collection
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={`${item.productId}-${item.size}-${item.color}`}
                className="flex gap-4 pb-4 border-b border-[#EAE0D8]"
              >
                <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#F6F1EC] shrink-0">
                  <ResilientImage
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCartOpen(false);
                        navigate(`/product/${item.slug}`);
                      }}
                      className="text-sm font-medium text-[#1C191A] hover:text-[#9D2948] text-left truncate"
                    >
                      {item.name}
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removeFromCart(item.productId, item.size, item.color)}
                      className="text-[#8E8285] hover:text-[#9D2948] p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#6B5F63] mt-0.5">
                    {item.size} · {item.color}
                  </p>
                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-[#DDD1C7] rounded-lg bg-white">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() =>
                          updateCartQty(item.productId, item.size, item.color, item.quantity - 1)
                        }
                        className="w-8 h-8 flex items-center justify-center text-[#3F393B] hover:text-[#9D2948]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center text-xs font-medium tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() =>
                          updateCartQty(item.productId, item.size, item.color, item.quantity + 1)
                        }
                        className="w-8 h-8 flex items-center justify-center text-[#3F393B] hover:text-[#9D2948]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold text-[#1C191A] tabular-nums">
                      {formatInr(item.price * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-6 border-t border-[#E9E0DA] bg-[#F6F1EC] space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#5C5356]">Merchandise Subtotal</span>
              <span className="font-semibold text-[#1C191A] tabular-nums">
                {formatInr(cartSubtotal)}
              </span>
            </div>
            <p className="text-xs text-[#6B5F63]">
              Coupons (try <span className="font-mono text-[#1C191A]">IKKA10</span>) and GST are calculated at checkout.
            </p>
            <button
              type="button"
              onClick={() => {
                setCartOpen(false);
                navigate('/checkout');
              }}
              className="w-full py-3 bg-[#9D2948] hover:bg-[#7D1E38] text-white text-sm font-medium rounded-lg transition-colors"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
