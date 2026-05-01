import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CartItem, Currency } from '../types';
import { TrashIcon, XIcon } from './Icons';
import { ShoppingBag, ArrowLeft, CreditCard, CheckCircle2 } from 'lucide-react';
import { formatPrice, applyRegionalPricing, convertPrice } from '../services/currencyService';

interface CartModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onRemove: (productId: string) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onCheckout: () => void;
  currency: Currency;
  userCountry: string;
}

const CartModal: React.FC<CartModalProps> = ({ 
  isOpen, 
  onClose, 
  items, 
  onRemove, 
  onUpdateQuantity, 
  onCheckout,
  currency,
  userCountry
}) => {
  const [isConfirmingClose, setIsConfirmingClose] = useState(false);

  if (!isOpen && !isConfirmingClose) return null;

  const handleClose = () => {
    setIsConfirmingClose(true);
    setTimeout(() => {
      setIsConfirmingClose(false);
      onClose();
    }, 800);
  };

  const totalUSD = items.reduce((acc, item) => {
    const adjustedPrice = applyRegionalPricing(item.price, userCountry);
    return acc + adjustedPrice * item.quantity;
  }, 0);

  const totalFinal = convertPrice(totalUSD, currency);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <AnimatePresence>
        {!isConfirmingClose ? (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="bg-slate-800 w-full max-w-lg rounded-3xl shadow-2xl border border-slate-700 overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="p-6 border-b border-slate-700 flex justify-between items-center bg-slate-800/50">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-500/10 rounded-lg text-indigo-400">
                  <ShoppingBag className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-bold text-white">O seu Carrinho</h2>
              </div>
              <button onClick={handleClose} className="text-slate-400 hover:text-white transition-colors p-2 hover:bg-slate-700 rounded-full">
                <XIcon className="h-6 w-6" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
              <AnimatePresence mode="popLayout">
                {items.length === 0 ? (
                  <motion.div 
                    key="empty"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="text-center py-20"
                  >
                    <div className="w-20 h-20 bg-slate-700/30 rounded-full flex items-center justify-center mx-auto mb-6 text-slate-500">
                      <ShoppingBag className="w-10 h-10" />
                    </div>
                    <p className="text-slate-400 mb-8 text-lg">O seu carrinho está vazio.</p>
                    <button 
                      onClick={onClose}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-xl font-bold transition-all shadow-lg shadow-indigo-500/20 flex items-center gap-2 mx-auto"
                    >
                      <ArrowLeft className="w-5 h-5" /> Começar a Comprar
                    </button>
                  </motion.div>
                ) : (
                  items.map((item) => (
                    <motion.div 
                      key={item.id}
                      layout
                      initial={{ opacity: 0, x: -20, scale: 0.95 }}
                      animate={{ opacity: 1, x: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8, x: 20, transition: { duration: 0.2 } }}
                      whileHover={{ x: 4 }}
                      className="flex gap-4 bg-slate-900/40 p-4 rounded-2xl border border-slate-700/50 group hover:border-indigo-500/30 transition-colors"
                    >
                      <div className="relative shrink-0">
                        <img src={item.image} alt={item.title} loading="lazy" className="w-20 h-20 object-cover rounded-xl shadow-lg" />
                        <div className="absolute -top-2 -right-2 bg-indigo-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-lg">
                          {item.quantity}x
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-white font-semibold truncate group-hover:text-indigo-300 transition-colors">{item.title}</h3>
                        <p className="text-slate-500 text-xs mb-3">{item.category}</p>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1 bg-slate-800 rounded-lg p-1 border border-slate-700">
                            <button 
                              onClick={() => onUpdateQuantity(item.id, Math.max(1, item.quantity - 1))}
                              className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-700 rounded-md transition-colors"
                            >
                              -
                            </button>
                            <motion.span 
                              key={item.quantity}
                              initial={{ scale: 1.2, color: "#818cf8" }}
                              animate={{ scale: 1, color: "#ffffff" }}
                              transition={{ type: "spring", stiffness: 500, damping: 15 }}
                              className="text-sm font-bold text-white w-6 text-center inline-block"
                            >
                              {item.quantity}
                            </motion.span>
                            <button 
                              onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                              className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-700 rounded-md transition-colors"
                            >
                              +
                            </button>
                          </div>
                          <div className="text-right">
                            <p className="text-white font-bold">
                              {formatPrice(convertPrice(applyRegionalPricing(item.price, userCountry), currency) * item.quantity, currency)}
                            </p>
                            <button 
                              onClick={() => onRemove(item.id)}
                              className="text-slate-500 hover:text-rose-400 transition-colors mt-1 p-1"
                              title="Remover item"
                            >
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))
                )}
              </AnimatePresence>
            </div>

            {items.length > 0 && (
              <div className="p-6 border-t border-slate-700 bg-slate-800/80 backdrop-blur-sm">
                <div className="flex justify-between items-center mb-6">
                  <span className="text-slate-400 font-medium">Subtotal</span>
                  <div className="text-right">
                    <span className="text-2xl font-bold text-white block">{formatPrice(totalFinal, currency)}</span>
                    <span className="text-[10px] text-slate-500 uppercase tracking-wider">Taxas incluídas</span>
                  </div>
                </div>
                
                <div className="flex flex-col gap-3">
                  <motion.button 
                    onClick={onCheckout}
                    whileHover={{ scale: 1.02, translateY: -2 }}
                    whileTap={{ scale: 0.98 }}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-indigo-500/20 flex items-center justify-center gap-2 group relative overflow-hidden"
                  >
                    <CreditCard className="w-5 h-5 group-hover:animate-pulse" />
                    <span>Finalizar Compra</span>
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:animate-shimmer transition-transform duration-1000"></div>
                  </motion.button>
                  
                  <button 
                    onClick={handleClose}
                    className="w-full bg-slate-700/50 hover:bg-slate-700 text-slate-300 hover:text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2 border border-slate-600/50"
                  >
                    <ArrowLeft className="w-4 h-4" /> Continuar a Comprar
                  </button>
                </div>

                <div className="flex items-center justify-center gap-4 mt-6 opacity-50 grayscale hover:grayscale-0 transition-all">
                  <img src="https://www.paypalobjects.com/webstatic/icon/pp258.png" loading="lazy" className="h-5" alt="PayPal" />
                  <div className="h-4 w-px bg-slate-700"></div>
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">
                    Secure Checkout
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div 
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.5, opacity: 0 }}
            className="flex flex-col items-center justify-center p-12 bg-slate-800 rounded-3xl border border-indigo-500/30 shadow-2xl text-center"
          >
            <div className="bg-emerald-500/20 p-6 rounded-full mb-6">
              <CheckCircle2 className="w-16 h-16 text-emerald-400" />
            </div>
            <h3 className="text-2xl font-bold text-white mb-2">Carrinho Guardado!</h3>
            <p className="text-slate-400">Pode continuar a explorar a loja.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CartModal;
