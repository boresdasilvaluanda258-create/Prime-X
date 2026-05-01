import React, { useState, useEffect } from 'react';
import { LogoIcon, CartIcon, UserIcon } from './Icons';
import { User, UserRole, Currency } from '../types';
import { ShieldCheck, Globe, Menu, X, LogOut, LayoutDashboard, ShoppingBag, Heart, Settings, Shield, Bell } from 'lucide-react';
import { listenToNotifications } from '../services/notificationService';
import NotificationCenter from './NotificationCenter';
import CurrencySelector from './CurrencySelector';
import { motion, AnimatePresence } from 'motion/react';

interface NavbarProps {
  user: User | null;
  onNavigate: (page: string) => void;
  onLogin: () => void;
  onLogout: () => void;
  onOpenCart: () => void;
  cartCount: number;
  selectedCurrency: Currency;
  onCurrencyChange: (currency: Currency) => void;
  logoUrl?: string;
}

const NotificationBadge: React.FC<{ userId: string }> = ({ userId }) => {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const unsubscribe = listenToNotifications(userId, (notifications) => {
      setUnreadCount(notifications.filter(n => !n.isRead).length);
    });
    return () => unsubscribe();
  }, [userId]);

  if (unreadCount === 0) return null;

  return (
    <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[8px] font-bold rounded-full h-3 w-3 flex items-center justify-center">
      {unreadCount > 9 ? '9+' : unreadCount}
    </span>
  );
};

