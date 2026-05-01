import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Product, Currency } from '../types';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { formatPrice, applyRegionalPricing, convertPrice } from '../services/currencyService';

interface FeaturedCarouselProps {
  products: Product[];
  onProductClick: (product: Product) => void;
  wishlist: { productId: string }[];
  onToggleWishlist: (e: React.MouseEvent, product: Product) => void;
  currency: Currency;
  userCountry: string;
}

const FeaturedCarousel: React.FC<FeaturedCarouselProps> = ({
  products,
  onProductClick,
  wishlist,
  onToggleWishlist,
  currency,
  userCountry
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(0);

  const nextSlide = () => {
    setDirection(1);
    setCurrentIndex((prev) => (prev + 1) % products.length);
  };

  const prevSlide = () => {
    setDirection(-1);
    setCurrentIndex((prev) => (prev - 1 + products.length) % products.length);
  };

  useEffect(() => {
    const timer = setInterval(nextSlide, 8000);
    return () => clearInterval(timer);
  }, [products.length]);

  const variants = {
    enter: (direction: number) => ({
      x: direction > 0 ? 500 : -500,
      opacity: 0,
    }),
    center: {
      zIndex: 1,
      x: 0,
      opacity: 1,
    },
    exit: (direction: number) => ({
      zIndex: 0,
      x: direction < 0 ? 500 : -500,
      opacity: 0,
    }),
  };

  const currentProduct = products[currentIndex];
  const adjustedPriceUSD = applyRegionalPricing(currentProduct.price, userCountry);
  const finalPrice = convertPrice(adjustedPriceUSD, currency);

  return (
    <div className="relative mb-20">
      <div className="flex items-center justify-between mb-8 px-4">
        <div className="flex flex-col">
          <motion.h2 
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            className="text-3xl font-black text-white flex items-center gap-3"
          >
            <Star className="w-8 h-8 text-yellow-500 fill-current" />
            Produtos em Destaque
          </motion.h2>
          <p className="text-slate-400 text-sm mt-1 uppercase tracking-[0.2em] font-bold">Seleção Premium Prime X</p>
        </div>
        
        <div className="flex items-center gap-2">
          <button 
            onClick={prevSlide}
            className="p-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700 transition-all"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button 
            onClick={nextSlide}
            className="p-3 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-600/20"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="relative min-h-[500px] md:min-h-[450px]">
        <AnimatePresence initial={false} custom={direction} mode="wait">
          <motion.div
            key={currentIndex}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{
              x: { type: "spring", stiffness: 300, damping: 30 },
              opacity: { duration: 0.3 }
            }}
            className="w-full"
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-0 bg-slate-800/40 backdrop-blur-3xl border border-white/5 rounded-3xl overflow-hidden shadow-2xl relative group">
              {/* Product Visual */}
              <div className="relative aspect-video lg:aspect-auto h-full overflow-hidden">
                <motion.img 
                  initial={{ scale: 1.1 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: 10, repeat: Infinity, repeatType: "reverse" }}
                  src={currentProduct.image} 
                  className="w-full h-full object-cover" 
                  alt={currentProduct.title} 
                />
                <div className="absolute inset-0 bg-gradient-to-r from-slate-900 via-transparent to-transparent hidden lg:block" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent lg:hidden" />
                
                <div className="absolute bottom-6 left-6">
                  <span className="px-4 py-1.5 bg-indigo-600 text-white text-[10px] font-black rounded-full uppercase tracking-[0.2em] shadow-2xl">
                    {currentProduct.category}
                  </span>
                </div>
              </div>

              {/* Product Info */}
              <div className="p-8 md:p-12 flex flex-col justify-center space-y-8 bg-slate-900/40 lg:bg-transparent">
                <div className="space-y-4">
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="flex items-center gap-2"
                  >
                    <div className="flex text-yellow-500">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className={`w-4 h-4 ${i < Math.floor(currentProduct.rating) ? 'fill-current' : 'opacity-30'}`} />
                      ))}
                    </div>
                    <span className="text-white text-sm font-black">{currentProduct.rating}</span>
                    <span className="text-slate-500 text-xs font-bold uppercase">| {currentProduct.sales} Membros</span>
                  </motion.div>

                  <motion.h3 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="text-4xl md:text-5xl font-black text-white leading-[1.1] tracking-tight"
                  >
                    {currentProduct.title}
                  </motion.h3>
                </div>

                <motion.p 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="text-slate-400 text-lg leading-relaxed line-clamp-3 font-medium"
                >
                  {currentProduct.description}
                </motion.p>

                <motion.div 
                   initial={{ opacity: 0, y: 20 }}
                   animate={{ opacity: 1, y: 0 }}
                   transition={{ delay: 0.5 }}
                   className="flex flex-wrap items-center justify-between gap-6 pt-8 border-t border-white/5"
                >
                  <div className="flex flex-col">
                    <span className="text-indigo-400 text-[10px] font-black uppercase tracking-[0.3em] mb-1">Acesso Imediato</span>
                    <span className="text-4xl font-black text-white tracking-tighter">
                      {formatPrice(finalPrice, currency)}
                    </span>
                  </div>
                  <button 
                    onClick={() => onProductClick(currentProduct)}
                    className="group/btn relative px-10 py-5 bg-indigo-600 text-white font-black rounded-2xl hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-600/20 active:scale-95 overflow-hidden"
                  >
                    <span className="relative z-10 flex items-center gap-2">
                      OBTER AGORA <ChevronRight className="w-5 h-5 group-hover/btn:translate-x-1 transition-transform" />
                    </span>
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover/btn:translate-x-full transition-transform duration-700" />
                  </button>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Control Dots */}
      <div className="flex justify-center gap-3 mt-10">
        {products.map((_, idx) => (
          <button
            key={idx}
            onClick={() => {
              setDirection(idx > currentIndex ? 1 : -1);
              setCurrentIndex(idx);
            }}
            className={`h-1.5 rounded-full transition-all duration-500 ${
              idx === currentIndex ? 'w-12 bg-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.5)]' : 'w-3 bg-slate-800 hover:bg-slate-700'
            }`}
          />
        ))}
      </div>
    </div>
  );
};

export default FeaturedCarousel;
