'use client';

import { useEffect, useRef, useState } from 'react';
import { Product } from '@/data/products';
import { getImageColor } from '@/lib/getImageColor';
import { useStore } from '@/store/useStore';
import { motion, AnimatePresence } from 'motion/react';

interface ProductCardProps {
  product: Product;
  index?: number;
  isRecommendation?: boolean;
}

export const ProductCard = ({ product, index = 0, isRecommendation = false }: ProductCardProps) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const logEvent = useStore(state => state.logEvent);
  const addToCart = useStore(state => state.addToCart);
  const cartQuantity = useStore(state => state.cart.filter(p => p.id === product.id).length);
  const [justAdded, setJustAdded] = useState(false);
  const addedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const imageColor = getImageColor(product.id);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    addToCart(product);
    setJustAdded(true);
    if (addedTimeoutRef.current) clearTimeout(addedTimeoutRef.current);
    addedTimeoutRef.current = setTimeout(() => setJustAdded(false), 1800);
  };

  useEffect(() => {
    return () => {
      if (addedTimeoutRef.current) clearTimeout(addedTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    let startTime = 0;
    let isVisible = false;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (!isVisible) {
              isVisible = true;
              startTime = Date.now();
            }
          } else {
            if (isVisible) {
              isVisible = false;
              const dwellTimeMs = Date.now() - startTime;
              if (dwellTimeMs > 800) {
                logEvent({
                  event_type: 'view_item',
                  product_id: product.id,
                  category: product.category,
                  dwell_time_ms: dwellTimeMs,
                });
              }
            }
          }
        });
      },
      { threshold: 0.6 }
    );

    if (cardRef.current) observer.observe(cardRef.current);

    return () => {
      if (isVisible && startTime > 0) {
        const dwellTimeMs = Date.now() - startTime;
        if (dwellTimeMs > 800) {
          logEvent({
            event_type: 'view_item',
            product_id: product.id,
            category: product.category,
            dwell_time_ms: dwellTimeMs,
          });
        }
      }
      observer.disconnect();
    };
  }, [product, logEvent]);

  return (
    <motion.div
      layout
      ref={cardRef}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.4, type: 'tween', ease: 'easeOut', delay: Math.min(index * 0.03, 0.3) }}
      className="group relative flex flex-col cursor-pointer h-full"
    >
      <div
        className="w-full aspect-[4/5] relative overflow-hidden bg-neutral-100 mb-4 transition-transform duration-700 ease-out group-hover:scale-[1.01]"
        style={{ backgroundColor: imageColor }}
      >
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors duration-500" />

        {cartQuantity > 0 && (
          <span className="absolute top-3 left-3 min-w-[22px] h-[22px] px-1.5 flex items-center justify-center bg-neutral-900 text-white text-[10px] font-bold tracking-wider">
            {cartQuantity}
          </span>
        )}

        <AnimatePresence>
          {justAdded && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.25 }}
              className="absolute inset-x-4 bottom-16 z-20 py-2.5 bg-emerald-600 text-white text-[10px] font-bold tracking-[0.15em] uppercase text-center shadow-lg"
            >
              Added to cart
            </motion.div>
          )}
        </AnimatePresence>

        {isRecommendation && product.score != null && (
          <span className="absolute top-3 right-3 px-2 py-1 bg-white/90 text-neutral-600 text-[9px] font-bold tracking-widest uppercase">
            match: {product.score.toFixed(2)}
          </span>
        )}
        <button
          onClick={handleAddToCart}
          className="absolute bottom-4 left-4 right-4 py-3 bg-white text-neutral-900 text-[10px] font-bold tracking-[0.15em] uppercase border border-transparent hover:border-neutral-900 transition-all duration-300 opacity-0 translate-y-4 group-hover:opacity-100 group-hover:translate-y-0"
        >
          Add To Cart
        </button>
      </div>

      <div className="flex flex-col flex-grow px-1">
        <div className="flex justify-between items-start text-sm mb-1">
          <h3 className="font-bold text-neutral-900 tracking-tight leading-tight uppercase">{product.brand}</h3>
          <span className="font-medium text-neutral-900 ml-2">${product.price.toFixed(2)}</span>
        </div>
        <h4 className="text-neutral-500 text-xs mb-3 truncate font-medium">{product.name}</h4>
        <div className="flex items-center text-neutral-400 text-[9px] font-bold tracking-widest uppercase mt-auto">
          <span>{product.category}</span>
        </div>
      </div>
    </motion.div>
  );
};

export const ProductCardSkeleton = () => (
  <div className="flex flex-col h-full animate-pulse">
    <div className="w-full aspect-[4/5] bg-neutral-200 mb-4" />
    <div className="px-1">
      <div className="flex justify-between mb-2">
        <div className="h-4 bg-neutral-200 w-1/3 rounded-none" />
        <div className="h-4 bg-neutral-200 w-1/4 rounded-none" />
      </div>
      <div className="h-3 bg-neutral-200 w-2/3 rounded-none mb-4" />
      <div className="h-2 bg-neutral-200 w-1/4 rounded-none mt-auto" />
    </div>
  </div>
);
