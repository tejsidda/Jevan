'use client';

import { useRef } from 'react';
import { useStore } from '@/store/useStore';
import { ProductCard, ProductCardSkeleton } from './ProductCard';
import { motion, AnimatePresence } from 'motion/react';

export const RecommendationsRail = () => {
  const { recommendations, isRailLoading, hasInteracted } = useStore();
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollContainerRef.current) {
      const scrollAmount = window.innerWidth * 0.5;
      scrollContainerRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  return (
    <section className="w-full py-20 bg-[#FDFDFD] my-12 border-y border-neutral-100 overflow-hidden relative">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-10">
          <div>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tighter text-neutral-900 uppercase">For You</h2>
            <p className="text-xs md:text-sm text-neutral-500 mt-2 font-medium tracking-wide uppercase">Real-time dynamic ranking</p>
          </div>

          <div className="flex gap-6">
            <button
              onClick={() => scroll('left')}
              className="text-[10px] font-bold tracking-[0.2em] uppercase text-neutral-400 hover:text-neutral-900 transition-colors"
            >
              Prev
            </button>
            <button
              onClick={() => scroll('right')}
              className="text-[10px] font-bold tracking-[0.2em] uppercase text-neutral-400 hover:text-neutral-900 transition-colors"
            >
              Next
            </button>
          </div>
        </div>

        <div className="relative">
          {!hasInteracted && recommendations.length === 0 ? (
            <div className="w-full aspect-[21/9] md:aspect-[32/9] bg-neutral-50/50 border border-neutral-100 flex flex-col items-center justify-center text-center p-8 transition-opacity">
              <div className="text-sm font-bold tracking-[0.2em] uppercase text-neutral-900 mb-3">Awaiting Signals</div>
              <p className="text-xs text-neutral-500 tracking-wide">Keep browsing to receive personalized recommendations.</p>
            </div>
          ) : (
            <div
              ref={scrollContainerRef}
              className="flex overflow-x-auto gap-4 md:gap-8 pb-8 pt-4 snap-x snap-mandatory hide-scrollbar -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
            >
              <AnimatePresence mode="popLayout">
                {isRailLoading ? (
                  Array.from({ length: 6 }).map((_, idx) => (
                    <div key={`skeleton-${idx}`} className="w-[60vw] sm:w-[240px] lg:w-[280px] snap-start shrink-0">
                      <ProductCardSkeleton />
                    </div>
                  ))
                ) : (
                  recommendations.map((product) => (
                    <motion.div
                      key={product.id}
                      layout
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.4, ease: 'easeOut' }}
                      className="w-[60vw] sm:w-[240px] lg:w-[280px] snap-start shrink-0"
                    >
                      <ProductCard product={product} isRecommendation />
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
