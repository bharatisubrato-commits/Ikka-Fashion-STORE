import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Breadcrumbs } from '../components/Breadcrumbs.tsx';
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard.tsx';
import { useStore } from '../context/StoreContext.tsx';
import { usePageSeo } from '../lib/seo.ts';
import type { ProductCategory } from '../types/shop.ts';

type ShopCategoryFilter = 'All' | 'Beauty' | ProductCategory;

const CATEGORIES: ShopCategoryFilter[] = [
  'All',
  'Handloom Sarees',
  'Beauty',
  'Ethnic Wear',
  'Festive & Bridal',
  'Botanical Skincare',
  'Clean Makeup',
];

export function ShopPage() {
  const { products, productsLoading, currentPath, searchQuery, setSearchQuery, navigate } = useStore();
  const [selectedCategory, setSelectedCategory] = useState<ShopCategoryFilter>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'rating' | 'discount'>('featured');
  const [maxPrice, setMaxPrice] = useState<number>(16000);
  const [inStockOnly, setInStockOnly] = useState(false);

  usePageSeo({
    title: 'Shop All Women’s Fashion & Clean Beauty | Ikka Fashion India',
    description:
      'Browse handloom sarees, Chanderi kurtas, bridal lehengas, hair care elixirs, and saffron botanical beauty in INR. Filter by category, price, and availability.',
  });

  useEffect(() => {
    const queryPart = currentPath.split('?')[1] || '';
    const params = new URLSearchParams(queryPart);
    const cat = params.get('category');
    const q = params.get('q');
    if (cat && CATEGORIES.includes(cat as ShopCategoryFilter)) {
      setSelectedCategory(cat as ShopCategoryFilter);
    } else if (!cat) {
      setSelectedCategory('All');
    }
    setSearchQuery(q ?? '');
    if (!cat && !q) {
      setMaxPrice(16000);
      setInStockOnly(false);
    }
  }, [currentPath, setSearchQuery]);

  const filteredProducts = useMemo(() => {
    const cleanQ = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory === 'Beauty') {
        if (p.category !== 'Botanical Skincare' && p.category !== 'Clean Makeup') return false;
      } else if (selectedCategory !== 'All' && p.category !== selectedCategory) {
        return false;
      }
      if (p.price > maxPrice) return false;
      if (inStockOnly && p.stock <= 0) return false;
      if (
        cleanQ &&
        !`${p.name} ${p.category} ${p.subCategory} ${p.description}`.toLowerCase().includes(cleanQ)
      ) {
        return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') sorted.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-desc') sorted.sort((a, b) => b.price - a.price);
    else if (sortBy === 'rating') sorted.sort((a, b) => b.rating - a.rating);
    else if (sortBy === 'discount') sorted.sort((a, b) => b.discountPercent - a.discountPercent);
    else sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
    return sorted;
  }, [products, selectedCategory, maxPrice, inStockOnly, searchQuery, sortBy]);

  const handleSelectCategory = (cat: ShopCategoryFilter) => {
    setSelectedCategory(cat);
    const nextUrl = cat === 'All' ? '/shop' : `/shop?category=${encodeURIComponent(cat)}`;
    navigate(nextUrl);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'Shop' }]} />

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-[#E9E0DA]">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl text-[#1C191A]">
            {selectedCategory === 'All' ? 'All Creations' : selectedCategory}
          </h1>
          <p className="text-sm text-[#5C5356] mt-1 tabular-nums">
            Showing {filteredProducts.length} of {products.length} curated pieces · Prices in INR
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#6B5F63] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search kurtas, sarees, serum..."
              aria-label="Filter products by keyword"
              className="w-full pl-9 pr-8 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm text-[#1C191A] focus:outline-none focus:border-[#9D2948]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B5F63] hover:text-[#1C191A]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort products"
            className="px-3 py-2 bg-white border border-[#DDD1C7] rounded-lg text-sm text-[#1C191A] focus:outline-none focus:border-[#9D2948]"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating">Customer Rating</option>
            <option value="discount">Biggest Savings</option>
          </select>
        </div>
      </div>

      {/* Category Filter Strip + Price & Stock Controls */}
      <div className="py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => handleSelectCategory(cat)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                selectedCategory === cat
                  ? 'bg-[#1C191A] text-white'
                  : 'bg-[#F1EAE4] text-[#3F393B] hover:bg-[#E7DDD4]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-[#3F393B]">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#9D2948]" />
            <label htmlFor="price-cap" className="whitespace-nowrap">
              Max Price: <strong className="tabular-nums">₹{maxPrice.toLocaleString('en-IN')}</strong>
            </label>
            <input
              id="price-cap"
              type="range"
              min={1000}
              max={16000}
              step={500}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-28 accent-[#9D2948]"
            />
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="accent-[#9D2948] w-4 h-4 rounded"
            />
            <span>In stock only</span>
          </label>
        </div>
      </div>

      {/* Product Grid */}
      {productsLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <ProductCardSkeleton key={idx} />
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="py-20 text-center bg-[#F6F1EC] rounded-2xl border border-[#EAE0D8] mt-4 px-6">
          <p className="font-display text-2xl text-[#1C191A] mb-2">No matching creations found</p>
          <p className="text-sm text-[#5C5356] mb-6">
            Try clearing your search term or widening the price range.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('All');
              setSearchQuery('');
              setMaxPrice(16000);
              setInStockOnly(false);
              navigate('/shop');
            }}
            className="px-5 py-2.5 bg-[#9D2948] text-white text-sm font-medium rounded-lg hover:bg-[#7D1E38] transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-2">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