const Navbar: React.FC<NavbarProps> = ({ 
  user, 
  onNavigate, 
  onLogin, 
  onLogout, 
  onOpenCart, 
  cartCount,
  selectedCurrency,
  onCurrencyChange,
  logoUrl
}) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleMobileNavigate = (page: string) => {
    onNavigate(page);
    setIsMobileMenuOpen(false);
  };

  const [isCartBouncing, setIsCartBouncing] = useState(false);

  useEffect(() => {
    if (cartCount > 0) {
      setIsCartBouncing(true);
      const timer = setTimeout(() => setIsCartBouncing(false), 300);
      return () => clearTimeout(timer);
    }
  }, [cartCount]);

  return (
    <nav className="bg-slate-900 border-b border-slate-800 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo Section */}
          <div className="flex-1 flex items-center">
            <div className="flex items-center cursor-pointer group" onClick={() => handleMobileNavigate('home')}>
              {logoUrl ? (
                <img src={logoUrl} alt="Logo" loading="lazy" className="h-8 object-contain transition-transform group-hover:scale-105" referrerPolicy="no-referrer" />
              ) : (
                <>
                  <LogoIcon className="h-8 w-8 text-indigo-500 group-hover:scale-110 transition-transform" />
                  <span className="ml-2 text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-cyan-400">
                    Prime X
                  </span>
                </>
              )}
            </div>
          </div>
          
          {/* Central Navigation Links (Desktop) */}
          <div className="hidden md:flex flex-1 justify-center">
            <div className="flex items-center space-x-8">
              <button 
                onClick={() => onNavigate('home')} 
                className="text-slate-400 hover:text-white text-sm font-medium transition-colors relative group"
              >
                Software
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-indigo-500 transition-all group-hover:w-full"></span>
              </button>
              <button 
                onClick={() => onNavigate('home')} 
                className="text-slate-400 hover:text-white text-sm font-medium transition-colors relative group"
              >
                Cursos
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-indigo-500 transition-all group-hover:w-full"></span>
              </button>
              <button 
                onClick={() => onNavigate('home')} 
                className="text-slate-400 hover:text-white text-sm font-medium transition-colors relative group"
              >
                Mentoria
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-indigo-500 transition-all group-hover:w-full"></span>
              </button>
            </div>
          </div>

          {/* Actions Section */}
          <div className="flex items-center justify-end gap-2 md:gap-6">
             {user && (user.role === UserRole.SUPER_ADMIN || user.email === 'boresdasilval@gmail.com' || user.email === 'primextechnology258@gmail.com' || user.email === 'boresdasilvaluanda258@gmail.com') && (
                 <button 
                  onClick={() => onNavigate('admin')}
                  className="hidden md:block text-rose-400 hover:text-rose-300 text-xs font-bold uppercase tracking-widest transition-colors"
                >
                  Admin Central
                </button>
             )}
             {user && (user.role === UserRole.VENDOR || user.role === UserRole.ADMIN) && (
                 <button 
                  onClick={() => onNavigate('dashboard')}
                  className="hidden md:block bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-full text-sm font-semibold transition-all shadow-lg shadow-indigo-900/20 active:scale-95"
                >
                  Painel
                </button>
             )}
            
            {user && <NotificationCenter userId={user.id} onNavigate={onNavigate} />}
            
            <motion.div 
              onClick={onOpenCart}
              animate={isCartBouncing ? { 
                scale: [1, 1.3, 0.9, 1.1, 1],
                rotate: [0, -10, 10, -5, 0]
              } : { scale: 1 }}
              transition={{ duration: 0.5 }}
              className="relative cursor-pointer text-slate-400 hover:text-white transition-colors p-1"
            >
              <CartIcon className="h-6 w-6" />
              {cartCount > 0 && (
                <motion.span 
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  key={cartCount}
                  className="absolute -top-1 -right-1 bg-indigo-500 text-white text-[10px] font-bold rounded-full h-4 w-4 flex items-center justify-center ring-2 ring-slate-900"
                >
                  {cartCount}
                </motion.span>
              )}
            </motion.div>

            <div className="hidden sm:block">
              <CurrencySelector 
                selectedCurrency={selectedCurrency} 
                onCurrencyChange={onCurrencyChange} 
              />
            </div>

            <div className="hidden md:flex items-center">
                {user ? (
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 group cursor-pointer" onClick={() => onNavigate('dashboard')}>
                            <div className="h-8 w-8 rounded-full border-2 border-slate-700 group-hover:border-indigo-500 transition-colors p-0.5 overflow-hidden relative">
                                <img 
                                    src={user.avatar} 
                                    alt={user.name} 
                                    loading="lazy"
                                    className="h-full w-full rounded-full object-cover"
                                />
                                {user.verificationStatus?.phone && (
                                    <div className="absolute -bottom-1 -right-1 bg-indigo-600 rounded-full p-0.5 border border-slate-900 shadow-lg">
                                        <ShieldCheck className="w-2.5 h-2.5 text-white" />
                                    </div>
                                )}
                            </div>
                            {user.verificationStatus?.phone && (
                                <span className="hidden lg:block text-[10px] font-bold text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded border border-indigo-500/20">
                                    VERIFICADO
                                </span>
                            )}
                        </div>
                        <button 
                            onClick={onLogout}
                            className="text-xs font-bold text-slate-500 hover:text-rose-400 transition-colors uppercase tracking-widest"
                        >
                            Sair
                        </button>
                    </div>
                ) : (
                    <button 
                        className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors group"
                        onClick={onLogin}
                    >
                        <UserIcon className="h-5 w-5 group-hover:text-indigo-400" />
                        <span className="text-sm font-medium">Iniciar sessão</span>
                    </button>
                )}
            </div>

            {/* Mobile Menu Button */}
            <button 
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden p-2 text-slate-400 hover:text-white transition-colors"
            >
              {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>
      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="md:hidden bg-slate-900 border-t border-slate-800 overflow-hidden"
          >
            <div className="px-4 pt-2 pb-6 space-y-4">
              {user && (
                <motion.div 
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: 0.1 }}
                  className="flex items-center gap-4 p-4 bg-slate-800/50 rounded-2xl border border-slate-700"
                >
                  <img src={user.avatar} loading="lazy" className="w-12 h-12 rounded-full border-2 border-indigo-500/30" alt={user.name} />
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-bold truncate">{user.name}</p>
                    <p className="text-xs text-slate-500 truncate">{user.email}</p>
                  </div>
                </motion.div>
              )}

              <motion.div 
                initial={{ x: -20, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: 0.12 }}
                className="grid grid-cols-1 gap-1"
              >
                {['Software', 'Cursos', 'Mentoria'].map((item) => (
                  <button
                    key={item}
                    onClick={() => handleMobileNavigate('home')}
                    className="w-full text-left px-4 py-2.5 text-slate-400 hover:text-white hover:bg-slate-800/50 rounded-xl transition-all font-medium text-sm flex items-center justify-between group active:scale-[0.98]"
                  >
                    {item}
                    <span className="text-indigo-500 opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                  </button>
                ))}
              </motion.div>

              <div className="grid grid-cols-2 gap-2">
                <motion.button 
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.15 }}
                  onClick={() => handleMobileNavigate('home')}
                  className="flex flex-col items-center justify-center gap-2 p-4 bg-slate-800/30 rounded-xl border border-slate-700 hover:bg-slate-800 transition-colors active:scale-95"
                >
                  <LayoutDashboard className="w-5 h-5 text-indigo-400" />
                  <span className="text-xs font-bold text-white">Início</span>
                </motion.button>
                {user && (
                  <motion.button 
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.2 }}
                    onClick={() => {
                      handleMobileNavigate('dashboard');
                    }}
                    className="flex flex-col items-center justify-center gap-2 p-4 bg-slate-800/30 rounded-xl border border-slate-700 hover:bg-slate-800 transition-colors active:scale-95"
                  >
                    <div className="relative">
                      <Bell className="w-5 h-5 text-indigo-400" />
                      <NotificationBadge userId={user.id} />
                    </div>
                    <span className="text-xs font-bold text-white">Notificações</span>
                  </motion.button>
                )}
                {user && (user.role === UserRole.SUPER_ADMIN || user.email === 'boresdasilval@gmail.com' || user.email === 'primextechnology258@gmail.com' || user.email === 'boresdasilvaluanda258@gmail.com') && (
                  <motion.button 
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.25 }}
                    onClick={() => handleMobileNavigate('admin')}
                    className="flex flex-col items-center justify-center gap-2 p-4 bg-rose-500/10 rounded-xl border border-rose-500/20 hover:bg-rose-500/20 transition-colors active:scale-95"
                  >
                    <Shield className="w-5 h-5 text-rose-400" />
                    <span className="text-xs font-bold text-rose-400">Admin</span>
                  </motion.button>
                )}
                <motion.button 
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.3 }}
                  onClick={() => {
                    onOpenCart();
                    setIsMobileMenuOpen(false);
                  }}
                  className="flex flex-col items-center justify-center gap-2 p-4 bg-slate-800/30 rounded-xl border border-slate-700 hover:bg-slate-800 transition-colors active:scale-95"
                >
                  <div className="relative">
                    <ShoppingBag className="w-5 h-5 text-indigo-400" />
                    {cartCount > 0 && (
                      <span className="absolute -top-1 -right-1 bg-indigo-500 text-white text-[8px] font-bold rounded-full h-3 w-3 flex items-center justify-center">
                        {cartCount}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-bold text-white">Carrinho</span>
                </motion.button>
              </div>

              <motion.div 
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.35 }}
                className="space-y-2"
              >
                <div className="p-4 bg-slate-800/30 rounded-xl border border-slate-700">
                  <div className="flex items-center gap-3 mb-4">
                    <Globe className="w-5 h-5 text-slate-400" />
                    <span className="text-sm font-medium text-slate-300">Selecionar Moeda</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { code: Currency.MZN, flag: '🇲🇿' },
                      { code: Currency.USD, flag: '🇺🇸' },
                      { code: Currency.BRL, flag: '🇧🇷' },
                      { code: Currency.EUR, flag: '🇪🇺' }
                    ].map((curr) => (
                      <button
                        key={curr.code}
                        onClick={() => {
                          onCurrencyChange(curr.code);
                          setIsMobileMenuOpen(false);
                        }}
                        className={`flex items-center gap-2 p-3 rounded-lg border transition-all active:scale-95 ${
                          selectedCurrency === curr.code
                            ? 'bg-indigo-600 border-indigo-500 text-white'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                      >
                        <span>{curr.flag}</span>
                        <span className="text-xs font-bold">{curr.code}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {user ? (
                  <button 
                    onClick={() => {
                      onLogout();
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-center gap-2 p-4 bg-rose-500/10 text-rose-400 rounded-xl border border-rose-500/20 font-bold active:scale-95 transition-transform"
                  >
                    <LogOut className="w-5 h-5" /> Sair da conta
                  </button>
                ) : (
                  <button 
                    onClick={() => {
                      onLogin();
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full flex items-center justify-center gap-2 p-4 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-900/20 active:scale-95 transition-transform"
                  >
                    <UserIcon className="w-5 h-5" /> Iniciar sessão ou Registar-se
                  </button>
                )}
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
