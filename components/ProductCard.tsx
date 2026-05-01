import React from 'react';
import { motion } from 'motion/react';
import { Product, Currency } from '../types';
import { StarIcon, VerifiedBadgeIcon } from './Icons';
import { ShieldCheck, Heart } from 'lucide-react';
import { formatPrice, applyRegionalPricing, convertPrice } from '../services/currencyService';

interface ProductCardProps {
  product: Product;
  onClick: (product: Product) => void;
  isWishlisted?: boolean;
  onToggleWishlist?: (e: React.MouseEvent, product: Product) => void;
  currency: Currency;
  userCountry: string;
}

const ProductCard: React.FC<ProductCardProps> = ({ 
  product, 
  onClick, 
  isWishlisted = false, 
  onToggleWishlist,
  currency,
  userCountry
}) => {
  const adjustedPriceUSD = applyRegionalPricing(product.price, userCountry);
  const finalPrice = convertPrice(adjustedPriceUSD, currency);

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true }}
      whileHover={{ y: -8, transition: { duration: 0.3 } }}
      className={`bg-slate-800 rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl transition-all cursor-pointer border group ${product.verified ? 'border-indigo-500/50 ring-1 ring-indigo-500/20' : 'border-slate-700'}`}
      onClick={() => onClick(product)}
    >
      <div className="relative h-56 overflow-hidden">
        <motion.img 
          whileHover={{ scale: 1.1 }}
          transition={{ duration: 0.6 }}
          src={product.image} 
          alt={product.title} 
          loading="lazy" 
          className="w-full h-full object-cover transition-opacity duration-300 group-hover:opacity-90" 
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        
        <div className="absolute top-3 right-3 flex flex-col gap-2">
          {product.isFeatured && (
            <div className="bg-yellow-500 text-slate-900 text-[10px] font-black px-3 py-1 rounded-full flex items-center gap-1 shadow-xl shadow-yellow-500/30">
              <StarIcon className="w-3 h-3 fill-current" />
              DESTAQUE
            </div>
          )}
          {onToggleWishlist && (
            <motion.button
              whileTap={{ scale: 0.8 }}
              onClick={(e) => onToggleWishlist(e, product)}
              className={`p-2.5 rounded-full backdrop-blur-md transition-all shadow-lg ${
                isWishlisted 
                ? 'bg-rose-500 text-white shadow-rose-500/30' 
                : 'bg-black/40 text-white hover:bg-rose-500 hover:shadow-rose-500/30'
              }`}
            >
              <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} />
            </motion.button>
          )}
        </div>

        <div className="absolute bottom-3 left-3 bg-black/60 backdrop-blur-md text-white text-[10px] font-bold px-3 py-1 rounded-full border border-white/10 uppercase tracking-widest">
          {product.category}
        </div>
        
        {product.verified && (
          <div className="absolute top-3 left-3 bg-indigo-600 text-white p-1.5 rounded-full shadow-xl shadow-indigo-600/30 border border-indigo-400/30" title="Produto verificado pela plataforma">
            <VerifiedBadgeIcon className="h-4 w-4" />
          </div>
        )}
      </div>

      <div className="p-5">
        <div className="flex items-center gap-1.5 mb-1.5">
          <h3 className="text-xl font-bold text-white truncate leading-tight group-hover:text-indigo-400 transition-colors">{product.title}</h3>
        </div>
        
        <div className="flex items-center gap-2 mb-4">
          <p className="text-slate-400 text-xs font-medium truncate">{product.vendorName}</p>
          {product.verified && (
            <div className="flex items-center gap-1 bg-indigo-500/10 px-2 py-0.5 rounded-full text-[9px] font-black text-indigo-400 border border-indigo-500/20 uppercase tracking-tighter">
              <ShieldCheck className="w-2.5 h-2.5" />
              Verificado
            </div>
          )}
        </div>
        
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center bg-slate-900/50 px-3 py-1 rounded-full border border-slate-700/50">
             <StarIcon className="h-3.5 w-3.5 text-yellow-400 mr-1" filled />
             <span className="text-sm font-bold text-slate-200">{product.rating}</span>
             <span className="text-[10px] text-slate-500 ml-1 font-medium">({product.sales})</span>
          </div>
          <div className="text-2xl font-black text-white group-hover:text-indigo-400 transition-colors">
            {formatPrice(finalPrice, currency)}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default ProductCard;
