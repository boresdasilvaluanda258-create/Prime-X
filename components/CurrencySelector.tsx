import React, { useState, useRef, useEffect } from 'react';
import { Currency } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, Globe } from 'lucide-react';

interface CurrencySelectorProps {
  selectedCurrency: Currency;
  onCurrencyChange: (currency: Currency) => void;
}

const CURRENCIES = [
  { code: Currency.MZN, label: 'Metical', flag: '🇲🇿', symbol: 'MT' },
  { code: Currency.USD, label: 'Dólar', flag: '🇺🇸', symbol: '$' },
  { code: Currency.BRL, label: 'Real', flag: '🇧🇷', symbol: 'R$' },
  { code: Currency.EUR, label: 'Euro', flag: '🇪🇺', symbol: '€' },
];

const CurrencySelector: React.FC<CurrencySelectorProps> = ({ selectedCurrency, onCurrencyChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentCurrency = CURRENCIES.find(c => c.code === selectedCurrency) || CURRENCIES[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-800/50 border border-slate-700 hover:bg-indigo-500/10 hover:border-indigo-500/50 transition-all group"
        title="Selecionar moeda"
      >
        <span className="text-lg leading-none">{currentCurrency.flag}</span>
        <span className="text-sm font-bold text-slate-300 group-hover:text-white">{currentCurrency.code}</span>
        <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="absolute right-0 mt-2 w-48 bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden z-50 backdrop-blur-xl"
          >
            <div className="p-2 space-y-1">
              {CURRENCIES.map((currency) => (
                <button
                  key={currency.code}
                  onClick={() => {
                    onCurrencyChange(currency.code);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition-all ${
                    selectedCurrency === currency.code
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20'
                      : 'text-slate-400 hover:bg-slate-700/50 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-xl leading-none">{currency.flag}</span>
                    <div className="flex flex-col items-start">
                      <span className="text-xs font-bold uppercase tracking-wider">{currency.code}</span>
                      <span className="text-[10px] opacity-70">{currency.label}</span>
                    </div>
                  </div>
                  {selectedCurrency === currency.code && (
                    <motion.div
                      layoutId="active-currency"
                      className="w-1.5 h-1.5 rounded-full bg-white"
                    />
                  )}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CurrencySelector;
