import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Filter, X, Star, CheckCircle, SlidersHorizontal } from 'lucide-react';

interface AdvancedFiltersProps {
  priceRange: [number, number];
  setPriceRange: (range: [number, number]) => void;
  minRating: number;
  setMinRating: (rating: number) => void;
  onlyVerified: boolean;
  setOnlyVerified: (verified: boolean) => void;
  isOpen: boolean;
  onClose: () => void;
}

const AdvancedFilters: React.FC<AdvancedFiltersProps> = ({
  priceRange,
  setPriceRange,
  minRating,
  setMinRating,
  onlyVerified,
  setOnlyVerified,
  isOpen,
  onClose
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[110] lg:hidden"
          />

          {/* Sidebar / Panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed right-0 top-0 h-full w-full max-w-xs bg-slate-800 border-l border-slate-700 z-[120] p-6 shadow-2xl overflow-y-auto"
          >
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-indigo-400" />
                Filtros Avançados
              </h3>
              <button
                onClick={onClose}
                className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-8">
              {/* Price Range */}
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest">
                  Faixa de Preço (MT)
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-[10px] text-slate-500 block mb-1">Mínimo</span>
                    <input
                      type="number"
                      value={priceRange[0]}
                      onChange={(e) => setPriceRange([Number(e.target.value), priceRange[1]])}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-sm outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block mb-1">Máximo</span>
                    <input
                      type="number"
                      value={priceRange[1]}
                      onChange={(e) => setPriceRange([priceRange[0], Number(e.target.value)])}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-sm outline-none focus:border-indigo-500 transition-colors"
                    />
                  </div>
                </div>
                <input
                  type="range"
                  min="0"
                  max="10000"
                  step="100"
                  value={priceRange[1]}
                  onChange={(e) => setPriceRange([priceRange[0], Number(e.target.value)])}
                  className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                />
              </div>

              {/* Rating */}
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest">
                  Avaliação Mínima
                </label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      onClick={() => setMinRating(star === minRating ? 0 : star)}
                      className={`p-2 rounded-lg border transition-all ${
                        star <= minRating
                          ? 'bg-amber-500/10 border-amber-500/50 text-amber-400'
                          : 'bg-slate-900 border-slate-700 text-slate-500 hover:border-slate-600'
                      }`}
                    >
                      <Star className={`w-5 h-5 ${star <= minRating ? 'fill-current' : ''}`} />
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-slate-500">
                  {minRating === 0 ? 'Qualquer avaliação' : `Apenas ${minRating} estrelas ou mais`}
                </p>
              </div>

              {/* Verification Status */}
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest">
                  Status do Vendedor
                </label>
                <button
                  onClick={() => setOnlyVerified(!onlyVerified)}
                  className={`w-full flex items-center justify-between p-4 rounded-xl border transition-all ${
                    onlyVerified
                      ? 'bg-indigo-600/10 border-indigo-500/50 text-indigo-400'
                      : 'bg-slate-900 border-slate-700 text-slate-500 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <CheckCircle className={`w-5 h-5 ${onlyVerified ? 'text-indigo-400' : 'text-slate-600'}`} />
                    <span className="text-sm font-bold">Apenas Verificados</span>
                  </div>
                  <div className={`w-10 h-5 rounded-full relative transition-colors ${onlyVerified ? 'bg-indigo-600' : 'bg-slate-700'}`}>
                    <motion.div
                      animate={{ x: onlyVerified ? 20 : 4 }}
                      className="absolute top-1 w-3 h-3 bg-white rounded-full"
                    />
                  </div>
                </button>
              </div>

              {/* Reset Button */}
              <button
                onClick={() => {
                  setPriceRange([0, 10000]);
                  setMinRating(0);
                  setOnlyVerified(false);
                }}
                className="w-full py-3 text-sm font-bold text-slate-400 hover:text-white transition-colors border border-slate-700 rounded-xl hover:bg-slate-700/50"
              >
                Limpar Filtros
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default AdvancedFilters;
