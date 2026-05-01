import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import Navbar from './components/Navbar';
import FeaturedCarousel from './components/FeaturedCarousel';
import ProductCard from './components/ProductCard';
import ProductDetails from './pages/ProductDetails';
import Dashboard from './pages/Dashboard';
import AdminDashboard from './pages/AdminDashboard';
import ProfileCompletion from './pages/ProfileCompletion';
import CartModal from './components/CartModal';
import ConfirmationModal from './components/ConfirmationModal';
import Checkout from './pages/Checkout';
import LoginModal from './components/LoginModal';
import AdvancedFilters from './components/AdvancedFilters';
import AIAssistant from './components/AIAssistant';
import MaintenancePage from './pages/MaintenancePage';
import { PushNotificationManager } from './components/PushNotificationManager';
import { MOCK_PRODUCTS, MOCK_USER } from './constants';
import { Product, User, CartItem, ProductCategory, PaymentStatus, PaymentDetails, UserRole, WishlistItem } from './types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { onAuthStateChanged, signOut, sendEmailVerification } from 'firebase/auth';
import { doc, getDoc, onSnapshot, collection, query, orderBy, where } from 'firebase/firestore';
import { askAiAssistant, searchProductsWithAi } from './services/geminiService';
import { createNotification } from './services/notificationService';
import { addToWishlist, removeFromWishlist, subscribeToWishlist } from './services/wishlistService';
import { fetchExchangeRates, REGIONAL_RULES, formatPrice, convertPrice, applyRegionalPricing } from './services/currencyService';
import { detectUserCurrency } from './services/geoService';
import { SearchIcon, MagicIcon, XIcon, StarIcon } from './components/Icons';
import { ShieldAlert, ChevronRight, SlidersHorizontal, Globe, Zap, Mail, MessageSquare, ExternalLink, AlertCircle } from 'lucide-react';

import { PayPalScriptProvider } from "@paypal/react-paypal-js";
import { Currency, MarketplaceSettings } from './types';

