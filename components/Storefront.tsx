'use client';

import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { useStore } from '@/store/useStore';
import { ProductCard, ProductCardSkeleton } from './ProductCard';
import { RecommendationsRail } from './RecommendationsRail';
import { motion, AnimatePresence } from 'motion/react';

const Hero3D = dynamic(
  () => import('./Hero3D').then((mod) => mod.Hero3D),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[60vh] md:h-[75vh] relative bg-[#0a0a0a] overflow-hidden rounded-none mt-4" />
    ),
  }
);

export const Storefront = () => {
  const {
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    cart,
    gridProducts,
    isGridLoading,
    catalogLoaded,
    catalogError,
    categories,
    loadCatalog,
  } = useStore();

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const categoryFilters = ['All', ...categories];

  return (
    <div className="min-h-screen bg-[#FDFDFD] text-neutral-900 font-sans selection:bg-neutral-900 selection:text-white pb-24">
      <header className="sticky top-0 z-50 bg-[#FDFDFD]/90 backdrop-blur-xl border-b border-neutral-200/50">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="font-bold text-xl tracking-[0.2em] uppercase">
            ENGINE<span className="text-neutral-400">®</span>
          </div>

          <div className="flex-1 max-w-md mx-8 relative hidden md:block">
            <input
              type="text"
              className="block w-full px-0 py-2 bg-transparent border-b border-neutral-300 focus:border-neutral-900 focus:outline-none transition-colors text-[11px] tracking-widest uppercase placeholder-neutral-400 rounded-none"
              placeholder="Search catalog..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-4">
            <button className="text-[10px] font-bold tracking-[0.2em] uppercase hover:text-neutral-500 transition-colors">
              [ Cart {cart.length} ]
            </button>
          </div>
        </div>
      </header>

      <main>
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
          <Hero3D />
        </div>

        <RecommendationsRail />

        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 mt-20">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between mb-16 gap-8">
            <h2 className="text-4xl font-bold tracking-tighter uppercase">Collection</h2>

            {catalogLoaded && (
              <div className="flex overflow-x-auto hide-scrollbar gap-8 pb-2 lg:pb-0 border-b border-neutral-200">
                {categoryFilters.map((category) => (
                  <button
                    key={category}
                    onClick={() => setSelectedCategory(category)}
                    className={`pb-4 text-[10px] font-bold tracking-[0.2em] uppercase whitespace-nowrap transition-all relative ${
                      selectedCategory === category
                        ? 'text-neutral-900'
                        : 'text-neutral-400 hover:text-neutral-600'
                    }`}
                  >
                    {category}
                    {selectedCategory === category && (
                      <motion.div
                        layoutId="activeCategory"
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-neutral-900"
                      />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <AnimatePresence mode="popLayout">
            {catalogError ? (
              <motion.div
                key="grid-error"
                className="py-40 text-center flex flex-col items-center justify-center border border-neutral-100 bg-neutral-50/50"
              >
                <div className="text-sm font-bold tracking-widest uppercase text-neutral-900 mb-4">Catalog unavailable</div>
                <p className="text-xs text-neutral-500 tracking-wide mb-8 max-w-sm">
                  Could not reach the backend. Start it with <code className="text-neutral-700">cd backend && npm start</code>.
                </p>
              </motion.div>
            ) : isGridLoading || !catalogLoaded ? (
              <motion.div
                key="grid-skeleton"
                className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-4 gap-y-12 sm:gap-x-6 sm:gap-y-16"
              >
                {Array.from({ length: 15 }).map((_, idx) => (
                  <ProductCardSkeleton key={`grid-skel-${idx}`} />
                ))}
              </motion.div>
            ) : gridProducts.length > 0 ? (
              <motion.div
                key="grid-content"
                layout
                className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-4 gap-y-12 sm:gap-x-6 sm:gap-y-16"
              >
                {gridProducts.map((product, idx) => (
                  <ProductCard key={product.id} product={product} index={idx} />
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="grid-empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="py-40 text-center flex flex-col items-center justify-center border border-neutral-100 bg-neutral-50/50"
              >
                <div className="text-sm font-bold tracking-widest uppercase text-neutral-900 mb-4">No results found</div>
                <p className="text-xs text-neutral-500 tracking-wide mb-8 max-w-sm">We couldn&apos;t find any products matching your current filters and search query.</p>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                  }}
                  className="px-8 py-4 bg-neutral-900 text-white text-[10px] font-bold tracking-[0.2em] uppercase hover:bg-neutral-800 transition-colors"
                >
                  Reset Filters
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
};