function App() {
  const [currentPage, setCurrentPage] = useState('home');
  const [selectedCurrency, setSelectedCurrency] = useState<Currency>(() => {
    const saved = localStorage.getItem('primex_currency');
    if (saved) return saved as Currency;
    
    // Detect based on browser language
    const lang = navigator.language.toLowerCase();
    if (lang.includes('mz')) return Currency.MZN;
    if (lang.includes('br')) return Currency.BRL;
    if (lang.includes('pt')) return Currency.MZN; // Default for Portuguese if not BR
    if (lang.includes('us')) return Currency.USD;
    
    return Currency.USD; // Global fallback
  });
  const [products, setProducts] = useState<Product[]>(() => {
    const savedProducts = localStorage.getItem('primex_products');
    return savedProducts ? JSON.parse(savedProducts) : MOCK_PRODUCTS;
  });
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [aiSuggestedProductIds, setAiSuggestedProductIds] = useState<string[]>([]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | null>(null);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [autoTriggerGoogle, setAutoTriggerGoogle] = useState(false);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [userCountry, setUserCountry] = useState<string>(() => localStorage.getItem('primex_country') || 'DEFAULT');
  const [exchangeRates, setExchangeRatesState] = useState<any>(null);
  const [marketplaceSettings, setMarketplaceSettings] = useState<MarketplaceSettings | null>(null);

  // Advanced Filters State
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 10000]);
  const [minRating, setMinRating] = useState<number>(0);
  const [onlyVerified, setOnlyVerified] = useState<boolean>(false);
  const [showFilters, setShowFilters] = useState(false);
  const [geoNotification, setGeoNotification] = useState<{
    show: boolean;
    message: string;
  }>({ show: false, message: '' });

  // Auto-detect currency and country
  useEffect(() => {
    const initGeo = async () => {
      const savedCurrency = localStorage.getItem('primex_currency');
      const savedCountry = localStorage.getItem('primex_country');
      
      const result = await detectUserCurrency();
      if (result) {
        setUserCountry(result.countryCode);
        localStorage.setItem('primex_country', result.countryCode);
        
        if (!savedCurrency) {
          setSelectedCurrency(result.currency);
          localStorage.setItem('primex_currency', result.currency);
          setGeoNotification({
            show: true,
            message: `Detetámos a sua localização: ${result.countryName} 🌍. Preços ajustados para a sua região!`
          });
          setTimeout(() => setGeoNotification({ show: false, message: '' }), 8000);
        }
      }
    };
    initGeo();
  }, []);

  // Fetch real-time exchange rates
  useEffect(() => {
    const getRates = async () => {
      const rates = await fetchExchangeRates();
      setExchangeRatesState(rates);
    };
    getRates();
    // Refresh every hour
    const interval = setInterval(getRates, 3600000);
    return () => clearInterval(interval);
  }, []);

  // Check for auto-login trigger from URL or affiliate reference
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    
    // Affiliate tracking
    const ref = params.get('ref');
    if (ref) {
      localStorage.setItem('primex_affiliate_id', ref);
      console.log('Affiliate ID captured:', ref);
    }

    if (params.get('auth_action') === 'google_login' && !user) {
      setIsLoginOpen(true);
      setAutoTriggerGoogle(true);
    }
  }, [user]);
  
  // Cart State
  const [cart, setCart] = useState<CartItem[]>(() => {
    const savedCart = localStorage.getItem('primex_cart');
    return savedCart ? JSON.parse(savedCart) : [];
  });
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);

  const paypalOptions = {
    "client-id": (import.meta as any).env.VITE_PAYPAL_CLIENT_ID || "test",
    currency: "USD",
    intent: "capture",
  };

  // Check for persisted user session and cart
  useEffect(() => {
    let unsubDoc: (() => void) | null = null;
    let unsubProducts: (() => void) | null = null;
    let unsubWishlist: (() => void) | null = null;
    let unsubSettings: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      // Clean up previous listeners
      if (unsubDoc) unsubDoc();
      if (unsubWishlist) unsubWishlist();
      unsubDoc = null;
      unsubWishlist = null;

      if (firebaseUser) {
        // Fetch user data from Firestore
        const userDocRef = doc(db, 'users', firebaseUser.uid);
        try {
          // Initial fetch
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            const userData = userDoc.data() as User;
            setUser(userData);
            if (userData.preferredCurrency) {
              setSelectedCurrency(userData.preferredCurrency);
            }
          }

          // Real-time listener for user
          unsubDoc = onSnapshot(userDocRef, async (docSnap) => {
            if (docSnap.exists()) {
              const userData = docSnap.data() as User;
              
              // Sync email verification status from Auth to Firestore if verified in Auth but not in Firestore
              if (firebaseUser.emailVerified && !userData.verificationStatus?.email) {
                const { updateDoc } = await import('firebase/firestore');
                await updateDoc(userDocRef, { 'verificationStatus.email': true });
              }

              // Ensure Super Admin role is correctly assigned
              if ((firebaseUser.email === 'boresdasilval@gmail.com' || firebaseUser.email === 'primextechnology258@gmail.com' || firebaseUser.email === 'boresdasilvaluanda258@gmail.com') && userData.role !== UserRole.SUPER_ADMIN) {
                const { setDoc } = await import('firebase/firestore');
                await setDoc(userDocRef, { role: UserRole.SUPER_ADMIN }, { merge: true });
              }
              setUser(userData);
              if (userData.preferredCurrency) {
                setSelectedCurrency(userData.preferredCurrency);
              }
            }
          }, (err) => {
            if (err.message.includes('Missing or insufficient permissions')) return;
            handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
          });

          // Real-time listener for wishlist
          unsubWishlist = subscribeToWishlist(firebaseUser.uid, (items) => {
            setWishlist(items);
          });

          setIsAuthReady(true);
        } catch (err: any) {
          if (err.message && err.message.includes('Missing or insufficient permissions')) {
            setIsAuthReady(true);
            return;
          }
          handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
          setIsAuthReady(true);
        }
      } else {
        setUser(null);
        setWishlist([]);
        const saved = localStorage.getItem('primex_currency');
        setSelectedCurrency((saved as Currency) || Currency.MZN);
        setIsAuthReady(true);
      }
    });

    // Real-time listener for settings
    const settingsRef = doc(db, 'settings', 'marketplace');
    unsubSettings = onSnapshot(settingsRef, (docSnap) => {
      if (docSnap.exists()) {
        const settings = docSnap.data() as MarketplaceSettings;
        setMarketplaceSettings(settings);
        if (settings.exchangeRates) {
          setExchangeRatesState(settings.exchangeRates);
        }
      }
    });

    // Real-time listener for products - only approved products for public browse
    const productsQuery = query(
      collection(db, 'products'), 
      where('status', '==', 'approved'),
      orderBy('createdAt', 'desc')
    );
    unsubProducts = onSnapshot(productsQuery, (snapshot) => {
      const productsData = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Product));
      setProducts(productsData);
    }, (err) => {
      if (err.message.includes('Missing or insufficient permissions')) return;
      console.error("Error listening to products:", err);
    });

    return () => {
      unsubscribe();
      if (unsubDoc) unsubDoc();
      if (unsubProducts) unsubProducts();
      if (unsubWishlist) unsubWishlist();
      if (unsubSettings) unsubSettings();
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('primex_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('primex_products', JSON.stringify(products));
  }, [products]);

  const handleUpdateProduct = (updatedProduct: Product) => {
    setProducts(prev => prev.map(p => p.id === updatedProduct.id ? updatedProduct : p));
    setSelectedProduct(updatedProduct);
  };

  const handleLogin = (triggerGoogle = false) => {
    setIsLoginOpen(true);
    if (triggerGoogle) {
      setAutoTriggerGoogle(true);
    }
  };

  const closeLoginModal = () => {
    setIsLoginOpen(false);
    setAutoTriggerGoogle(false);
  };

  const handleLogout = async () => {
      try {
        await signOut(auth);
        setUser(null);
        setWishlist([]);
        const saved = localStorage.getItem('primex_currency');
        setSelectedCurrency((saved as Currency) || Currency.MZN);
        setCurrentPage('home');
        setSelectedProduct(null);
      } catch (err) {
        console.error("Logout error:", err);
      }
  }

  const handleCurrencyChange = async (currency: Currency) => {
    setSelectedCurrency(currency);
    localStorage.setItem('primex_currency', currency);
    if (user) {
      try {
        const { doc, updateDoc } = await import('firebase/firestore');
        const userDocRef = doc(db, 'users', user.id);
        await updateDoc(userDocRef, { preferredCurrency: currency });
      } catch (err) {
        console.error("Error updating preferred currency:", err);
      }
    }
  };

  const handleToggleWishlist = async (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    if (!user) {
      setIsLoginOpen(true);
      return;
    }

    const existingItem = wishlist.find(item => item.productId === product.id);
    if (existingItem) {
      await removeFromWishlist(existingItem.id);
    } else {
      await addToWishlist(product);
    }
  };

  const handleAskAi = async () => {
      if(!searchQuery) return;
      setIsAiLoading(true);
      setAiSuggestedProductIds([]);
      try {
        const result = await searchProductsWithAi(searchQuery, products);
        setAiResponse(result.justification);
        setAiSuggestedProductIds(result.suggestedProductIds);
      } catch (err) {
        console.error("AI Search Error:", err);
        setAiResponse("Erro ao processar pesquisa inteligente.");
      } finally {
        setIsAiLoading(false);
      }
  }

  const isProfileIncomplete = user && !user.isProfileComplete && user.role !== UserRole.SUPER_ADMIN;

  const addToCart = (product: Product) => {
      setCart(prev => {
          const existing = prev.find(item => item.id === product.id);
          if (existing) {
              return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
          }
          return [...prev, { ...product, quantity: 1 }];
      });
      setIsCartOpen(true);
  };

  const removeFromCart = (productId: string) => {
      setCart(prev => prev.filter(item => item.id !== productId));
  };

  const updateQuantity = (productId: string, quantity: number) => {
      setCart(prev => prev.map(item => item.id === productId ? { ...item, quantity } : item));
  };

  const handleCheckoutComplete = async (details?: PaymentDetails) => {
      setCart([]);
      setCurrentPage('home');
      
      if (details) {
          setPaymentStatus(details.status);
          
          // Create admin notification for manual payment
          await createNotification({
            userId: 'admin',
            title: 'Novo Pagamento Pendente',
            message: `Um novo pagamento manual (Ref: ${details.reference}) foi submetido e aguarda verificação.`,
            type: 'info',
            link: '/dashboard?tab=super_admin&sub=payments'
          });

          // If auto-approved or paid, process affiliate commission
          if (details.status === PaymentStatus.AUTO_APPROVED || details.status === PaymentStatus.PAID) {
              const { processAffiliateCommission } = await import('./services/orderService');
              // We need the order object here. 
              // For now, we'll assume the order is already saved and we can process it.
              // In a real scenario, we'd fetch the order by reference.
              setShowSuccess(true);
              setTimeout(() => setShowSuccess(false), 5000);
          }
      } else {
          // PayPal success
          setShowSuccess(true);
          setTimeout(() => setShowSuccess(false), 5000);
          
          // Clear affiliate ID after successful purchase
          localStorage.removeItem('primex_affiliate_id');
      }
  };

  const filteredProducts = useMemo(() => {
      return products.filter(product => {
          const matchesSearch = product.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                               product.description.toLowerCase().includes(searchQuery.toLowerCase());
          const matchesCategory = selectedCategory === 'Todos' || product.category === selectedCategory;
          
          const matchesPrice = product.price >= priceRange[0] && product.price <= priceRange[1];
          const matchesRating = product.rating >= minRating;
          const matchesVerified = !onlyVerified || product.verified;

          return matchesSearch && matchesCategory && matchesPrice && matchesRating && matchesVerified;
      });
  }, [products, searchQuery, selectedCategory, priceRange, minRating, onlyVerified]);

  const featuredProducts = useMemo(() => {
    return products.filter(p => p.isFeatured && p.status === 'approved').slice(0, 4);
  }, [products]);

  const handleSaveProfile = async (updatedData: Partial<User>) => {
    if (!user) return;
    try {
      const { doc, updateDoc } = await import('firebase/firestore');
      const userDocRef = doc(db, 'users', user.id);
      await updateDoc(userDocRef, updatedData);
    } catch (err) {
      console.error("Error updating profile:", err);
      throw err;
    }
  };

  const isAdmin = useMemo(() => {
    return user?.role === UserRole.SUPER_ADMIN || 
           user?.email === 'boresdasilval@gmail.com' || 
           user?.email === 'primextechnology258@gmail.com' ||
           user?.email === 'boresdasilvaluanda258@gmail.com';
  }, [user]);

  // Maintenance Mode Check
  if (marketplaceSettings?.maintenanceMode && !isAdmin && isAuthReady) {
    return (
      <MaintenancePage 
        settings={marketplaceSettings} 
        onAdminLogin={() => setIsLoginOpen(true)} 
      />
    );
  }

  const [resendLoading, setResendLoading] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setResendLoading(true);
    try {
      await sendEmailVerification(auth.currentUser);
      setResendSuccess(true);
      setTimeout(() => setResendSuccess(false), 5000);
    } catch (err) {
      console.error("Error resending verification email:", err);
    } finally {
      setResendLoading(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!auth.currentUser) return;
    setResendLoading(true);
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        // Force refresh the token to update custom claims in firestore rules
        await auth.currentUser.getIdToken(true);
        setResendSuccess(true);
        // We still might want a reload or state update to refresh user data from Firestore
        // since the onSnapshot listener will trigger when the verificationStatus.email is updated by our sync logic
      } else {
        setError("O e-mail ainda não foi verificado. Por favor, verifique a sua caixa de entrada.");
        setTimeout(() => setError(null), 5000);
      }
    } catch (err) {
      console.error("Error checking verification:", err);
    } finally {
      setResendLoading(false);
    }
  };

  const isEmailUnverified = user && auth.currentUser && !auth.currentUser.emailVerified && user.role !== UserRole.SUPER_ADMIN;

  const renderContent = () => {
    if (currentPage === 'profile_completion' && user) {
      return (
        <ProfileCompletion 
          user={user} 
          onSave={handleSaveProfile} 
          onBack={() => setCurrentPage('dashboard')} 
        />
      );
    }

    if (currentPage === 'dashboard' && user) {
      return (
        <Dashboard 
          user={user} 
          onNavigate={setCurrentPage} 
          selectedCurrency={selectedCurrency}
          userCountry={userCountry}
        />
      );
    }

    if (currentPage === 'admin' && isAdmin) {
      return (
        <AdminDashboard 
          user={user} 
          selectedCurrency={selectedCurrency}
          userCountry={userCountry}
        />
      );
    }

    if (currentPage === 'checkout') {
        const needsVerification = user && user.role !== UserRole.SUPER_ADMIN && (!user.isProfileComplete || !user.verificationStatus?.phone || !auth.currentUser?.emailVerified);
        if (!user || needsVerification) {
            return (
                <div className="max-w-3xl mx-auto px-4 py-12 text-center animate-fade-in">
                    <div className="bg-slate-800 p-12 rounded-3xl border border-slate-700 shadow-2xl">
                        <div className="w-20 h-20 bg-indigo-500/10 rounded-full flex items-center justify-center text-indigo-400 mx-auto mb-6">
                            <ShieldAlert className="w-10 h-10" />
                        </div>
                        <h2 className="text-2xl font-bold text-white mb-4">Verificação Necessária</h2>
                        <p className="text-slate-400 mb-8 max-w-md mx-auto">
                            Para garantir a segurança de todas as transações no Prime X, precisa de completar o seu perfil, verificar o seu e-mail e número de WhatsApp antes de realizar compras.
                        </p>
                        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                            <button 
                                onClick={() => setCurrentPage('profile_completion')}
                                className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-xl font-bold transition-all shadow-lg shadow-indigo-500/20 flex items-center gap-2"
                            >
                                Verificar agora <ChevronRight className="w-5 h-5" />
                            </button>
                            <button 
                                onClick={() => setCurrentPage('home')}
                                className="text-slate-400 hover:text-white font-medium transition-colors"
                            >
                                Voltar ao início
                            </button>
                        </div>
                    </div>
                </div>
            );
        }
        return (
            <Checkout 
                items={cart} 
                onComplete={handleCheckoutComplete} 
                onCancel={() => setCurrentPage('home')} 
                currency={selectedCurrency}
                userCountry={userCountry}
                settings={marketplaceSettings}
                user={user}
            />
        );
    }

    if (selectedProduct) {
      return (
        <ProductDetails 
          product={selectedProduct} 
          user={user}
          onBack={() => setSelectedProduct(null)} 
          onAddToCart={addToCart}
          onUpdateProduct={handleUpdateProduct}
          isWishlisted={wishlist.some(item => item.productId === selectedProduct.id)}
          onToggleWishlist={handleToggleWishlist}
          currency={selectedCurrency}
          userCountry={userCountry}
        />
      );
    }

    if (currentPage === 'login') {
        return (
            <div className="min-h-[80vh] flex items-center justify-center">
                <div className="bg-slate-800 p-8 rounded-2xl shadow-2xl border border-slate-700 w-full max-w-md text-center">
                    <h2 className="text-2xl font-bold text-white mb-2">Bem-vindo ao Prime X</h2>
                    <p className="text-slate-400 mb-8">Inicie sessão para aceder aos seus ativos premium.</p>
                    
                    <button 
                        onClick={() => handleLogin(true)}
                        className="w-full bg-white text-slate-900 font-bold py-3 rounded-lg flex items-center justify-center gap-3 hover:bg-slate-100 transition-colors mb-4"
                    >
                        <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" loading="lazy" className="w-5 h-5" alt="google" />
                        Continuar com o Google
                    </button>
                    
                    <div className="relative my-6">
                        <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-600"></div></div>
                        <div className="relative flex justify-center text-sm"><span className="px-2 bg-slate-800 text-slate-500">Ou continue com e-mail</span></div>
                    </div>

                    <input type="email" placeholder="Endereço de e-mail" className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-3 text-white mb-4 focus:ring-2 focus:ring-indigo-500 outline-none"/>
                    <button className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-lg transition-colors">
                        Iniciar sessão
                    </button>
                </div>
            </div>
        )
    }

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {geoNotification.show && (
          <div className="mb-6 bg-indigo-500/20 border border-indigo-500/50 text-indigo-300 p-4 rounded-xl flex items-center justify-between animate-fade-in">
            <div className="flex items-center gap-3">
              <div className="bg-indigo-600 p-2 rounded-lg">
                <Globe className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
                <span className="font-medium">{geoNotification.message}</span>
                <button 
                  onClick={() => {
                    // Scroll to top or just highlight the currency selector in Navbar
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    setGeoNotification({ show: false, message: '' });
                  }}
                  className="text-xs text-indigo-400 hover:text-indigo-300 underline font-bold text-left"
                >
                  Alterar manualmente
                </button>
              </div>
            </div>
            <button 
              onClick={() => setGeoNotification({ show: false, message: '' })}
              className="text-slate-400 hover:text-white transition-colors"
            >
              <XIcon className="h-5 w-5" />
            </button>
          </div>
        )}

        {showSuccess && (
            <div className="mb-8 bg-emerald-500/20 border border-emerald-500 text-emerald-400 p-4 rounded-xl flex items-center justify-between animate-bounce">
                <div className="flex items-center gap-3">
                    <div className="bg-emerald-500 text-white rounded-full p-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                    </div>
                    <span className="font-bold">Pagamento confirmado! Os seus ativos estão disponíveis no painel.</span>
                </div>
                <button onClick={() => setShowSuccess(false)}><XIcon className="h-5 w-5" /></button>
            </div>
        )}

        {error && (
            <div className="mb-8 bg-rose-500/20 border border-rose-500 text-rose-400 p-4 rounded-xl flex items-center justify-between animate-fade-in">
                <div className="flex items-center gap-3">
                    <AlertCircle className="w-5 h-5 text-rose-500" />
                    <span className="font-bold">{error}</span>
                </div>
                <button onClick={() => setError(null)}><XIcon className="h-5 w-5" /></button>
            </div>
        )}

        {paymentStatus === PaymentStatus.WAITING_VERIFICATION || paymentStatus === PaymentStatus.MANUAL_REVIEW ? (
            <div className="mb-8 bg-amber-500/20 border border-amber-500 text-amber-400 p-4 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-5 h-5 border-2 border-amber-500/30 border-t-amber-500 rounded-full animate-spin"></div>
                    <span className="font-bold">Pagamento em verificação. Será notificado assim que for aprovado.</span>
                </div>
                <button onClick={() => setPaymentStatus(null)}><XIcon className="h-5 w-5" /></button>
            </div>
        ) : paymentStatus === PaymentStatus.REJECTED ? (
            <div className="mb-8 bg-red-500/20 border border-red-500 text-red-400 p-4 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="bg-red-500 text-white rounded-full p-1">
                        <XIcon className="h-4 w-4" />
                    </div>
                    <span className="font-bold">Pagamento rejeitado. Por favor, verifique os dados e tente novamente.</span>
                </div>
                <button onClick={() => setPaymentStatus(null)}><XIcon className="h-5 w-5" /></button>
            </div>
        ) : null}
        <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="relative rounded-3xl overflow-hidden bg-indigo-900 mb-12 shadow-2xl shadow-indigo-500/20"
        >
            <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1550745165-9bc0b252726f?ixlib=rb-1.2.1&auto=format&fit=crop&w=2850&q=80')] bg-cover bg-center opacity-30 mix-blend-overlay"></div>
            <div className="relative p-12 md:p-24 text-center">
                <motion.h1 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.2, duration: 0.6 }}
                    className="text-4xl md:text-6xl font-bold text-white mb-6 tracking-tight"
                >
                    Impulsione o seu Sucesso com <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-indigo-400">Ativos Digitais de Elite</span>
                </motion.h1>
                <motion.p 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.4, duration: 0.6 }}
                    className="text-slate-200 text-lg md:text-xl max-w-2xl mx-auto mb-10"
                >
                    Aceda a uma curadoria exclusiva de software premium, cursos transformadores e mentorias especializadas. 
                    A maior plataforma de ativos digitais de Moçambique, agora com inteligência artificial.
                </motion.p>
                <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.6, duration: 0.6 }}
                    className="max-w-xl mx-auto bg-slate-800/80 backdrop-blur-md rounded-full p-2 flex items-center border border-slate-600 shadow-xl"
                >
                    <SearchIcon className="h-5 w-5 text-slate-400 ml-4" />
                    <input 
                        type="text" 
                        placeholder="Pergunte à IA: 'Melhor curso de python iniciante'..." 
                        className="bg-transparent border-none text-white px-4 py-2 w-full focus:outline-none placeholder-slate-400"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAskAi()}
                    />
                    <button 
                        onClick={handleAskAi}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-full px-6 py-2 font-medium transition-colors flex items-center gap-2"
                    >
                        {isAiLoading ? 'A pensar...' : <><MagicIcon className="h-4 w-4"/> IA</>}
                    </button>
                </motion.div>
                <AnimatePresence>
                    {aiResponse && (
                        <motion.div 
                            initial={{ opacity: 0, height: 0, margin: 0 }}
                            animate={{ opacity: 1, height: 'auto', margin: '1.5rem 0 3rem 0' }}
                            exit={{ opacity: 0, height: 0, margin: 0 }}
                            className="max-w-2xl mx-auto bg-slate-900/90 border border-indigo-500/50 p-6 rounded-2xl text-left relative shadow-2xl shadow-indigo-500/10 overflow-hidden"
                        >
                        <button 
                            onClick={() => {
                                setAiResponse(null);
                                setAiSuggestedProductIds([]);
                            }}
                            className="absolute top-4 right-4 text-slate-500 hover:text-white bg-slate-800/50 p-1 rounded-full transition-colors"
                        >
                            <XIcon className="h-5 w-5" />
                        </button>
                        <div className="flex items-start gap-4 mb-6">
                            <div className="p-3 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-500/30 shrink-0">
                                <MagicIcon className="h-6 w-6 text-white"/>
                            </div>
                            <div className="flex-1">
                                <h3 className="text-white font-bold text-lg mb-1">Assistente Prime X</h3>
                                <p className="text-slate-200 text-sm leading-relaxed">{aiResponse}</p>
                            </div>
                        </div>

                        {aiSuggestedProductIds.length > 0 && (
                            <div className="space-y-4">
                                <div className="flex items-center gap-2 mb-4">
                                    <div className="h-px flex-1 bg-slate-700"></div>
                                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">Sugestões Relevantes</span>
                                    <div className="h-px flex-1 bg-slate-700"></div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {products.filter(p => aiSuggestedProductIds.includes(p.id)).map(product => (
                                        <div 
                                            key={product.id}
                                            onClick={() => setSelectedProduct(product)}
                                            className="flex gap-4 p-3 rounded-xl bg-slate-800/80 border border-slate-700 hover:border-indigo-500/50 hover:bg-slate-800 transition-all cursor-pointer group"
                                        >
                                            <div className="w-20 h-20 rounded-lg overflow-hidden shrink-0 border border-slate-700">
                                                <img src={product.image} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" alt={product.title} />
                                            </div>
                                            <div className="flex-1 min-w-0 flex flex-col justify-between">
                                                <div>
                                                    <h4 className="text-white font-bold text-sm truncate group-hover:text-indigo-400 transition-colors">{product.title}</h4>
                                                    <div className="flex items-center gap-1 mt-1">
                                                        <StarIcon className="w-3 h-3 text-yellow-400 fill-current" />
                                                        <span className="text-xs text-slate-400">{product.rating}</span>
                                                    </div>
                                                </div>
                                                <div className="flex items-center justify-between mt-2">
                                                    <span className="text-indigo-400 font-bold text-sm">
                                                        {formatPrice(convertPrice(applyRegionalPricing(product.price, userCountry), selectedCurrency), selectedCurrency)}
                                                    </span>
                                                    <button className="text-[10px] font-bold text-white bg-indigo-600 px-3 py-1 rounded-md opacity-0 group-hover:opacity-100 transition-all">Ver Detalhes</button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
            {[
                {
                    icon: <ShieldAlert className="w-6 h-6 text-indigo-400" />,
                    title: "Segurança de Elite",
                    desc: "Transações protegidas e verificação rigorosa de todos os vendedores."
                },
                {
                    icon: <MagicIcon className="w-6 h-6 text-indigo-400" />,
                    title: "IA Integrada",
                    desc: "Encontre o ativo perfeito com o nosso assistente inteligente de pesquisa."
                },
                {
                    icon: <Globe className="w-6 h-6 text-indigo-400" />,
                    title: "Alcance Global",
                    desc: "Venda para o mundo ou compre localmente com suporte multi-moeda."
                },
                {
                    icon: <Zap className="w-6 h-6 text-indigo-400" />,
                    title: "Entrega Instantânea",
                    desc: "Acesso imediato aos seus ficheiros logo após a confirmação do pagamento."
                }
            ].map((feature, i) => (
                <motion.div 
                    key={i} 
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.1, duration: 0.5 }}
                    whileHover={{ y: -5, backgroundColor: 'rgba(30, 41, 59, 1)' }}
                    className="bg-slate-800/50 border border-slate-700 p-6 rounded-2xl transition-colors group cursor-default"
                >
                    <div className="bg-slate-900 w-12 h-12 rounded-xl flex items-center justify-center mb-4 group-hover:bg-indigo-600 transition-colors duration-300">
                        <div className="group-hover:scale-110 group-hover:text-white transition-all">
                            {feature.icon}
                        </div>
                    </div>
                    <h3 className="text-white font-bold mb-2 transition-colors group-hover:text-indigo-400">{feature.title}</h3>
                    <p className="text-slate-400 text-sm leading-relaxed">{feature.desc}</p>
                </motion.div>
            ))}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-4 mb-8">
            <div className="flex-1 flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
                {['Todos', ...Object.values(ProductCategory)].map((cat) => (
                    <button 
                        key={cat} 
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-6 py-2 rounded-full border transition-all whitespace-nowrap ${
                            selectedCategory === cat 
                            ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-900/20' 
                            : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                        }`}
                    >
                        {cat}
                    </button>
                ))}
            </div>
            <button 
                onClick={() => setShowFilters(true)}
                className="flex items-center gap-2 px-6 py-2 rounded-full border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 transition-all shrink-0"
            >
                <SlidersHorizontal className="w-4 h-4" />
                <span className="hidden sm:inline">Filtros</span>
            </button>
        </div>

        {/* Featured Products Carousel */}
        {featuredProducts.length > 0 && searchQuery === '' && selectedCategory === 'Todos' && (
          <FeaturedCarousel 
            products={featuredProducts}
            onProductClick={setSelectedProduct}
            wishlist={wishlist}
            onToggleWishlist={handleToggleWishlist}
            currency={selectedCurrency}
            userCountry={userCountry}
          />
        )}

        {/* Grid */}
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-white">
            {searchQuery ? 'Resultados da Pesquisa' : selectedCategory === 'Todos' ? 'Todos os Produtos' : selectedCategory}
          </h2>
          <span className="text-slate-500 text-sm font-medium">{filteredProducts.length} produtos</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredProducts.length > 0 ? (
              filteredProducts.map((product) => (
                <ProductCard 
                  key={product.id} 
                  product={product} 
                  onClick={(p) => setSelectedProduct(p)} 
                  isWishlisted={wishlist.some(item => item.productId === product.id)}
                  onToggleWishlist={handleToggleWishlist}
                  currency={selectedCurrency}
                  userCountry={userCountry}
                />
              ))
          ) : (
              <div className="col-span-full py-20 text-center">
                  <p className="text-slate-500 text-lg">Nenhum produto encontrado para a sua pesquisa.</p>
              </div>
          )}
        </div>

        {/* Trust & Stats */}
        <div className="mt-24 py-16 border-t border-slate-800">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
                <div>
                    <p className="text-3xl md:text-4xl font-bold text-white mb-2">15k+</p>
                    <p className="text-slate-500 text-sm uppercase tracking-widest font-bold">Ativos Vendidos</p>
                </div>
                <div>
                    <p className="text-3xl md:text-4xl font-bold text-white mb-2">99.9%</p>
                    <p className="text-slate-500 text-sm uppercase tracking-widest font-bold">Uptime Seguro</p>
                </div>
                <div>
                    <p className="text-3xl md:text-4xl font-bold text-white mb-2">24/7</p>
                    <p className="text-slate-500 text-sm uppercase tracking-widest font-bold">Suporte Especializado</p>
                </div>
                <div>
                    <p className="text-3xl md:text-4xl font-bold text-white mb-2">500+</p>
                    <p className="text-slate-500 text-sm uppercase tracking-widest font-bold">Vendedores Verificados</p>
                </div>
            </div>
        </div>

        {/* CTA Section */}
        <div className="mt-24 relative rounded-3xl overflow-hidden bg-gradient-to-br from-indigo-600 to-indigo-900 p-8 md:p-16 text-center shadow-2xl shadow-indigo-500/20">
            <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
            <div className="relative z-10">
                <h2 className="text-3xl md:text-5xl font-bold text-white mb-6">Pronto para transformar o seu negócio?</h2>
                <p className="text-indigo-100 text-lg mb-10 max-w-2xl mx-auto">
                    Junte-se a milhares de empreendedores que já estão a escalar as suas operações com os ativos digitais do Prime X.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                    <button 
                        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                        className="bg-white text-indigo-600 px-8 py-4 rounded-xl font-bold hover:bg-slate-100 transition-all shadow-xl active:scale-95"
                    >
                        Começar a Explorar
                    </button>
                    <button 
                        onClick={() => user ? setCurrentPage('dashboard') : setIsLoginOpen(true)}
                        className="bg-indigo-500/30 backdrop-blur-md text-white border border-indigo-400/30 px-8 py-4 rounded-xl font-bold hover:bg-indigo-500/40 transition-all active:scale-95"
                    >
                        Tornar-se Vendedor
                    </button>
                </div>
            </div>
        </div>
      </div>
    );
  };

  return (
    <PayPalScriptProvider options={paypalOptions}>
      <div className="min-h-screen bg-slate-900 flex flex-col">
        {isProfileIncomplete && (
          <div className="bg-indigo-600 text-white py-2 px-4 text-center text-sm font-medium animate-fade-in flex items-center justify-center gap-4">
            <span>🚀 Quase lá! Complete o seu registo para ativar todas as funcionalidades.</span>
            <button 
              onClick={() => {
                setCurrentPage('profile_completion');
              }}
              className="bg-white text-indigo-600 px-3 py-1 rounded-full text-xs font-bold hover:bg-slate-100 transition-colors"
            >
              Completar agora
            </button>
          </div>
        )}
        {isEmailUnverified && (
          <div className="bg-amber-500 text-slate-900 py-2 px-4 text-center text-sm font-bold animate-fade-in flex items-center justify-center gap-4">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4" />
              <span>Verifique o seu e-mail para desbloquear compras e vendas no Prime X.</span>
            </div>
            <div className="flex gap-2">
                <button 
                  onClick={handleResendVerification}
                  disabled={resendLoading || resendSuccess}
                  className="bg-slate-900 text-white px-3 py-1 rounded-full text-xs font-bold hover:bg-slate-800 transition-colors disabled:opacity-50"
                >
                  {resendLoading ? 'A enviar...' : resendSuccess ? 'E-mail enviado!' : 'Reenviar link'}
                </button>
                <button 
                  onClick={handleCheckVerification}
                  disabled={resendLoading}
                  className="bg-amber-600 text-white px-3 py-1 rounded-full text-xs font-bold hover:bg-amber-700 transition-colors shadow-sm"
                >
                  {resendLoading ? 'A validar...' : 'Já verifiquei'}
                </button>
            </div>
          </div>
        )}
        <Navbar 
          user={user} 
          onNavigate={(page) => {
              setCurrentPage(page);
              setSelectedProduct(null);
          }} 
          onLogin={handleLogin}
          onLogout={() => setIsLogoutConfirmOpen(true)}
          onOpenCart={() => setIsCartOpen(true)}
          cartCount={cart.reduce((acc, item) => acc + item.quantity, 0)} 
          selectedCurrency={selectedCurrency}
          onCurrencyChange={handleCurrencyChange}
          logoUrl={marketplaceSettings?.logoUrl}
        />

        {/* Regional Pricing Banner */}
        {userCountry && userCountry !== 'DEFAULT' && (
          <div className="bg-indigo-600/10 border-b border-indigo-500/20 py-2 px-4">
            <div className="max-w-7xl mx-auto flex items-center justify-between text-[11px] font-bold uppercase tracking-widest">
              <div className="flex items-center gap-2 text-indigo-400">
                <Globe className="w-3 h-3" />
                <span>Preços ajustados para a sua região: {REGIONAL_RULES[userCountry]?.label || 'Global'} 🌍</span>
              </div>
              <div className="hidden sm:block text-slate-500">
                Economia inteligente baseada em localização
              </div>
            </div>
          </div>
        )}

        <LoginModal 
          isOpen={isLoginOpen}
          onClose={closeLoginModal}
          autoTriggerGoogle={autoTriggerGoogle}
        />

        <AdvancedFilters 
          isOpen={showFilters}
          onClose={() => setShowFilters(false)}
          priceRange={priceRange}
          setPriceRange={setPriceRange}
          minRating={minRating}
          setMinRating={setMinRating}
          onlyVerified={onlyVerified}
          setOnlyVerified={setOnlyVerified}
        />

        <ConfirmationModal 
          isOpen={isLogoutConfirmOpen}
          onClose={() => setIsLogoutConfirmOpen(false)}
          onConfirm={handleLogout}
          title="Sair da conta"
          message="Tem a certeza que deseja sair da sua conta? Terá de iniciar sessão novamente para aceder aos seus ativos."
          confirmText="Sair agora"
          cancelText="Permanecer"
          type="warning"
          icon="logout"
        />
        
        {renderContent()}

        <CartModal 
          isOpen={isCartOpen}
          onClose={() => setIsCartOpen(false)}
          items={cart}
          onRemove={removeFromCart}
          onUpdateQuantity={updateQuantity}
          onCheckout={() => {
              setIsCartOpen(false);
              setCurrentPage('checkout');
          }}
          currency={selectedCurrency}
        />
        
        <footer className="bg-slate-950 border-t border-slate-800 mt-auto py-20">
          <div className="max-w-7xl mx-auto px-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16 text-left">
              <div className="space-y-6">
                <div className="flex items-center gap-2">
                    <div className="bg-indigo-600 p-2 rounded-lg">
                        <Zap className="w-6 h-6 text-white fill-current" />
                    </div>
                    <h4 className="text-white font-bold text-xl tracking-tight">Prime X <span className="text-indigo-500">Marketplace</span></h4>
                </div>
                <p className="text-slate-400 text-sm leading-relaxed">
                  A plataforma líder para ativos digitais, cursos e software em Moçambique. 
                  Capacitamos criadores e impulsionamos negócios com tecnologia de ponta.
                </p>
                <div className="flex gap-4">
                  {[Mail, MessageSquare, ExternalLink].map((Icon, i) => (
                    <button key={i} className="w-10 h-10 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 hover:bg-indigo-600 hover:text-white hover:border-indigo-500 transition-all">
                        <Icon className="w-5 h-5" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-6">
                <h4 className="text-white font-bold text-sm uppercase tracking-widest">Plataforma</h4>
                <ul className="space-y-3 text-sm">
                  {['Início', 'Produtos', 'Destaques', 'Vendedores', 'Afiliados'].map((link) => (
                    <li key={link}>
                      <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="text-slate-400 hover:text-indigo-400 transition-colors flex items-center gap-2 group">
                        <ChevronRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-all -ml-4 group-hover:ml-0" />
                        {link}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-6">
                <h4 className="text-white font-bold text-sm uppercase tracking-widest">Suporte & Legal</h4>
                <ul className="space-y-3 text-sm">
                  <li>
                    <button 
                      onClick={() => marketplaceSettings?.footerLinks?.termsOfUse && window.open(marketplaceSettings.footerLinks.termsOfUse, '_blank')}
                      className="text-slate-400 hover:text-indigo-400 transition-colors"
                    >
                      Termos de Utilização
                    </button>
                  </li>
                  <li>
                    <button 
                      onClick={() => marketplaceSettings?.footerLinks?.privacyPolicy && window.open(marketplaceSettings.footerLinks.privacyPolicy, '_blank')}
                      className="text-slate-400 hover:text-indigo-400 transition-colors"
                    >
                      Política de Privacidade
                    </button>
                  </li>
                  <li>
                    <button className="text-slate-400 hover:text-indigo-400 transition-colors">Centro de Ajuda</button>
                  </li>
                  <li>
                    <button className="text-slate-400 hover:text-indigo-400 transition-colors">Contacto</button>
                  </li>
                </ul>
              </div>

              <div className="space-y-6">
                <h4 className="text-white font-bold text-sm uppercase tracking-widest">Newsletter</h4>
                <p className="text-slate-400 text-sm">Subscreva para receber as últimas novidades e ofertas exclusivas.</p>
                <div className="flex gap-2">
                    <input type="email" placeholder="O seu e-mail" className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2 text-sm text-white w-full focus:ring-2 focus:ring-indigo-500 outline-none" />
                    <button className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl transition-colors">
                        <ChevronRight className="w-5 h-5" />
                    </button>
                </div>
              </div>
            </div>
            
            <div className="pt-8 border-t border-slate-800 flex flex-col md:flex-row justify-between items-center gap-4">
                <p className="text-slate-500 text-xs">
                    © {new Date().getFullYear()} Prime X Marketplace. Todos os direitos reservados.
                </p>
                <div className="flex items-center gap-6">
                    <img src="https://www.paypalobjects.com/webstatic/mktg/logo/AM_mc_vs_dc_ae.jpg" alt="Payments" loading="lazy" className="h-6 grayscale opacity-50 hover:grayscale-0 hover:opacity-100 transition-all" />
                </div>
            </div>
          </div>
        </footer>

        <AIAssistant />
        <PushNotificationManager />
      </div>
    </PayPalScriptProvider>
  );
}

export default App;
