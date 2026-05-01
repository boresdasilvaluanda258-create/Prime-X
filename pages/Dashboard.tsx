import React, { useState, useEffect, useMemo } from 'react';
import { User, UserRole, UserAccountType, Sale, Product, ProductCategory, PaymentStatus, PaymentMethod, PaymentDetails, AdminTask, Transaction, Withdrawal, SystemLog, Notification, MarketplaceSettings, UserStatus, WishlistItem, Currency, KYCStatus, ProductComment, Order, OrderStatus } from '../types';
import { MOCK_SALES, MOCK_PRODUCTS, PLATFORM_COMMISSION_RATE } from '../constants';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  LineChart, Line, AreaChart, Area, PieChart, Pie, Cell 
} from 'recharts';
import { 
  Users, ShoppingBag, DollarSign, CheckCircle, AlertTriangle, 
  Settings, Shield, Activity, List, Plus, Search, Filter, 
  Download, ArrowUpRight, ArrowDownRight, MoreVertical, Trash2, 
  UserPlus, Check, X, Clock, Briefcase, Bell, TrendingUp, 
  CreditCard, Smartphone, Globe, Lock, Eye, EyeOff,
  LogOut, Percent, LayoutDashboard, Package, ListTodo, ShieldCheck,
  ChevronLeft, ChevronRight, ChevronDown, ChevronUp, ShieldAlert,
  ExternalLink, FileText, Heart, Phone, Mail, MapPin, User as UserIcon, MessageSquare, Star, Store, Upload
} from 'lucide-react';
import { MagicIcon, XIcon } from '../components/Icons';
import ProductForm from '../components/ProductForm';
import ConfirmationModal from '../components/ConfirmationModal';
import { VerificacaoTelefone } from '../components/VerificacaoTelefone';
import { listenToAdminNotifications, markAsRead, createNotification, deleteNotification } from '../services/notificationService';
import { auth } from '../firebase';
import { sendEmailVerification } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import { formatPrice, convertPrice, applyRegionalPricing } from '../services/currencyService';

interface DashboardProps {
  user: User;
  onNavigate?: (page: string) => void;
  selectedCurrency: Currency;
  userCountry: string;
}

const Dashboard: React.FC<DashboardProps> = ({ user, onNavigate, selectedCurrency, userCountry }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'products' | 'settings' | 'backend' | 'purchases' | 'admin_payments' | 'profile' | 'super_admin' | 'tasks' | 'wishlist' | 'affiliate_requests' | 'my_affiliations' | 'comments'>('overview');
  const [superAdminSubTab, setSuperAdminSubTab] = useState<'dashboard' | 'users' | 'payments' | 'products' | 'tasks' | 'finance' | 'security' | 'settings'>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isAdminSidebarCollapsed, setIsAdminSidebarCollapsed] = useState(false);
  const [isSuperAdminPanelsCollapsed, setIsSuperAdminPanelsCollapsed] = useState(false);
  const [selectedProductForDetails, setSelectedProductForDetails] = useState<Product | null>(null);
  
  // User Orders State
  const [userOrders, setUserOrders] = useState<Order[]>([]);
  const [isOrdersLoading, setIsOrdersLoading] = useState(false);
  
  // Wishlist State
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [isWishlistLoading, setIsWishlistLoading] = useState(false);
  
  // SuperAdmin State
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [allTasks, setAllTasks] = useState<AdminTask[]>([]);
  const [allTransactions, setAllTransactions] = useState<Transaction[]>([]);
  const [allWithdrawals, setAllWithdrawals] = useState<Withdrawal[]>([]);
  const [allLogs, setAllLogs] = useState<SystemLog[]>([]);
  const [allNotifications, setAllNotifications] = useState<Notification[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [affiliateRequests, setAffiliateRequests] = useState<any[]>([]);
  const [myAffiliateRequests, setMyAffiliateRequests] = useState<any[]>([]);
  const [affiliateSales, setAffiliateSales] = useState<any[]>([]);
  const [productComments, setProductComments] = useState<ProductComment[]>([]);
  const [commentsSortBy, setCommentsSortBy] = useState<'newest' | 'rating'>('newest');
  const [marketplaceSettings, setMarketplaceSettings] = useState<MarketplaceSettings>({
    defaultCommissionRate: 10,
    currency: 'MZN',
    language: 'pt',
    allowManualPayments: true,
    allowPaypal: true,
    maintenanceMode: false,
    minWithdrawalAmount: 500,
    maxWithdrawalAmount: 50000,
    autoApproveProducts: false,
    securityAlertsEmail: 'admin@primex.com',
    exchangeRates: {
      USD: 1,
      EUR: 0.92,
      BRL: 5.10,
      MZN: 64
    },
    footerLinks: {
      contactEmail: 'suporte@primex.com',
      contactPhone: '+258 84 000 0000',
      termsOfUse: '',
      privacyPolicy: '',
      faq: '',
      support: '',
      usefulLinks: []
    },
    paymentMethodsConfig: {
      emola: { number: '862308926', accountHolder: 'Bores da Silva Luanda' },
      mpesa: { number: '850187760', accountHolder: 'Bores da Silva Luanda' }
    },
    logoUrl: '',
    faviconUrl: ''
  });
  
  const [isSuperAdminLoading, setIsSuperAdminLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [notificationFilter, setNotificationFilter] = useState<'all' | 'unread' | 'warning' | 'error'>('all');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskAssignedTo, setTaskAssignedTo] = useState('');
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [selectedProductIdForTask, setSelectedProductIdForTask] = useState('');
  const [selectedUserForVerification, setSelectedUserForVerification] = useState<User | null>(null);
  const [isVerifyingUser, setIsVerifyingUser] = useState(false);

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    onConfirm: () => void;
    title: string;
    message: string;
    confirmText?: string;
    type?: 'danger' | 'warning' | 'info';
    icon?: 'logout' | 'delete' | 'suspend' | 'warning';
  }>({
    isOpen: false,
    onConfirm: () => {},
    title: '',
    message: ''
  });

  const [showToast, setShowToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [resendLoading, setResendLoading] = useState(false);

  const isEmailVerified = auth.currentUser?.emailVerified || user.verificationStatus?.email;

  const handleResendEmailVerification = async () => {
    if (!auth.currentUser) return;
    setResendLoading(true);
    try {
      await sendEmailVerification(auth.currentUser);
      setShowToast({ message: 'E-mail de verificação reenviado!', type: 'success' });
      setTimeout(() => setShowToast(null), 3000);
    } catch (err) {
      console.error("Error resending verification email:", err);
      setShowToast({ message: 'Erro ao reenviar e-mail de verificação.', type: 'error' });
      setTimeout(() => setShowToast(null), 3000);
    } finally {
      setResendLoading(false);
    }
  };

  const handleCheckEmailVerification = async () => {
    if (!auth.currentUser) return;
    setResendLoading(true);
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        setShowToast({ message: 'E-mail verificado com sucesso!', type: 'success' });
        setTimeout(() => setShowToast(null), 3000);
        // The sync logic in App.tsx will update Firestore, but we can trigger a refresh if needed
      } else {
        setShowToast({ message: 'O e-mail ainda não foi verificado.', type: 'error' });
        setTimeout(() => setShowToast(null), 3000);
      }
    } catch (err) {
      console.error("Error checking verification:", err);
    } finally {
      setResendLoading(false);
    }
  };

  const isVendor = user.role === UserRole.VENDOR || user.role === UserRole.SUPER_ADMIN;
  const isAdmin = user.role === UserRole.ADMIN || user.role === UserRole.SUPER_ADMIN;
  const isSuperAdmin = user.role === UserRole.SUPER_ADMIN || 
                     user.email === 'boresdasilval@gmail.com' || 
                     user.email === 'primextechnology258@gmail.com' ||
                     user.email === 'boresdasilvaluanda258@gmail.com';

  useEffect(() => {
    if (activeTab === 'admin_payments' || (activeTab === 'super_admin' && superAdminSubTab === 'payments')) {
      let unsubscribe: () => void;
      const setupPaymentsSubscription = async () => {
        const { subscribeToPendingPayments } = await import('../services/orderService');
        unsubscribe = subscribeToPendingPayments((payments) => {
          setPendingPayments(payments);
        });
      };
      setupPaymentsSubscription();
      return () => {
        if (unsubscribe) unsubscribe();
      };
    }
  }, [activeTab, superAdminSubTab]);

  useEffect(() => {
    let unsubscribe: () => void;
    if (isSuperAdmin) {
      unsubscribe = listenToAdminNotifications((notifications) => {
        setAllNotifications(notifications);
      });
    }
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [isSuperAdmin]);

  useEffect(() => {
    let unsubscribe: () => void;
    const setupSubscription = async () => {
      const { subscribeToAffiliateSales } = await import('../services/orderService');
      unsubscribe = subscribeToAffiliateSales(user.id, (sales: any[]) => {
        setAffiliateSales(sales);
      });
    };
    setupSubscription();
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [user.id]);

  useEffect(() => {
    if (activeTab === 'comments') {
      const setupCommentSubscription = async () => {
        const { subscribeToVendorComments, subscribeToAllComments } = await import('../services/commentService');
        
        let unsubscribe: () => void;
        if (isSuperAdmin) {
          unsubscribe = subscribeToAllComments((comments: ProductComment[]) => {
            setProductComments(comments);
          });
        } else {
          unsubscribe = subscribeToVendorComments(user.id, (comments: ProductComment[]) => {
            setProductComments(comments);
          });
        }
        return unsubscribe;
      };

      let unsubscribeFn: (() => void) | undefined;
      setupCommentSubscription().then(unsub => {
        unsubscribeFn = unsub;
      });

      return () => {
        if (unsubscribeFn) unsubscribeFn();
      };
    }
  }, [activeTab, user.id, isSuperAdmin]);

  useEffect(() => {
    if (activeTab === 'super_admin') {
      fetchSuperAdminData();
    }
  }, [activeTab]);

  const logActivity = async (action: string, details: string, category: 'auth' | 'finance' | 'moderation' | 'system' = 'system') => {
    try {
      const { collection, addDoc } = await import('firebase/firestore');
      const { db } = await import('../firebase');
      await addDoc(collection(db, 'logs'), {
        userId: user.id,
        userName: user.name,
        action,
        details,
        category,
        timestamp: new Date().toISOString(),
        ipAddress: '127.0.0.1' // Simulated
      });

      // Create notification for important events
      if (category === 'finance' || category === 'system') {
        await createNotification({
          userId: 'admin', // General admin notification
          title: action,
          message: details,
          type: category === 'finance' ? 'warning' : 'error',
          link: category === 'finance' ? '/dashboard?tab=super_admin&sub=payments' : '/dashboard?tab=super_admin&sub=security'
        });
      }
    } catch (err) {
      console.error("Error logging activity:", err);
    }
  };

  const fetchSuperAdminData = async () => {
    if (!isSuperAdmin) return;
    setIsSuperAdminLoading(true);
    try {
      const { collection, getDocs, query, orderBy, doc, getDoc } = await import('firebase/firestore');
      const { db } = await import('../firebase');
      
      // Fetch settings
      const settingsDoc = await getDoc(doc(db, 'settings', 'marketplace'));
      if (settingsDoc.exists()) {
        setMarketplaceSettings(settingsDoc.data() as MarketplaceSettings);
      }
      
      const [usersSnap, tasksSnap, transSnap, withSnap, logsSnap, prodSnap] = await Promise.all([
        getDocs(collection(db, 'users')),
        getDocs(query(collection(db, 'tasks'), orderBy('createdAt', 'desc'))),
        getDocs(query(collection(db, 'transactions'), orderBy('createdAt', 'desc'))),
        getDocs(query(collection(db, 'withdrawals'), orderBy('createdAt', 'desc'))),
        getDocs(query(collection(db, 'logs'), orderBy('timestamp', 'desc'))),
        getDocs(query(collection(db, 'products'), orderBy('createdAt', 'desc')))
      ]);
      
      setAllUsers(usersSnap.docs.map(doc => ({ ...doc.data(), id: doc.id } as User)));
      setAllTasks(tasksSnap.docs.map(doc => ({ ...doc.data(), id: doc.id } as AdminTask)));
      setAllTransactions(transSnap.docs.map(doc => ({ ...doc.data(), id: doc.id } as Transaction)));
      setAllWithdrawals(withSnap.docs.map(doc => ({ ...doc.data(), id: doc.id } as Withdrawal)));
      setAllLogs(logsSnap.docs.map(doc => ({ ...doc.data(), id: doc.id } as SystemLog)));
      setAllProducts(prodSnap.docs.map(doc => ({ ...doc.data(), id: doc.id } as Product)));
      
    } catch (err) {
      const { handleFirestoreError, OperationType } = await import('../firebase');
      await createNotification({
        userId: 'admin',
        title: 'Erro de Sistema',
        message: 'Falha ao carregar dados administrativos. Verifique os logs para mais detalhes.',
        type: 'error',
        link: '/dashboard?tab=super_admin&sub=security'
      });
      handleFirestoreError(err, OperationType.GET, 'super_admin_data');
    } finally {
      setIsSuperAdminLoading(false);
    }
  };

  // Update Favicon
  useEffect(() => {
    if (marketplaceSettings.faviconUrl) {
      const link: HTMLLinkElement = document.querySelector("link[rel*='icon']") || document.createElement('link');
      link.type = 'image/x-icon';
      link.rel = 'shortcut icon';
      link.href = marketplaceSettings.faviconUrl;
      document.getElementsByTagName('head')[0].appendChild(link);
    }
  }, [marketplaceSettings.faviconUrl]);

  const compressImage = (base64Str: string, maxWidth = 800, maxHeight = 800, quality = 0.7): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = base64Str;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height *= maxWidth / width;
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width *= maxHeight / height;
            height = maxHeight;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        // Use webp for better compression, fallback to original if needed
        resolve(canvas.toDataURL('image/webp', quality));
      };
      img.onerror = () => resolve(base64Str);
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2000000) { // 2MB limit for upload
        setShowToast({ message: "O logotipo deve ter menos de 2MB", type: 'error' });
        setTimeout(() => setShowToast(null), 3000);
        return;
      }
      const reader = new FileReader();
      reader.onloadend = async () => {
        const optimized = await compressImage(reader.result as string, 1200, 400, 0.8);
        setMarketplaceSettings(prev => ({ ...prev, logoUrl: optimized }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleFaviconUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2000000) { // 2MB limit for upload
        setShowToast({ message: "O favicon deve ter menos de 2MB", type: 'error' });
        setTimeout(() => setShowToast(null), 3000);
        return;
      }
      const reader = new FileReader();
      reader.onloadend = async () => {
        const optimized = await compressImage(reader.result as string, 64, 64, 0.9);
        setMarketplaceSettings(prev => ({ ...prev, faviconUrl: optimized }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePaymentMethodLogoUpload = (e: React.ChangeEvent<HTMLInputElement>, method: 'emola' | 'mpesa' | 'paypal') => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2000000) { // 2MB limit for upload
        setShowToast({ message: "O logótipo deve ter menos de 2MB", type: 'error' });
        setTimeout(() => setShowToast(null), 3000);
        return;
      }
      const reader = new FileReader();
      reader.onloadend = async () => {
        const optimized = await compressImage(reader.result as string, 400, 200, 0.8);
        setMarketplaceSettings(prev => ({
          ...prev,
          paymentMethodsConfig: {
            ...prev.paymentMethodsConfig!,
            [method]: { 
              ...(prev.paymentMethodsConfig?.[method] || { number: '', accountHolder: '' }), 
              logoUrl: optimized 
            }
          }
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePromoteToAdmin = async (targetUser: User) => {
    try {
      const { doc, updateDoc } = await import('firebase/firestore');
      const { db } = await import('../firebase');
      await updateDoc(doc(db, 'users', targetUser.id), { role: UserRole.ADMIN });
      setAllUsers(prev => prev.map(u => u.id === targetUser.id ? { ...u, role: UserRole.ADMIN } : u));
      setShowToast({ message: `${targetUser.name} agora é Administrador!`, type: 'success' });
      setTimeout(() => setShowToast(null), 3000);
    } catch (err) {
      setShowToast({ message: "Erro ao promover o utilizador.", type: 'error' });
      setTimeout(() => setShowToast(null), 3000);
    }
  };

  const handleAssignTask = async () => {
    if (!taskTitle || !taskAssignedTo) {
      setShowToast({ message: "Preencha o título e selecione um administrador", type: 'error' });
      setTimeout(() => setShowToast(null), 3000);
      return;
    }
    try {
      const { collection, addDoc, doc, setDoc } = await import('firebase/firestore');
      const { db } = await import('../firebase');
      const assignedUser = allUsers.find(u => u.id === taskAssignedTo);
      
      const newTask: Partial<AdminTask> = {
        assignedToId: taskAssignedTo,
        assignedToName: assignedUser?.name || 'Admin',
        assignedById: user.id,
        title: taskTitle,
        description: taskDesc,
        status: 'pending',
        priority: 'medium',
        createdAt: new Date().toISOString(),
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        productId: selectedProductIdForTask || undefined
      };

      const docRef = await addDoc(collection(db, 'tasks'), newTask);
      await setDoc(doc(db, 'tasks', docRef.id), { id: docRef.id }, { merge: true });
      
      setAllTasks(prev => [{ ...newTask, id: docRef.id } as AdminTask, ...prev]);
      setTaskTitle('');
      setTaskDesc('');
      setSelectedProductIdForTask('');
      setShowToast({ message: "Tarefa atribuída com sucesso!", type: 'success' });
      setTimeout(() => setShowToast(null), 3000);
    } catch (err) {
      setShowToast({ message: "Erro ao atribuir tarefa.", type: 'error' });
      setTimeout(() => setShowToast(null), 3000);
    }
  };

  // Profile State
  const [profileData, setProfileData] = useState({
    phone: user.phone || '',
    location: {
      address: user.location?.address || '',
      city: user.location?.city || '',
      country: user.location?.country || '',
      postalCode: user.location?.postalCode || '',
    },
    bankingData: {
      paypalEmail: user.bankingData?.paypalEmail || '',
      mpesaNumber: user.bankingData?.mpesaNumber || '',
      emolaNumber: user.bankingData?.emolaNumber || '',
    }
  });
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const handleSaveProfile = async () => {
    // Validate PayPal Email if provided
    if (profileData.bankingData.paypalEmail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(profileData.bankingData.paypalEmail)) {
        setShowToast({ message: "Por favor, insira um e-mail PayPal válido.", type: 'error' });
        setTimeout(() => setShowToast(null), 3000);
        return;
      }
    }

    setIsSavingProfile(true);
    try {
      const { doc, setDoc } = await import('firebase/firestore');
      const { db } = await import('../firebase');
      const { createAdminTask } = await import('../services/adminService');
      const userDocRef = doc(db, 'users', user.id);
      
      const updatedData = {
        ...profileData,
        isProfileComplete: true,
        kycStatus: KYCStatus.PENDING,
        lastActive: new Date().toISOString()
      };

      await setDoc(userDocRef, updatedData, { merge: true });

      // Create Admin Task for verification
      await createAdminTask({
        assignedToId: 'admin', // General admin pool
        assignedToName: 'Administradores',
        assignedById: user.id,
        title: `Verificação de Perfil: ${user.name}`,
        description: `O utilizador ${user.name} completou as informações de perfil e aguarda verificação.`,
        status: 'pending',
        priority: 'medium',
        dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24h from now
        targetUserId: user.id
      });

      setShowToast({ message: "Perfil enviado para verificação com sucesso!", type: 'success' });
      setTimeout(() => setShowToast(null), 3000);
    } catch (err) {
      console.error("Error saving profile:", err);
      setShowToast({ message: "Erro ao guardar o perfil.", type: 'error' });
      setTimeout(() => setShowToast(null), 3000);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleBecomeVendor = async () => {
    try {
      const { doc, updateDoc } = await import('firebase/firestore');
      const { db } = await import('../firebase');
      const userDocRef = doc(db, 'users', user.id);
      
      await updateDoc(userDocRef, { 
        role: UserRole.VENDOR,
        accountType: UserAccountType.VENDOR,
        isProfileComplete: false // Force them to complete vendor details
      });
      
      setShowToast({ message: "Parabéns! Agora é um Vendedor. Complete o seu perfil para começar.", type: 'success' });
      setTimeout(() => {
        setShowToast(null);
        onNavigate?.('profile_completion');
      }, 2000);
      
      logActivity('Upgrade de Conta', 'Utilizador tornou-se vendedor', 'system');
    } catch (err) {
      console.error("Error becoming vendor:", err);
      setShowToast({ message: "Erro ao processar o pedido.", type: 'error' });
      setTimeout(() => setShowToast(null), 3000);
    }
  };

  // Mock Admin Payments
  const [pendingPayments, setPendingPayments] = useState<PaymentDetails[]>([]);

  const handleApprove = async (paymentId: string, orderId: string) => {
      const payment = pendingPayments.find(p => (p as any).id === paymentId);
      if (!payment) return;

      const { updatePaymentStatus } = await import('../services/orderService');
      await updatePaymentStatus(paymentId, orderId, PaymentStatus.PAID);
      
      logActivity('Pagamento Aprovado', `Ref: ${payment.reference} - ${formatPrice(payment.amountExpected, selectedCurrency)}`, 'finance');

      await createNotification({
        userId: 'admin',
        title: 'Pagamento Aprovado',
        message: `O pagamento ref ${payment.reference} foi aprovado manualmente.`,
        type: 'success',
        link: '/dashboard?tab=super_admin&sub=payments'
      });
  };

  const handleReject = async (paymentId: string, orderId: string) => {
      const payment = pendingPayments.find(p => (p as any).id === paymentId);
      if (!payment) return;

      const { updatePaymentStatus } = await import('../services/orderService');
      await updatePaymentStatus(paymentId, orderId, PaymentStatus.REJECTED);

      logActivity('Pagamento Rejeitado', `Ref: ${payment.reference}`, 'finance');

      await createNotification({
        userId: 'admin',
        title: 'Pagamento Rejeitado',
        message: `O pagamento ref ${payment.reference} foi rejeitado.`,
        type: 'error',
        link: '/dashboard?tab=super_admin&sub=payments'
      });
  };

  // Monitor for fraud alerts in pending payments
  useEffect(() => {
    const checkFraud = async () => {
      for (const payment of pendingPayments) {
        if (payment.status === PaymentStatus.MANUAL_REVIEW && payment.score < 70) {
          // Check if notification already exists (simulated check)
          const alreadyNotified = allNotifications.some(n => n.message.includes(payment.reference) && n.title.includes('Possível Fraude'));
          if (!alreadyNotified) {
            await createNotification({
              userId: 'admin',
              title: 'Possível Fraude Detectada',
              message: `Alerta de risco para o pagamento ref ${payment.reference}. Score de segurança: ${payment.score}/100.`,
              type: 'warning',
              link: '/dashboard?tab=super_admin&sub=payments'
            });
          }
        }
      }
    };
    if (isSuperAdmin && pendingPayments.length > 0) {
      checkFraud();
    }
  }, [pendingPayments, isSuperAdmin, allNotifications]);

  const vendorSales = MOCK_SALES; 
  const totalSales = vendorSales.reduce((acc, curr) => acc + curr.amount, 0);
  const totalCommission = totalSales * PLATFORM_COMMISSION_RATE;
  const netEarnings = totalSales - totalCommission;

  const chartData = vendorSales.map(s => ({
    name: s.date,
    amount: s.amount
  }));

  const renderAdminPayments = () => (
      <div className="space-y-6 animate-fade-in">
          <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
              <table className="w-full text-left">
                  <thead className="bg-slate-900/50 text-slate-400 text-xs uppercase tracking-wider">
                      <tr>
                          <th className="px-6 py-4">Referência</th>
                          <th className="px-6 py-4">Método</th>
                          <th className="px-6 py-4">Código</th>
                          <th className="px-6 py-4">Score</th>
                          <th className="px-6 py-4">Status</th>
                          <th className="px-6 py-4 text-right">Ações</th>
                      </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700">
                      {pendingPayments.map((p) => (
                          <tr key={p.orderId} className="hover:bg-slate-700/30 transition-colors">
                              <td className="px-6 py-4">
                                  <p className="text-white font-medium">{p.reference}</p>
                                  <p className="text-[10px] text-slate-500">{new Date(p.createdAt).toLocaleString()}</p>
                              </td>
                              <td className="px-6 py-4 text-slate-300 text-sm">{p.method}</td>
                              <td className="px-6 py-4 font-mono text-xs text-indigo-300">{p.transactionCode}</td>
                              <td className="px-6 py-4">
                                  <div className="flex items-center gap-2">
                                      <div className="w-12 h-2 bg-slate-900 rounded-full overflow-hidden">
                                          <div 
                                            className={`h-full ${p.score >= 80 ? 'bg-emerald-500' : p.score >= 50 ? 'bg-amber-500' : 'bg-red-500'}`} 
                                            style={{ width: `${p.score}%` }}
                                          ></div>
                                      </div>
                                      <span className="text-xs font-bold text-white">{p.score}</span>
                                  </div>
                              </td>
                              <td className="px-6 py-4">
                                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                      p.status === PaymentStatus.PAID ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                                      p.status === PaymentStatus.REJECTED ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                                      p.status === PaymentStatus.AUTO_APPROVED ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' :
                                      p.status === PaymentStatus.MANUAL_REVIEW ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                                      p.status === PaymentStatus.WAITING_VERIFICATION ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' :
                                      'bg-slate-500/10 text-slate-400 border border-slate-500/20'
                                  }`}>
                                      <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                                          p.status === PaymentStatus.PAID ? 'bg-emerald-400 animate-pulse' :
                                          p.status === PaymentStatus.REJECTED ? 'bg-red-400' :
                                          p.status === PaymentStatus.AUTO_APPROVED ? 'bg-blue-400 animate-pulse' :
                                          p.status === PaymentStatus.MANUAL_REVIEW ? 'bg-amber-400 animate-pulse' :
                                          p.status === PaymentStatus.WAITING_VERIFICATION ? 'bg-indigo-400 animate-pulse' :
                                          'bg-slate-400'
                                      }`}></span>
                                      {p.status.replace('_', ' ')}
                                  </span>
                              </td>
                              <td className="px-6 py-4 text-right space-x-2">
                                  {p.status !== PaymentStatus.PAID && p.status !== PaymentStatus.REJECTED && (
                                      <>
                                          <button 
                                            onClick={() => handleReject((p as any).id, p.orderId)}
                                            className="text-red-400 hover:bg-red-400/10 p-2 rounded transition-colors"
                                          >
                                              Rejeitar
                                          </button>
                                          <button 
                                            onClick={() => handleApprove((p as any).id, p.orderId)}
                                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded text-xs font-bold transition-colors"
                                          >
                                              Aprovar
                                          </button>
                                      </>
                                  )}
                              </td>
                          </tr>
                      ))}
                  </tbody>
              </table>
          </div>
      </div>
  );

  const renderPurchases = () => (
    <div className="space-y-6 animate-fade-in">
      {isOrdersLoading ? (
        <div className="flex items-center justify-center py-20 bg-slate-800/50 rounded-3xl border border-slate-700">
          <motion.div 
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
            className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full"
          />
        </div>
      ) : userOrders.length === 0 ? (
        <div className="bg-slate-800 p-12 rounded-3xl border border-slate-700 text-center">
          <div className="w-20 h-20 bg-slate-700/30 rounded-full flex items-center justify-center mx-auto mb-6 text-slate-500">
            <ShoppingBag className="w-10 h-10" />
          </div>
          <p className="text-slate-400 mb-8 text-lg">Ainda não realizou nenhuma compra.</p>
          <button 
            onClick={() => onNavigate?.('marketplace')}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-xl font-bold transition-all shadow-lg shadow-indigo-500/20 flex items-center gap-2 mx-auto"
          >
            Começar a Comprar <ExternalLink className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {userOrders.map((order) => (
            <div key={order.id} className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-lg hover:border-indigo-500/30 transition-all group">
              <div className="p-6 border-b border-slate-700/50 flex flex-wrap justify-between items-center gap-4 bg-slate-800/50">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-indigo-500/10 rounded-xl text-indigo-400">
                    <Package className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-white font-bold text-lg flex items-center gap-2">
                      Encomenda #{order.id.slice(-6).toUpperCase()}
                    </h4>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                      <Clock className="w-3 h-3" /> {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <p className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-0.5">Total</p>
                    <p className="text-xl font-bold text-white leading-none">
                      {formatPrice(convertPrice(order.total, selectedCurrency), selectedCurrency)}
                    </p>
                  </div>
                  <div className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-widest border shadow-inner ${
                    order.status === OrderStatus.PAID ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                    order.status === OrderStatus.PENDING ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                    order.status === OrderStatus.CANCELLED ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' :
                    'bg-slate-700/50 text-slate-400 border-slate-600'
                  }`}>
                    {order.status}
                  </div>
                </div>
              </div>
              
              <div className="p-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 space-y-4">
                    <h5 className="text-[10px] uppercase font-bold text-slate-500 tracking-widest">Produtos Adquiridos</h5>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="flex gap-4 p-3 bg-slate-900/40 rounded-xl border border-slate-700/30 group-hover:border-slate-600 transition-colors">
                          <img src={item.image} loading="lazy" className="w-16 h-16 object-cover rounded-lg shadow-md" alt={item.title} />
                          <div className="min-w-0">
                            <h6 className="text-white font-bold text-sm truncate">{item.title}</h6>
                            <p className="text-xs text-slate-500 mt-1">{item.category}</p>
                            <p className="text-xs font-bold text-indigo-400 mt-1">
                              {formatPrice(convertPrice(item.price, selectedCurrency), selectedCurrency)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  <div className="space-y-4">
                    <h5 className="text-[10px] uppercase font-bold text-slate-500 tracking-widest">Informação de Pagamento</h5>
                    <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-700 space-y-3">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-400">Método</span>
                        <span className="font-bold text-white flex items-center gap-1.5">
                          {order.paymentMethod === 'PAYPAL' ? (
                            <><Globe className="w-3 h-3 text-indigo-400" /> PayPal</>
                          ) : (
                            <><Smartphone className="w-3 h-3 text-emerald-400" /> {order.paymentMethod}</>
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-400">Referência</span>
                        <span className="font-mono text-indigo-300 font-bold">{order.reference}</span>
                      </div>
                      <div className="pt-2 border-t border-slate-700/50 mt-2">
                        {order.status === OrderStatus.PAID ? (
                          <button 
                            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-2.5 rounded-lg transition-all shadow-lg shadow-indigo-900/20 flex items-center justify-center gap-2"
                          >
                            <Download className="w-3 h-3" /> Descarregar Acesso
                          </button>
                        ) : order.status === OrderStatus.PENDING ? (
                          <p className="text-[10px] text-amber-400/80 italic text-center leading-tight">
                            A aguardar validação do pagamento para libertar o acesso.
                          </p>
                        ) : (
                          <p className="text-[10px] text-slate-500 italic text-center">
                            Acesso indisponível para esta encomenda.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  useEffect(() => {
    if (activeTab === 'settings' && !isSuperAdmin) {
      setActiveTab('overview');
    }
  }, [activeTab, isSuperAdmin]);

  useEffect(() => {
    let unsubscribe: () => void;
    if (activeTab === 'wishlist') {
      setIsWishlistLoading(true);
      import('../services/wishlistService').then(({ subscribeToWishlist }) => {
        unsubscribe = subscribeToWishlist(user.id, (items) => {
          setWishlistItems(items);
          setIsWishlistLoading(false);
        });
      });
    }
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [activeTab, user.id]);

  useEffect(() => {
    let unsubscribeVendor: () => void;
    let unsubscribeUser: () => void;

    if (isVendor) {
      import('../services/affiliateService').then(({ subscribeToVendorAffiliateRequests }) => {
        unsubscribeVendor = subscribeToVendorAffiliateRequests(user.id, (requests) => {
          setAffiliateRequests(requests);
        });
      });
    }

    import('../services/affiliateService').then(({ subscribeToUserAffiliateRequests }) => {
      unsubscribeUser = subscribeToUserAffiliateRequests(user.id, (requests) => {
        setMyAffiliateRequests(requests);
      });
    });

    return () => {
      if (unsubscribeVendor) unsubscribeVendor();
      if (unsubscribeUser) unsubscribeUser();
    };
  }, [user.id, isVendor]);

  useEffect(() => {
    let unsubscribe: () => void;
    if (activeTab === 'purchases') {
      setIsOrdersLoading(true);
      import('../services/orderService').then(({ subscribeToUserOrders }) => {
        unsubscribe = subscribeToUserOrders(user.id, (orders) => {
          setUserOrders(orders);
          setIsOrdersLoading(false);
        });
      });
    }
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [activeTab, user.id]);

  const handleRemoveFromWishlist = async (id: string) => {
    try {
      const { removeFromWishlist } = await import('../services/wishlistService');
      await removeFromWishlist(id);
    } catch (err) {
      console.error("Error removing from wishlist:", err);
    }
  };

  const renderWishlist = () => (
    <div className="space-y-6 animate-fade-in">
      {isWishlistLoading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-10 h-10 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
        </div>
      ) : wishlistItems.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {wishlistItems.map(item => (
            <div key={item.id} className="bg-slate-800 rounded-xl overflow-hidden border border-slate-700 shadow-lg group relative">
              <img src={item.productImage} loading="lazy" className="w-full h-32 object-cover opacity-80 group-hover:opacity-100 transition-opacity" alt={item.productTitle} />
              <button 
                onClick={() => handleRemoveFromWishlist(item.id)}
                className="absolute top-2 right-2 p-2 bg-rose-500 text-white rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                title="Remover da lista de desejos"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <div className="p-4">
                <h4 className="text-white font-bold mb-1 truncate">{item.productTitle}</h4>
                <div className="flex items-center justify-between mt-4">
                  <span className="text-indigo-400 font-bold">${item.productPrice.toFixed(2)}</span>
                  <button 
                    onClick={() => onNavigate?.('home')} // Or redirect to product details if possible
                    className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1"
                  >
                    Ver Produto <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-slate-800 p-12 rounded-3xl border border-slate-700 text-center">
          <div className="w-20 h-20 bg-rose-500/10 rounded-full flex items-center justify-center text-rose-400 mx-auto mb-6">
            <Heart className="w-10 h-10" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">A sua lista está vazia</h3>
          <p className="text-slate-400 mb-8">Guarde os produtos que mais gostou para encontrá-los facilmente depois.</p>
          <button 
            onClick={() => onNavigate?.('home')}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-xl font-bold transition-all"
          >
            Explorar Marketplace
          </button>
        </div>
      )}
    </div>
  );

  const renderCommentsModeration = () => {
    const sortedComments = [...productComments].sort((a, b) => {
      if (commentsSortBy === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      } else {
        return b.rating - a.rating;
      }
    });

    return (
      <div className="space-y-6 animate-fade-in">
        <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-xl">
          <div className="p-6 border-b border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-bold text-white">Moderação de Comentários</h3>
              <p className="text-xs text-slate-400 mt-1">Gerencie as avaliações dos seus produtos.</p>
            </div>
            <div className="flex items-center gap-2 bg-slate-900/50 border border-slate-700 rounded-lg px-3 py-2">
              <Filter className="w-4 h-4 text-slate-500" />
              <span className="text-xs text-slate-500 font-bold uppercase">Ordenar:</span>
              <select 
                value={commentsSortBy}
                onChange={(e) => setCommentsSortBy(e.target.value as any)}
                className="bg-transparent text-xs text-white outline-none cursor-pointer"
              >
                <option value="newest" className="bg-slate-800">Mais Recentes</option>
                <option value="rating" className="bg-slate-800">Melhor Avaliação</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-900/50 text-slate-500 text-[10px] uppercase font-bold tracking-wider">
                <tr>
                  <th className="px-6 py-4">Utilizador</th>
                  <th className="px-6 py-4">Comentário</th>
                  <th className="px-6 py-4">Avaliação</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {sortedComments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                      Nenhum comentário encontrado.
                    </td>
                  </tr>
                ) : (
                  sortedComments.map((comment) => (
                    <tr key={comment.id} className="hover:bg-slate-700/30 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-slate-700 rounded-full flex items-center justify-center overflow-hidden">
                          {comment.userAvatar ? <img src={comment.userAvatar} loading="lazy" alt="" className="w-full h-full object-cover" /> : <UserIcon className="w-4 h-4 text-slate-500" />}
                        </div>
                        <span className="text-sm font-medium text-white">{comment.userName}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-xs text-slate-400 line-clamp-2 max-w-xs">{comment.content}</p>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star key={star} className={`w-3 h-3 ${star <= comment.rating ? 'text-amber-400 fill-amber-400' : 'text-slate-600'}`} />
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                        comment.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400' :
                        comment.status === 'pending' ? 'bg-amber-500/20 text-amber-400' :
                        'bg-rose-500/20 text-rose-400'
                      }`}>
                        {comment.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        {comment.status !== 'approved' && (
                          <button 
                            onClick={async () => {
                              const { updateCommentStatus } = await import('../services/commentService');
                              await updateCommentStatus(comment.id, 'approved');
                            }}
                            className="p-2 bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600 hover:text-white rounded-lg transition-all"
                            title="Aprovar"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        {comment.status !== 'rejected' && (
                          <button 
                            onClick={async () => {
                              const { updateCommentStatus } = await import('../services/commentService');
                              await updateCommentStatus(comment.id, 'rejected');
                            }}
                            className="p-2 bg-rose-600/20 text-rose-400 hover:bg-rose-600 hover:text-white rounded-lg transition-all"
                            title="Rejeitar"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                        <button 
                          onClick={async () => {
                            const { deleteComment } = await import('../services/commentService');
                            await deleteComment(comment.id);
                          }}
                          className="p-2 bg-slate-700 hover:bg-rose-600 text-slate-400 hover:text-white rounded-lg transition-all"
                          title="Excluir"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

  const renderMyAffiliations = () => {
    const totalEarnings = affiliateSales.reduce((acc, sale) => acc + (sale.affiliateCommission || 0), 0);
    const approvedAffiliations = myAffiliateRequests.filter(req => req.status === 'approved');

    return (
      <div className="space-y-6 animate-fade-in">
        {/* Earnings Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl">
            <div className="flex items-center gap-4 mb-4">
              <div className="p-3 bg-emerald-500/20 rounded-xl">
                <DollarSign className="w-6 h-6 text-emerald-400" />
              </div>
              <div>
                <p className="text-xs text-slate-400 uppercase font-bold">Ganhos Totais</p>
                <h3 className="text-2xl font-bold text-white">{formatPrice(convertPrice(totalEarnings, selectedCurrency), selectedCurrency)}</h3>
              </div>
            </div>
          </div>
          <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl">
            <div className="flex items-center gap-4 mb-4">
              <div className="p-3 bg-indigo-500/20 rounded-xl">
                <ShoppingBag className="w-6 h-6 text-indigo-400" />
              </div>
              <div>
                <p className="text-xs text-slate-400 uppercase font-bold">Vendas Indicadas</p>
                <h3 className="text-2xl font-bold text-white">{affiliateSales.length}</h3>
              </div>
            </div>
          </div>
          <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl">
            <div className="flex items-center gap-4 mb-4">
              <div className="p-3 bg-amber-500/20 rounded-xl">
                <ExternalLink className="w-6 h-6 text-amber-400" />
              </div>
              <div>
                <p className="text-xs text-slate-400 uppercase font-bold">Produtos Ativos</p>
                <h3 className="text-2xl font-bold text-white">{approvedAffiliations.length}</h3>
              </div>
            </div>
          </div>
        </div>

        {/* Affiliate Links */}
        <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-xl">
          <div className="p-6 border-b border-slate-700">
            <h3 className="text-lg font-bold text-white">Meus Links de Afiliado</h3>
            <p className="text-xs text-slate-400 mt-1">Copie seus links exclusivos e comece a ganhar comissões.</p>
          </div>
          <div className="p-6 space-y-4">
            {approvedAffiliations.length === 0 ? (
              <p className="text-center py-8 text-slate-500">Você ainda não tem afiliações aprovadas.</p>
            ) : (
              approvedAffiliations.map(req => (
                <div key={req.id} className="bg-slate-900/50 p-4 rounded-xl border border-slate-700 flex flex-col md:flex-row items-center gap-4">
                  <div className="flex-1">
                    <h4 className="text-sm font-bold text-white">{req.productTitle}</h4>
                    <p className="text-[10px] text-slate-500">ID do Produto: {req.productId}</p>
                  </div>
                  <div className="flex gap-2 w-full md:w-auto">
                    <input 
                      type="text" 
                      readOnly 
                      value={`${window.location.origin}/product/${req.productId}?ref=${user.id}`} 
                      className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs font-mono flex-1 md:w-64" 
                    />
                    <button 
                      onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}/product/${req.productId}?ref=${user.id}`);
                        setShowToast({ message: "Link copiado!", type: 'success' });
                        setTimeout(() => setShowToast(null), 2000);
                      }}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2 rounded-lg transition-all"
                    >
                      Copiar
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Sales History */}
        <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-xl">
          <div className="p-6 border-b border-slate-700">
            <h3 className="text-lg font-bold text-white">Histórico de Vendas</h3>
            <p className="text-xs text-slate-400 mt-1">Acompanhe suas comissões em tempo real.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-900/50 text-slate-500 text-[10px] uppercase font-bold tracking-wider">
                <tr>
                  <th className="px-6 py-4">Produto</th>
                  <th className="px-6 py-4">Data</th>
                  <th className="px-6 py-4">Valor Venda</th>
                  <th className="px-6 py-4 text-right">Sua Comissão</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {affiliateSales.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-slate-500">
                      Nenhuma venda registrada ainda.
                    </td>
                  </tr>
                ) : (
                  affiliateSales.map((sale) => (
                    <tr key={sale.id} className="hover:bg-slate-700/30 transition-colors">
                      <td className="px-6 py-4">
                        <p className="text-sm font-bold text-white">{sale.productName}</p>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-400">
                        {new Date(sale.date).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-sm text-white">
                        {formatPrice(convertPrice(sale.amount, selectedCurrency), selectedCurrency)}
                      </td>
                      <td className="px-6 py-4 text-right text-sm font-bold text-emerald-400">
                        +{formatPrice(convertPrice(sale.affiliateCommission, selectedCurrency), selectedCurrency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-xl">
          <div className="p-6 border-b border-slate-700">
            <h3 className="text-lg font-bold text-white">Minhas Solicitações de Afiliação</h3>
            <p className="text-xs text-slate-400 mt-1">Acompanhe o status dos seus pedidos para promover produtos.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-900/50 text-slate-500 text-[10px] uppercase font-bold tracking-wider">
                <tr>
                  <th className="px-6 py-4">Produto</th>
                  <th className="px-6 py-4">Data</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Observações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {myAffiliateRequests.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-12 text-center text-slate-500">
                      Você ainda não solicitou afiliação para nenhum produto.
                    </td>
                  </tr>
                ) : (
                  myAffiliateRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-700/30 transition-colors">
                      <td className="px-6 py-4">
                        <p className="text-sm font-bold text-white">{req.productTitle}</p>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-400">
                        {new Date(req.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-4">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                          req.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400' :
                          req.status === 'pending' ? 'bg-amber-500/20 text-amber-400' :
                          'bg-rose-500/20 text-rose-400'
                        }`}>
                          {req.status === 'approved' ? 'Aprovado' : req.status === 'pending' ? 'Verificado' : 'Rejeitado'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right text-xs text-slate-500 italic">
                        {req.rejectionReason || (req.status === 'approved' ? 'Pronto para promover!' : 'Aguardando análise...')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderAffiliateRequests = () => (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-xl">
        <div className="p-6 border-b border-slate-700 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-white">Solicitações de Afiliados</h3>
            <p className="text-xs text-slate-400 mt-1">Analise quem deseja promover seus produtos.</p>
          </div>
          <span className="bg-indigo-500/10 text-indigo-400 text-xs px-3 py-1 rounded-full font-bold border border-indigo-500/20">
            {affiliateRequests.filter(r => r.status === 'pending').length} Verificados
          </span>
        </div>
        <div className="divide-y divide-slate-700">
          {affiliateRequests.length === 0 ? (
            <div className="p-12 text-center">
              <Users className="w-12 h-12 text-slate-700 mx-auto mb-4" />
              <p className="text-slate-500">Nenhuma solicitação de afiliação recebida.</p>
            </div>
          ) : (
            affiliateRequests.map((req) => (
              <div key={req.id} className="p-6 hover:bg-slate-700/30 transition-colors">
                <div className="flex flex-col lg:flex-row gap-8 items-start justify-between">
                  <div className="flex-1 w-full">
                    {/* Header with Requester Info */}
                    <div className="flex items-center gap-4 mb-6">
                      <div className="w-12 h-12 rounded-full bg-slate-700 border border-slate-600 overflow-hidden flex-shrink-0">
                        {req.requesterProfile?.avatar ? (
                          <img src={req.requesterProfile.avatar} loading="lazy" alt={req.requesterName} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-400 font-bold">
                            {req.requesterName.charAt(0)}
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-3">
                          <h4 className="font-bold text-white text-lg">{req.requesterName}</h4>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                            req.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400' :
                            req.status === 'pending' ? 'bg-amber-500/20 text-amber-400' :
                            'bg-rose-500/20 text-rose-400'
                          }`}>
                            {req.status === 'approved' ? 'Aprovado' : req.status === 'pending' ? 'Verificado' : 'Rejeitado'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                          <span className="text-xs text-slate-400 flex items-center gap-1">
                            <Mail className="w-3 h-3" /> {req.requesterEmail}
                          </span>
                          {req.requesterProfile?.phone && (
                            <span className="text-xs text-slate-400 flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {req.requesterProfile.phone}
                            </span>
                          )}
                          {req.requesterProfile?.location && (
                            <span className="text-xs text-slate-400 flex items-center gap-1">
                              <MapPin className="w-3 h-3" /> {req.requesterProfile.location}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                      {/* Profile Details */}
                      <div className="bg-slate-900/40 p-4 rounded-xl border border-slate-700/50">
                        <h5 className="text-[10px] uppercase text-slate-500 font-bold mb-3 flex items-center gap-2">
                          <UserIcon className="w-3 h-3" /> Perfil do Afiliado
                        </h5>
                        <div className="space-y-2">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-500">Membro desde:</span>
                            <span className="text-slate-300">{req.requesterProfile?.joinedAt ? new Date(req.requesterProfile.joinedAt).toLocaleDateString() : 'N/A'}</span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-500">Nível de Vendedor:</span>
                            <span className="text-indigo-400 font-medium">{req.requesterProfile?.vendorLevel || 'Iniciante'}</span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-500">Perfil Completo:</span>
                            <span className={req.requesterProfile?.isProfileComplete ? 'text-emerald-400' : 'text-amber-400'}>
                              {req.requesterProfile?.isProfileComplete ? 'Sim' : 'Não'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Product Info */}
                      <div className="bg-slate-900/40 p-4 rounded-xl border border-slate-700/50">
                        <h5 className="text-[10px] uppercase text-slate-500 font-bold mb-3 flex items-center gap-2">
                          <Package className="w-3 h-3" /> Produto Solicitado
                        </h5>
                        <p className="text-sm font-bold text-white mb-1">{req.productTitle}</p>
                        <p className="text-[10px] text-slate-500">ID: {req.productId}</p>
                        <p className="text-[10px] text-slate-500 mt-2">Solicitado em: {new Date(req.createdAt).toLocaleString()}</p>
                      </div>
                    </div>

                    {/* Promotion Plan */}
                    <div className="bg-slate-900/60 p-5 rounded-xl border border-slate-700">
                      <h5 className="text-[10px] uppercase text-slate-500 font-bold mb-3">Plano de Promoção:</h5>
                      <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{req.promotionPlan}</p>
                    </div>
                  </div>

                  {/* Actions */}
                  {req.status === 'pending' && (
                    <div className="flex flex-col gap-3 w-full lg:w-48 mt-4 lg:mt-0">
                      <button 
                        onClick={async () => {
                          const { updateAffiliateRequestStatus } = await import('../services/affiliateService');
                          await updateAffiliateRequestStatus(req.id, 'approved');
                          logActivity('Afiliado Aprovado', `Aprovado ${req.requesterName} para o produto ${req.productTitle}`, 'moderation');
                        }}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-xl text-sm font-bold transition-all shadow-lg shadow-emerald-900/20 flex items-center justify-center gap-2"
                      >
                        <Check className="w-4 h-4" /> Aprovar
                      </button>
                      <button 
                        onClick={async () => {
                          const reason = prompt("Motivo da rejeição (opcional):");
                          const { updateAffiliateRequestStatus } = await import('../services/affiliateService');
                          await updateAffiliateRequestStatus(req.id, 'rejected', reason || undefined);
                          logActivity('Afiliado Rejeitado', `Rejeitado ${req.requesterName} para o produto ${req.productTitle}`, 'moderation');
                        }}
                        className="w-full bg-slate-700 hover:bg-slate-600 text-white px-6 py-3 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2"
                      >
                        <X className="w-4 h-4" /> Rejeitar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );

  const renderOverview = () => (
    <div className="space-y-6 animate-fade-in">
      {isVendor ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
                <h3 className="text-slate-400 text-sm uppercase tracking-wider">Receita Total</h3>
                <p className="text-3xl font-bold text-white mt-2">R$ {totalSales.toFixed(2)}</p>
                </div>
                <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
                <h3 className="text-slate-400 text-sm uppercase tracking-wider">Lucro Líquido</h3>
                <p className="text-3xl font-bold text-emerald-400 mt-2">R$ {netEarnings.toFixed(2)}</p>
                <p className="text-xs text-slate-500 mt-1">Após taxa de 30% da plataforma</p>
                </div>
                <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
                <h3 className="text-slate-400 text-sm uppercase tracking-wider">Vendas Totais</h3>
                <p className="text-3xl font-bold text-indigo-400 mt-2">{vendorSales.length}</p>
                </div>
            </div>

            <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 h-80">
                <h3 className="text-lg font-semibold mb-4 text-white">Análise de Vendas</h3>
                <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis dataKey="name" stroke="#94a3b8" />
                    <YAxis stroke="#94a3b8" />
                    <Tooltip 
                        contentStyle={{ backgroundColor: '#1e293b', borderColor: '#475569', color: '#fff' }} 
                        itemStyle={{ color: '#fff' }}
                        formatter={(value: number) => [`R$ ${value}`, 'Valor']}
                    />
                    <Bar dataKey="amount" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
                </ResponsiveContainer>
            </div>
          </>
      ) : (
          <div className="bg-slate-800 p-8 rounded-xl border border-slate-700 text-center">
              <h2 className="text-2xl font-bold text-white">Bem-vindo ao seu Painel</h2>
              <p className="text-slate-400">Aqui pode gerir as suas compras e configurações.</p>
              <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-slate-900 p-6 rounded-lg border border-slate-700">
                      <p className="text-slate-500 text-xs uppercase mb-1">Produtos Adquiridos</p>
                      <p className="text-2xl font-bold text-white">2</p>
                  </div>
                  <div className="bg-slate-900 p-6 rounded-lg border border-slate-700">
                      <p className="text-slate-500 text-xs uppercase mb-1">Status da Conta</p>
                      <p className="text-2xl font-bold text-emerald-400">
                        {user.verificationStatus?.email ? 'Verificada' : 'Pendente Verificação'}
                    </p>
                  </div>
              </div>

              <div className="mt-12 p-8 bg-indigo-600/10 border border-indigo-500/20 rounded-2xl text-center">
                  <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center text-white mx-auto mb-4 shadow-lg shadow-indigo-500/20">
                      <Store className="w-8 h-8" />
                  </div>
                  <h4 className="text-xl font-bold text-white mb-2">Torne-se um Vendedor</h4>
                  <p className="text-slate-400 max-w-md mx-auto mb-6">
                      Comece a vender seus próprios produtos digitais, cursos ou mentorias e ganhe dinheiro na nossa plataforma.
                  </p>
                  <button 
                    onClick={handleBecomeVendor}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-xl font-bold transition-all shadow-lg shadow-indigo-500/20 flex items-center gap-2 mx-auto"
                  >
                    Ativar Conta de Vendedor <ArrowUpRight className="w-5 h-5" />
                  </button>
              </div>
          </div>
      )}
    </div>
  );

  const renderProductForm = () => {
    const needsVerification = !user.isProfileComplete || !user.verificationStatus?.phone || !user.verificationStatus?.email;
    if (needsVerification && user.role !== UserRole.SUPER_ADMIN) {
      return (
        <div className="bg-slate-800 p-12 rounded-3xl border border-slate-700 text-center animate-fade-in">
          <div className="w-20 h-20 bg-indigo-500/10 rounded-full flex items-center justify-center text-indigo-400 mx-auto mb-6">
            <ShieldAlert className="w-10 h-10" />
          </div>
          <h3 className="text-2xl font-bold text-white mb-4">Acesso Restrito</h3>
          <p className="text-slate-400 mb-8 max-w-md mx-auto">
            Para começar a vender no Prime X, precisa de completar o seu perfil e verificar o seu número de WhatsApp.
          </p>
          <button 
            onClick={() => onNavigate?.('profile_completion')}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-xl font-bold transition-all shadow-lg shadow-indigo-500/20"
          >
            Verificar Agora
          </button>
        </div>
      );
    }

    return (
      <div className="max-w-4xl animate-fade-in">
        <ProductForm 
          onSuccess={() => setActiveTab('overview')}
          onCancel={() => setActiveTab('overview')}
        />
      </div>
    );
  };

  const renderSettings = () => (
      <div className="space-y-8 max-w-3xl animate-fade-in">
          <div className="bg-slate-800 p-8 rounded-xl border border-slate-700">
              <h3 className="text-xl font-bold mb-4 text-white flex items-center gap-2">
                  <img src="https://www.paypalobjects.com/webstatic/icon/pp258.png" loading="lazy" className="h-6 w-6" alt="paypal"/>
                  Configuração de Pagamento (PayPal)
              </h3>
              <p className="text-slate-400 text-sm mb-6">Conecte sua conta PayPal Business para receber pagamentos automaticamente.</p>
              
              <div className="space-y-4">
                  <div>
                      <label className="block text-sm font-medium text-slate-400 mb-1">PayPal Client ID</label>
                      <input type="text" className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none" placeholder="Ex: Ad34...98s" />
                  </div>
                  <div>
                      <label className="block text-sm font-medium text-slate-400 mb-1">Email da Conta Business</label>
                      <input type="email" className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none" value={user.email} readOnly />
                  </div>
              </div>
              <button className="mt-4 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-medium">Guardar Credenciais do PayPal</button>
          </div>

          <div className="bg-slate-800 p-8 rounded-xl border border-slate-700">
              <h3 className="text-xl font-bold mb-4 text-white flex items-center gap-2">
                  <svg className="w-6 h-6 text-emerald-500" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/></svg>
                  Ligação Supabase (Base de Dados)
              </h3>
              <p className="text-slate-400 text-sm mb-6">Configure as credenciais do seu projeto Supabase para armazenamento de dados e autenticação.</p>
              
              <div className="space-y-4">
                  <div>
                      <label className="block text-sm font-medium text-slate-400 mb-1">Project URL</label>
                      <input type="text" className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none" placeholder="https://xyz.supabase.co" />
                  </div>
                  <div>
                      <label className="block text-sm font-medium text-slate-400 mb-1">Anon Key (Public)</label>
                      <input type="password" className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none" placeholder="eyJhbGciOiJIUzI1NiIsInR5..." />
                  </div>
              </div>
              <button className="mt-4 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-medium">Testar Ligação Supabase</button>
          </div>
      </div>
  );

  const renderBackendCode = () => (
      <div className="space-y-6 animate-fade-in max-w-4xl">
          <div className="bg-blue-900/20 border border-blue-800 p-4 rounded-lg mb-6">
              <h4 className="text-blue-300 font-bold mb-2">Ambiente de Execução</h4>
              <p className="text-blue-200 text-sm">
                  Como esta interface corre no navegador, o servidor Django abaixo deve ser implementado num fornecedor de nuvem (ex: AWS, Heroku, DigitalOcean). 
                  Copie o código abaixo para iniciar o seu projeto backend.
              </p>
          </div>

          <div className="bg-slate-950 rounded-xl overflow-hidden border border-slate-800">
              <div className="bg-slate-900 px-4 py-2 border-b border-slate-800 flex justify-between items-center">
                  <span className="text-slate-400 text-sm font-mono">models.py</span>
                  <span className="text-xs text-emerald-500">Python 3.10+</span>
              </div>
              <pre className="p-4 text-xs md:text-sm text-slate-300 font-mono overflow-x-auto">
{`from django.db import models
from django.contrib.auth.models import AbstractUser

class User(AbstractUser):
    """Utilizador personalizado integrado com Supabase Auth se necessário"""
    is_vendor = models.BooleanField(default=False)
    balance = models.DecimalField(max_digits=10, decimal_places=2, default=0.00)
    paypal_email = models.EmailField(blank=True, null=True)

class Product(models.Model):
    CATEGORY_CHOICES = [
        ('SOFTWARE', 'Software'),
        ('COURSE', 'Curso'),
        ('EBOOK', 'E-Book'),
        ('MENTORSHIP', 'Mentoria'),
    ]
    
    vendor = models.ForeignKey(User, on_delete=models.CASCADE, related_name='products')
    title = models.CharField(max_length=255)
    description = models.TextField()
    price = models.DecimalField(max_digits=10, decimal_places=2)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES)
    file_url = models.URLField(help_text="URL do ficheiro no Supabase Storage")
    affiliate_commission_rate = models.IntegerField(default=10, help_text="Porcentagem")
    created_at = models.DateTimeField(auto_now_add=True)

    def calculate_platform_fee(self):
        # 30% de comissão para a plataforma Prime X
        return self.price * 0.30

class Sale(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    buyer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='purchases')
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    platform_fee = models.DecimalField(max_digits=10, decimal_places=2)
    vendor_earnings = models.DecimalField(max_digits=10, decimal_places=2)
    transaction_id = models.CharField(max_length=100) # PayPal ID
    created_at = models.DateTimeField(auto_now_add=True)
`}
              </pre>
          </div>

          <div className="bg-slate-950 rounded-xl overflow-hidden border border-slate-800">
              <div className="bg-slate-900 px-4 py-2 border-b border-slate-800 flex justify-between items-center">
                  <span className="text-slate-400 text-sm font-mono">views.py (Pagamento & Comissão)</span>
              </div>
              <pre className="p-4 text-xs md:text-sm text-slate-300 font-mono overflow-x-auto">
{`from rest_framework.views import APIView
from rest_framework.response import Response
from .models import Product, Sale
from django.conf import settings
import paypalrestsdk

# Configuração PayPal
paypalrestsdk.configure({
  "mode": settings.PAYPAL_MODE, # 'sandbox' ou 'live'
  "client_id": settings.PAYPAL_CLIENT_ID,
  "client_secret": settings.PAYPAL_CLIENT_SECRET 
})

class CreatePaymentView(APIView):
    def post(self, request, product_id):
        product = Product.objects.get(id=product_id)
        
        # Cria pagamento no PayPal
        payment = paypalrestsdk.Payment({
            "intent": "sale",
            "payer": { "payment_method": "paypal" },
            "transactions": [{
                "amount": {
                    "total": str(product.price),
                    "currency": "BRL"
                },
                "description": f"Compra de {product.title}"
            }],
            "redirect_urls": {
                "return_url": "https://primex.com/payment/execute",
                "cancel_url": "https://primex.com/payment/cancel"
            }
        })

        if payment.create():
            return Response({"paymentID": payment.id, "approvalUrl": payment.links[1].href})
        else:
            return Response({"error": payment.error}, status=400)

class ExecutePaymentView(APIView):
    def post(self, request):
        payment_id = request.data.get('paymentID')
        payer_id = request.data.get('payerID')
        product_id = request.data.get('productID')
        
        payment = paypalrestsdk.Payment.find(payment_id)
        
        if payment.execute({"payer_id": payer_id}):
            product = Product.objects.get(id=product_id)
            
            # Lógica de Divisão de Receita (30% Plataforma)
            platform_fee = float(product.price) * 0.30
            vendor_earnings = float(product.price) - platform_fee
            
            # Guardar venda e atualizar saldo do vendedor
            Sale.objects.create(
                product=product,
                amount=product.price,
                platform_fee=platform_fee,
                vendor_earnings=vendor_earnings,
                transaction_id=payment.id
            )
            
            product.vendor.balance += vendor_earnings
            product.vendor.save()
            
            return Response({"status": "success", "access_url": product.file_url})
        else:
            return Response({"error": payment.error}, status=400)
`}
              </pre>
          </div>
      </div>
  );

  const renderProfile = () => (
    <div className="space-y-8 max-w-3xl animate-fade-in">
      {!isVendor && (
        <div className="bg-slate-800 p-8 rounded-3xl border border-slate-700 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-indigo-600/10 rounded-2xl flex items-center justify-center text-indigo-400">
              <Store className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white">Quer vender seus produtos?</h3>
              <p className="text-slate-400 text-sm">Transforme sua conta em uma conta de vendedor e comece a lucrar.</p>
            </div>
          </div>
          <button 
            onClick={handleBecomeVendor}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl font-bold transition-all whitespace-nowrap"
          >
            Tornar-se Vendedor
          </button>
        </div>
      )}

      {/* Profile Completion Banner */}
      {!user.isProfileComplete && user.role !== UserRole.SUPER_ADMIN && (
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-8 rounded-3xl border border-indigo-500/30 shadow-2xl shadow-indigo-900/20 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-transform">
            <Shield className="w-32 h-32" />
          </div>
          <div className="relative z-10">
            <h3 className="text-2xl font-bold text-white mb-2">Seu perfil está incompleto</h3>
            <p className="text-indigo-100 mb-6 max-w-md">Complete o seu registo para desbloquear todas as funcionalidades, como vendas, levantamentos e o selo de verificação.</p>
            <button 
              onClick={() => onNavigate?.('profile_completion')}
              className="bg-white text-indigo-600 px-8 py-3 rounded-xl font-bold hover:bg-slate-100 transition-all flex items-center gap-2 shadow-lg"
            >
              Completar Agora <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {(user.isProfileComplete || user.role === UserRole.SUPER_ADMIN) && (
        <div className="bg-emerald-500/10 p-6 rounded-2xl border border-emerald-500/20 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-emerald-500 rounded-full flex items-center justify-center text-white shadow-lg shadow-emerald-900/20 relative">
              <ShieldCheck className="w-6 h-6" />
              {user.verificationStatus?.phone && (
                <div className="absolute -top-1 -right-1 bg-indigo-600 rounded-full p-1 border-2 border-slate-900 shadow-lg">
                  <ShieldCheck className="w-3 h-3 text-white" />
                </div>
              )}
            </div>
            <div>
              <h3 className="font-bold text-white flex items-center gap-2">
                Perfil 100% Completo
                {user.verificationStatus?.phone && (
                  <span className="text-[10px] font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20">
                    WHATSAPP VERIFICADO
                  </span>
                )}
              </h3>
              <p className="text-xs text-emerald-400">Sua conta está verificada e pronta para o marketplace.</p>
            </div>
          </div>
          <button 
            onClick={() => onNavigate?.('profile_completion')}
            className="text-xs font-bold text-slate-400 hover:text-white transition-colors"
          >
            Editar Perfil
          </button>
        </div>
      )}

      <div className="bg-slate-800 p-8 rounded-xl border border-slate-700">
        <h3 className="text-xl font-bold mb-6 text-white">Dados de Localização</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">Endereço</label>
            <input 
              type="text" 
              value={profileData.location.address || ''}
              onChange={(e) => setProfileData({...profileData, location: {...profileData.location, address: e.target.value}})}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              placeholder="Rua, Número, Bairro"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">Cidade</label>
            <input 
              type="text" 
              value={profileData.location.city || ''}
              onChange={(e) => setProfileData({...profileData, location: {...profileData.location, city: e.target.value}})}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              placeholder="Sua cidade"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">País</label>
            <input 
              type="text" 
              value={profileData.location.country || ''}
              onChange={(e) => setProfileData({...profileData, location: {...profileData.location, country: e.target.value}})}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              placeholder="Seu país"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">Código Postal</label>
            <input 
              type="text" 
              value={profileData.location.postalCode || ''}
              onChange={(e) => setProfileData({...profileData, location: {...profileData.location, postalCode: e.target.value}})}
              className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              placeholder="0000-000"
            />
          </div>
        </div>
      </div>

      <div className="bg-slate-800 p-8 rounded-xl border border-slate-700">
        <h3 className="text-xl font-bold mb-6 text-white">Dados Bancários & Pagamentos</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">E-mail PayPal (Para Recebimentos)</label>
            <input 
              type="email" 
              value={profileData.bankingData.paypalEmail || ''}
              onChange={(e) => setProfileData({...profileData, bankingData: {...profileData.bankingData, paypalEmail: e.target.value}})}
              className={`w-full bg-slate-900 border rounded-lg px-4 py-2 text-white focus:ring-2 focus:outline-none ${
                profileData.bankingData.paypalEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileData.bankingData.paypalEmail)
                ? 'border-rose-500 focus:ring-rose-500'
                : 'border-slate-600 focus:ring-indigo-500'
              }`}
              placeholder="seu@paypal.com"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">Número M-Pesa</label>
              <input 
                type="text" 
                value={profileData.bankingData.mpesaNumber || ''}
                onChange={(e) => setProfileData({...profileData, bankingData: {...profileData.bankingData, mpesaNumber: e.target.value}})}
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                placeholder="84XXXXXXX"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1">Número E-Mola</label>
              <input 
                type="text" 
                value={profileData.bankingData.emolaNumber || ''}
                onChange={(e) => setProfileData({...profileData, bankingData: {...profileData.bankingData, emolaNumber: e.target.value}})}
                className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                placeholder="86XXXXXXX"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-slate-800 p-8 rounded-xl border border-slate-700">
        <h3 className="text-xl font-bold mb-6 text-white">Contato</h3>
        <div className="space-y-6">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-slate-400">E-mail</label>
              {isEmailVerified ? (
                <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1 uppercase tracking-wider">
                  <CheckCircle className="w-3 h-3" /> Verificado
                </span>
              ) : (
                <div className="flex items-center gap-3">
                  <button 
                    onClick={handleResendEmailVerification}
                    disabled={resendLoading}
                    className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 transition-colors uppercase tracking-wider disabled:opacity-50"
                  >
                    {resendLoading ? 'A enviar...' : 'Reenviar link'}
                  </button>
                  <span className="text-slate-600 text-[10px]">|</span>
                  <button 
                    onClick={handleCheckEmailVerification}
                    disabled={resendLoading}
                    className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 transition-colors uppercase tracking-wider disabled:opacity-50"
                  >
                    {resendLoading ? 'A validar...' : 'Já verifiquei'}
                  </button>
                </div>
              )}
            </div>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
              <input 
                type="email" 
                value={user.email || ''}
                readOnly
                className={`w-full bg-slate-900 border rounded-lg pl-10 pr-4 py-2 text-slate-400 focus:outline-none cursor-not-allowed ${
                  isEmailVerified ? 'border-slate-700' : 'border-amber-500/50'
                }`}
              />
            </div>
            {!isEmailVerified && (
              <p className="mt-2 text-[10px] text-amber-400/80 flex items-center gap-1">
                <ShieldAlert className="w-3 h-3" />
                Por favor, verifique o seu e-mail para ter acesso total à plataforma.
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">Telemóvel / WhatsApp</label>
            {user.verificationStatus?.phone ? (
              <div className="flex items-center justify-between p-4 bg-emerald-500/10 rounded-xl border border-emerald-500/20">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-white font-bold">{user.phone || profileData.phone || 'Número Verificado'}</p>
                    <p className="text-[10px] text-emerald-400 font-bold uppercase">WhatsApp Verificado</p>
                  </div>
                </div>
                <CheckCircle className="w-6 h-6 text-emerald-400" />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
                  <input 
                    type="text" 
                    value={profileData.phone || ''}
                    onChange={(e) => setProfileData({...profileData, phone: e.target.value})}
                    className="w-full bg-slate-900 border border-slate-600 rounded-lg pl-10 pr-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    placeholder="+258..."
                  />
                </div>
                
                <div className="bg-slate-900/50 p-6 rounded-2xl border border-slate-700/50">
                  <h4 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-indigo-400" />
                    Verificação Obrigatória
                  </h4>
                  <VerificacaoTelefone 
                    phone={profileData.phone || ''}
                    onPhoneChange={(phone) => setProfileData(prev => ({ ...prev, phone }))}
                    onVerified={() => {
                      // Note: In an ideal scenario, we would trigger a re-fetch of the user 
                      // or update the local user object via some global state.
                      // Here we update the local profileData which will be saved later.
                      setProfileData(prev => ({
                        ...prev,
                        verificationStatus: { ...prev.verificationStatus!, phone: true }
                      }));
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <button 
        onClick={handleSaveProfile}
        disabled={isSavingProfile}
        className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-indigo-900/20 disabled:opacity-50"
      >
        {isSavingProfile ? 'A guardar...' : 'Guardar e Completar Perfil'}
      </button>
    </div>
  );

  const renderSuperAdminDashboard = () => {
    const stats = {
      totalRevenue: allTransactions.filter(t => t.status === 'completed').reduce((acc, t) => acc + t.amount, 0),
      activeUsers: allUsers.filter(u => u.status === UserStatus.ACTIVE).length,
      totalVendors: allUsers.filter(u => u.role === UserRole.VENDOR).length,
      pendingProducts: allProducts.filter(p => p.status === 'pending').length,
      pendingPayments: pendingPayments.length,
      securityAlerts: allLogs.filter(l => l.category === 'system' && l.action.toLowerCase().includes('error')).length
    };

    const filteredNotifications = allNotifications.filter(n => {
      if (notificationFilter === 'unread') return !n.isRead;
      if (notificationFilter === 'warning') return n.type === 'warning';
      if (notificationFilter === 'error') return n.type === 'error';
      return true;
    });

    const chartData = [
      { name: 'Seg', sales: 4000, users: 2400 },
      { name: 'Ter', sales: 3000, users: 1398 },
      { name: 'Qua', sales: 2000, users: 9800 },
      { name: 'Qui', sales: 2780, users: 3908 },
      { name: 'Sex', sales: 1890, users: 4800 },
      { name: 'Sáb', sales: 2390, users: 3800 },
      { name: 'Dom', sales: 3490, users: 4300 },
    ];

    return (
      <div className="space-y-8 animate-fade-in">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Painel de Controle</h2>
          <div className="flex items-center gap-3">
            <div className="flex bg-slate-800/50 rounded-lg p-1 border border-slate-700/50">
              <button 
                onClick={() => logActivity('Erro de Sistema Simulado', 'Falha crítica detectada no processamento de pagamentos (Simulação)', 'system')}
                className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded-md transition-colors"
                title="Simular Erro de Sistema"
              >
                <AlertTriangle className="w-4 h-4" />
              </button>
              <button 
                onClick={() => createNotification({
                  userId: 'admin',
                  title: 'Alerta de Segurança',
                  message: 'Tentativa de login suspeita bloqueada (Simulação)',
                  type: 'warning',
                  link: '/dashboard?tab=super_admin&sub=security'
                })}
                className="p-1.5 text-amber-400 hover:bg-amber-500/10 rounded-md transition-colors"
                title="Simular Alerta de Segurança"
              >
                <Shield className="w-4 h-4" />
              </button>
              <button 
                onClick={() => createNotification({
                  userId: 'admin',
                  title: 'Novo Utilizador Registado',
                  message: 'Um novo vendedor acaba de se cadastrar na plataforma.',
                  type: 'success',
                  link: '/dashboard?tab=super_admin&sub=users'
                })}
                className="p-1.5 text-emerald-400 hover:bg-emerald-500/10 rounded-md transition-colors"
                title="Simular Sucesso"
              >
                <CheckCircle className="w-4 h-4" />
              </button>
            </div>
            <button 
              onClick={() => setIsSuperAdminPanelsCollapsed(!isSuperAdminPanelsCollapsed)}
              className="flex items-center gap-2 text-xs font-bold text-indigo-400 hover:text-indigo-300 transition-colors bg-slate-800/50 px-3 py-1.5 rounded-lg border border-slate-700/50"
            >
              {isSuperAdminPanelsCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
              {isSuperAdminPanelsCollapsed ? 'Expandir Painel' : 'Recolher Painel'}
            </button>
          </div>
        </div>

        {!isSuperAdminPanelsCollapsed && (
          <>
            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { label: 'Receita Total', value: formatPrice(stats.totalRevenue, selectedCurrency), icon: DollarSign, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
                { label: 'Utilizadores Ativos', value: stats.activeUsers, icon: Users, color: 'text-blue-400', bg: 'bg-blue-500/10' },
                { label: 'Produtos Verificados', value: stats.pendingProducts, icon: ShoppingBag, color: 'text-amber-400', bg: 'bg-amber-500/10' },
                { label: 'Alertas de Segurança', value: stats.securityAlerts, icon: AlertTriangle, color: 'text-rose-400', bg: 'bg-rose-500/10' },
              ].map((stat, i) => (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  key={i} 
                  className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className={`p-3 rounded-xl ${stat.bg}`}>
                      <stat.icon className={`w-6 h-6 ${stat.color}`} />
                    </div>
                    <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                      <ArrowUpRight className="w-3 h-3" /> +12%
                    </span>
                  </div>
                  <h3 className="text-slate-400 text-sm font-medium">{stat.label}</h3>
                  <p className="text-2xl font-bold text-white mt-1">{stat.value}</p>
                </motion.div>
              ))}
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-indigo-400" />
                    Desempenho de Vendas
                  </h3>
                  <select className="bg-slate-900 border border-slate-700 text-xs text-slate-400 rounded-lg px-2 py-1 outline-none">
                    <option>Últimos 7 dias</option>
                    <option>Últimos 30 dias</option>
                  </select>
                </div>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '12px' }}
                        itemStyle={{ color: '#fff' }}
                      />
                      <Area type="monotone" dataKey="sales" stroke="#6366f1" fillOpacity={1} fill="url(#colorSales)" strokeWidth={3} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Users className="w-5 h-5 text-blue-400" />
                    Crescimento de Utilizadores
                  </h3>
                </div>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                      <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '12px' }}
                        itemStyle={{ color: '#fff' }}
                      />
                      <Bar dataKey="users" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Notifications and Activity Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-8">
              <div className="lg:col-span-2 bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <Bell className="w-5 h-5 text-indigo-400" />
                    Feed de Notificações em Tempo Real
                  </h3>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex bg-slate-900 rounded-lg p-1 border border-slate-700">
                      {(['all', 'unread', 'warning', 'error'] as const).map((f) => (
                        <button
                          key={f}
                          onClick={() => setNotificationFilter(f)}
                          className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all ${
                            notificationFilter === f ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:text-slate-300'
                          }`}
                        >
                          {f === 'all' ? 'Todas' : f === 'unread' ? 'Não lidas' : f === 'warning' ? 'Alertas' : 'Erros'}
                        </button>
                      ))}
                    </div>
                    <button 
                      onClick={async () => {
                        if (confirm('Marcar todas as notificações como lidas?')) {
                          for (const n of allNotifications.filter(notif => !notif.isRead)) {
                            await markAsRead(n.id);
                          }
                        }
                      }}
                      className="text-[10px] text-slate-400 hover:text-white transition-colors"
                    >
                      Marcar todas
                    </button>
                    <button 
                      onClick={async () => {
                        if (confirm('Limpar histórico de notificações lidas?')) {
                          for (const n of allNotifications.filter(notif => notif.isRead)) {
                            await deleteNotification(n.id);
                          }
                        }
                      }}
                      className="text-[10px] text-rose-400 hover:text-rose-300 transition-colors"
                    >
                      Limpar lidas
                    </button>
                  </div>
                </div>
                <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                  {filteredNotifications.length === 0 ? (
                    <div className="text-center py-12">
                      <Bell className="w-12 h-12 text-slate-700 mx-auto mb-4 opacity-20" />
                      <p className="text-slate-500">Nenhuma notificação encontrada.</p>
                    </div>
                  ) : (
                    filteredNotifications.map((notification) => (
                      <motion.div 
                        key={notification.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className={`p-4 rounded-xl border transition-all ${
                          notification.isRead 
                            ? 'bg-slate-900/30 border-slate-800 opacity-60' 
                            : 'bg-slate-900 border-slate-700 hover:border-indigo-500/50'
                        }`}
                      >
                        <div className="flex gap-4">
                          <div className={`p-2 rounded-lg h-fit ${
                            notification.type === 'error' ? 'bg-rose-500/10 text-rose-400' :
                            notification.type === 'warning' ? 'bg-amber-500/10 text-amber-400' :
                            notification.type === 'success' ? 'bg-emerald-500/10 text-emerald-400' :
                            'bg-blue-500/10 text-blue-400'
                          }`}>
                            {notification.type === 'error' ? <AlertTriangle className="w-5 h-5" /> :
                             notification.type === 'warning' ? <Shield className="w-5 h-5" /> :
                             notification.type === 'success' ? <CheckCircle className="w-5 h-5" /> :
                             <Bell className="w-5 h-5" />}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center justify-between mb-1">
                              <h4 className={`font-bold text-sm ${notification.isRead ? 'text-slate-400' : 'text-white'}`}>
                                {notification.title}
                              </h4>
                              <span className="text-[10px] text-slate-500">
                                {new Date(notification.createdAt).toLocaleTimeString()}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mb-3 leading-relaxed">
                              {notification.message}
                            </p>
                            <div className="flex items-center justify-between">
                              {notification.link && (
                                <button 
                                  onClick={() => {
                                    markAsRead(notification.id);
                                    if (notification.link) {
                                      if (notification.link.includes('sub=payments')) setSuperAdminSubTab('payments');
                                      else if (notification.link.includes('sub=security')) setSuperAdminSubTab('security');
                                      else if (notification.link.includes('sub=users')) setSuperAdminSubTab('users');
                                      else if (notification.link.includes('sub=products')) setSuperAdminSubTab('products');
                                      else if (notification.link.includes('sub=tasks')) setSuperAdminSubTab('tasks');
                                      else if (notification.link.includes('sub=finance')) setSuperAdminSubTab('finance');
                                    }
                                  }}
                                  className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                                >
                                  Ver detalhes <ArrowUpRight className="w-3 h-3" />
                                </button>
                              )}
                              {!notification.isRead && (
                                <button 
                                  onClick={() => markAsRead(notification.id)}
                                  className="text-[10px] font-bold text-slate-500 hover:text-white transition-colors ml-auto"
                                >
                                  Marcar como lida
                                </button>
                              )}
                              <button 
                                onClick={() => setConfirmModal({
                                  isOpen: true,
                                  onConfirm: () => deleteNotification(notification.id),
                                  title: 'Excluir Notificação',
                                  message: 'Tem certeza que deseja excluir esta notificação? Esta ação não pode ser desfeita.',
                                  confirmText: 'Excluir',
                                  type: 'danger',
                                  icon: 'delete'
                                })}
                                className="text-[10px] font-bold text-slate-700 hover:text-rose-400 transition-colors ml-2"
                                title="Excluir notificação"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl">
                <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-emerald-400" />
                  Logs de Atividade
                </h3>
                <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
                  {allLogs.slice(0, 10).map((log, i) => (
                    <div key={i} className="flex gap-3 pb-4 border-b border-slate-700/50 last:border-0">
                      <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                        log.category === 'finance' ? 'bg-emerald-500' :
                        log.category === 'auth' ? 'bg-blue-500' :
                        log.category === 'moderation' ? 'bg-amber-500' :
                        'bg-slate-500'
                      }`} />
                      <div>
                        <p className="text-xs font-bold text-white">{log.action}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{log.details}</p>
                        <p className="text-[9px] text-slate-500 mt-1">{new Date(log.timestamp).toLocaleString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    );
  };

  const renderSuperAdminUsers = () => {
    const filteredUsers = allUsers.filter(u => {
      const matchesSearch = u.name.toLowerCase().includes(searchQuery.toLowerCase()) || u.email.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesRole = filterRole === 'all' || u.role === filterRole;
      const matchesStatus = filterStatus === 'all' || u.status === filterStatus;
      return matchesSearch && matchesRole && matchesStatus;
    });

    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-slate-800 p-4 rounded-2xl border border-slate-700">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input 
              type="text" 
              placeholder="Pesquisar utilizadores..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-10 pr-4 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
            />
          </div>
          <div className="flex gap-2 w-full md:w-auto">
            <select 
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-sm text-slate-400 rounded-xl px-4 py-2 outline-none"
            >
              <option value="all">Todos os Cargos</option>
              <option value={UserRole.CUSTOMER}>Clientes</option>
              <option value={UserRole.VENDOR}>Vendedores</option>
              <option value={UserRole.ADMIN}>Admins</option>
            </select>
            <select 
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-sm text-slate-400 rounded-xl px-4 py-2 outline-none"
            >
              <option value="all">Todos os Status</option>
              <option value={UserStatus.ACTIVE}>Ativos</option>
              <option value={UserStatus.SUSPENDED}>Suspensos</option>
              <option value={UserStatus.BANNED}>Banidos</option>
            </select>
          </div>
        </div>

        <div className="bg-slate-800 rounded-2xl border border-slate-700 shadow-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-900/50 border-b border-slate-700">
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Utilizador</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Cargo</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-700/30 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <img src={u.avatar} loading="lazy" className="w-10 h-10 rounded-full border border-slate-700" alt="" />
                        <div>
                          <p className="text-sm font-bold text-white">{u.name}</p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                        u.role === UserRole.SUPER_ADMIN ? 'bg-purple-500/20 text-purple-400' :
                        u.role === UserRole.ADMIN ? 'bg-indigo-500/20 text-indigo-400' :
                        u.role === UserRole.VENDOR ? 'bg-emerald-500/20 text-emerald-400' :
                        'bg-slate-500/20 text-slate-400'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`flex items-center gap-1.5 text-xs ${
                        u.status === UserStatus.ACTIVE ? 'text-emerald-400' :
                        u.status === UserStatus.SUSPENDED ? 'text-amber-400' :
                        'text-rose-400'
                      }`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${
                          u.status === UserStatus.ACTIVE ? 'bg-emerald-400' :
                          u.status === UserStatus.SUSPENDED ? 'bg-amber-400' :
                          'bg-rose-400'
                        }`} />
                        {u.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {u.role !== UserRole.SUPER_ADMIN && (
                          <>
                            <button 
                              onClick={() => handlePromoteToAdmin(u)}
                              className="p-2 hover:bg-indigo-500/10 text-indigo-400 rounded-lg transition-colors"
                              title="Promover a Admin"
                            >
                              <UserPlus className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => {
                                const nextStatus = u.status === UserStatus.ACTIVE ? UserStatus.SUSPENDED : UserStatus.ACTIVE;
                                setConfirmModal({
                                  isOpen: true,
                                  onConfirm: async () => {
                                    const { doc, updateDoc } = await import('firebase/firestore');
                                    const { db } = await import('../firebase');
                                    await updateDoc(doc(db, 'users', u.id), { status: nextStatus });
                                    setAllUsers(prev => prev.map(user => user.id === u.id ? { ...user, status: nextStatus } : user));
                                    logActivity(`Status Alterado`, `Utilizador ${u.name} alterado para ${nextStatus}`, 'moderation');
                                  },
                                  title: nextStatus === UserStatus.SUSPENDED ? 'Suspender Utilizador' : 'Ativar Utilizador',
                                  message: nextStatus === UserStatus.SUSPENDED 
                                    ? `Tem a certeza que deseja suspender o utilizador ${u.name}? Ele não poderá aceder à plataforma até ser reativado.`
                                    : `Deseja reativar o acesso do utilizador ${u.name}?`,
                                  confirmText: nextStatus === UserStatus.SUSPENDED ? 'Suspender' : 'Ativar',
                                  type: nextStatus === UserStatus.SUSPENDED ? 'danger' : 'info',
                                  icon: 'suspend'
                                });
                              }}
                              className={`p-2 rounded-lg transition-colors ${
                                u.status === UserStatus.ACTIVE ? 'hover:bg-amber-500/10 text-amber-400' : 'hover:bg-emerald-500/10 text-emerald-400'
                              }`}
                              title={u.status === UserStatus.ACTIVE ? 'Suspender' : 'Ativar'}
                            >
                              {u.status === UserStatus.ACTIVE ? <Lock className="w-4 h-4" /> : <Check className="w-4 h-4" />}
                            </button>
                          </>
                        )}
                        <button className="p-2 hover:bg-slate-700 text-slate-400 rounded-lg transition-colors">
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderSuperAdminPayments = () => {
    return (
      <div className="space-y-6 animate-fade-in">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-slate-800 rounded-2xl border border-slate-700 shadow-xl overflow-hidden">
          <div className="p-6 border-b border-slate-700 flex items-center justify-between">
            <h3 className="text-lg font-bold text-white">Verificação de Pagamentos</h3>
            <span className="bg-amber-500/10 text-amber-400 text-xs px-2 py-1 rounded-lg font-bold">
              {pendingPayments.length} Verificados
            </span>
          </div>
          <div className="divide-y divide-slate-700">
            {pendingPayments.length === 0 ? (
              <div className="p-12 text-center">
                <CheckCircle className="w-12 h-12 text-slate-700 mx-auto mb-4" />
                <p className="text-slate-500">Nenhum pagamento verificado no momento.</p>
              </div>
            ) : (
              pendingPayments.map((p, i) => (
                <div key={i} className="p-6 hover:bg-slate-700/30 transition-colors">
                  <div className="flex flex-col md:flex-row gap-6 items-start md:items-center justify-between">
                    <div className="flex items-start gap-4">
                      <div className={`p-3 rounded-xl ${
                        p.method === PaymentMethod.MPESA ? 'bg-red-500/10 text-red-400' : 'bg-orange-500/10 text-orange-400'
                      }`}>
                        <Smartphone className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-white">{p.method}</p>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                            p.score > 80 ? 'bg-emerald-500/20 text-emerald-400' :
                            p.score > 50 ? 'bg-amber-500/20 text-amber-400' :
                            'bg-rose-500/20 text-rose-400'
                          }`}>
                            Score: {p.score}%
                          </span>
                        </div>
                        <p className="text-xl font-bold text-white mt-1">{formatPrice(p.amountExpected, selectedCurrency)}</p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-slate-500">
                          <span className="flex items-center gap-1"><Smartphone className="w-3 h-3" /> {p.senderPhone}</span>
                          <span className="flex items-center gap-1"><List className="w-3 h-3" /> Ref: {p.reference}</span>
                          <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {new Date(p.createdAt).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 w-full md:w-auto">
                      <button 
                        onClick={() => handleApprove((p as any).id, p.orderId)}
                        className="flex-1 md:flex-none bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2"
                      >
                        <Check className="w-4 h-4" /> Aprovar
                      </button>
                      <button 
                        onClick={() => handleReject((p as any).id, p.orderId)}
                        className="flex-1 md:flex-none bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2"
                      >
                        <X className="w-4 h-4" /> Rejeitar
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
      </div>
    );
  };

  const renderSuperAdminProducts = () => {
    return (
      <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-slate-800 p-4 rounded-2xl border border-slate-700">
        <div className="relative w-full md:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input 
            type="text" 
            placeholder="Pesquisar produtos..."
            className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-10 pr-4 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
          />
        </div>
        <div className="flex gap-2 w-full md:w-auto">
          <button className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white text-sm font-bold rounded-xl transition-all">
            <Filter className="w-4 h-4" /> Filtros
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {allProducts.map((p) => (
          <div key={p.id} className="bg-slate-800 rounded-2xl border border-slate-700 shadow-xl overflow-hidden group">
            <div className="relative h-48">
              <img src={p.image} loading="lazy" className="w-full h-full object-cover" alt={p.title} />
              <div className="absolute top-3 right-3 flex gap-2">
                <span className={`text-[10px] px-2 py-1 rounded-lg font-bold uppercase backdrop-blur-md ${
                  p.status === 'approved' ? 'bg-emerald-500/20 text-white' :
                  p.status === 'pending' ? 'bg-amber-500/20 text-white' :
                  'bg-rose-500/20 text-white'
                }`}>
                  {p.status}
                </span>
              </div>
            </div>
            <div className="p-6">
              <div className="flex items-start justify-between mb-2">
                <h4 className="text-white font-bold line-clamp-1">{p.title}</h4>
                <p className="text-indigo-400 font-bold">{formatPrice(convertPrice(applyRegionalPricing(p.price, userCountry), selectedCurrency), selectedCurrency)}</p>
              </div>
              <p className="text-xs text-slate-500 line-clamp-2 mb-4">{p.description}</p>
              <div className="flex items-center justify-between pt-4 border-t border-slate-700">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-slate-700" />
                  <span className="text-[10px] text-slate-400">Vendedor ID: {p.vendorId.slice(0, 6)}...</span>
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setSelectedProductForDetails(p)}
                    className="p-2 bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 rounded-lg transition-colors"
                    title="Ver Detalhes"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  {p.modules && p.modules.length > 0 && (
                    <button 
                      onClick={() => {
                        // Open first file or show details to download
                        setSelectedProductForDetails(p);
                      }}
                      className="p-2 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 rounded-lg transition-colors"
                      title="Download para Análise"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  )}
                  {p.status === 'pending' && (
                    <button 
                      onClick={async () => {
                        const { doc, updateDoc } = await import('firebase/firestore');
                        const { db } = await import('../firebase');
                        await updateDoc(doc(db, 'products', p.id), { status: 'approved' });
                        setAllProducts(prev => prev.map(prod => prod.id === p.id ? { ...prod, status: 'approved' } : prod));
                        logActivity('Produto Aprovado', `Produto: ${p.title}`, 'moderation');
                      }}
                      className="p-2 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 rounded-lg transition-colors"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                  <button 
                    onClick={async () => {
                      const { doc, updateDoc } = await import('firebase/firestore');
                      const { db } = await import('../firebase');
                      const newFeaturedStatus = !p.isFeatured;
                      await updateDoc(doc(db, 'products', p.id), { isFeatured: newFeaturedStatus });
                      setAllProducts(prev => prev.map(prod => prod.id === p.id ? { ...prod, isFeatured: newFeaturedStatus } : prod));
                      logActivity(newFeaturedStatus ? 'Produto em Destaque' : 'Produto Removido do Destaque', `Produto: ${p.title}`, 'moderation');
                    }}
                    className={`p-2 rounded-lg transition-colors ${
                      p.isFeatured 
                      ? 'bg-yellow-500/20 text-yellow-400 hover:bg-yellow-500/30' 
                      : 'bg-slate-500/10 text-slate-400 hover:bg-slate-500/20'
                    }`}
                    title={p.isFeatured ? "Remover dos Destaques" : "Colocar em Destaque"}
                  >
                    <Star className={`w-4 h-4 ${p.isFeatured ? 'fill-current' : ''}`} />
                  </button>
                  <button 
                    onClick={() => setConfirmModal({
                      isOpen: true,
                      onConfirm: async () => {
                        const { doc, deleteDoc } = await import('firebase/firestore');
                        const { db } = await import('../firebase');
                        await deleteDoc(doc(db, 'products', p.id));
                        setAllProducts(prev => prev.filter(prod => prod.id !== p.id));
                        logActivity('Produto Removido', `Produto: ${p.title}`, 'moderation');
                      },
                      title: 'Excluir Produto',
                      message: `Tem certeza que deseja excluir o produto "${p.title}"? Esta ação é irreversível.`,
                      confirmText: 'Excluir',
                      type: 'danger',
                      icon: 'delete'
                    })}
                    className="p-2 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      </div>
    );
  };

  const renderSuperAdminTasks = () => {
    return (
      <div className="space-y-6 animate-fade-in">
        {selectedUserForVerification && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-slate-800 w-full max-w-2xl rounded-2xl border border-slate-700 shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-700 flex items-center justify-between">
                <h3 className="text-xl font-bold text-white">Verificação de Perfil</h3>
                <button onClick={() => setSelectedUserForVerification(null)} className="text-slate-400 hover:text-white transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="p-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
                <div className="flex items-center gap-6 mb-8">
                  <img src={selectedUserForVerification.avatar} loading="lazy" className="w-20 h-20 rounded-full border-2 border-indigo-500/30" alt="avatar" />
                  <div>
                    <h4 className="text-2xl font-bold text-white">{selectedUserForVerification.name}</h4>
                    <p className="text-slate-400">{selectedUserForVerification.email}</p>
                    <div className="flex gap-2 mt-2">
                      <span className="bg-indigo-500/10 text-indigo-400 text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border border-indigo-500/20">
                        {selectedUserForVerification.role}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border ${
                        selectedUserForVerification.kycStatus === 'approved' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                        selectedUserForVerification.kycStatus === 'pending' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                        selectedUserForVerification.kycStatus === 'rejected' ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' :
                        'bg-slate-500/10 text-slate-400 border-slate-500/20'
                      }`}>
                        KYC: {selectedUserForVerification.kycStatus === 'approved' ? 'Aprovado' : 
                              selectedUserForVerification.kycStatus === 'pending' ? 'Verificado' : 
                              selectedUserForVerification.kycStatus === 'rejected' ? 'Rejeitado' : 'Não Iniciado'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <h5 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Informações de Contato</h5>
                    <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-700/50 space-y-3">
                      <div className="flex items-center gap-3 text-sm">
                        <Smartphone className="w-4 h-4 text-slate-500" />
                        <span className="text-slate-300">{selectedUserForVerification.phone || 'Não informado'}</span>
                      </div>
                      <div className="flex items-center gap-3 text-sm">
                        <Mail className="w-4 h-4 text-slate-500" />
                        <span className="text-slate-300">{selectedUserForVerification.email}</span>
                      </div>
                      {selectedUserForVerification.location && (
                        <div className="flex items-center gap-3 text-sm">
                          <MapPin className="w-4 h-4 text-slate-500" />
                          <span className="text-slate-300">
                            {selectedUserForVerification.location.city}, {selectedUserForVerification.location.country}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h5 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Dados Bancários</h5>
                    <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-700/50 space-y-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">PayPal:</span>
                        <span className="text-slate-300">{selectedUserForVerification.bankingData?.paypalEmail || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">M-Pesa:</span>
                        <span className="text-slate-300">{selectedUserForVerification.bankingData?.mpesaNumber || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-500">e-Mola:</span>
                        <span className="text-slate-300">{selectedUserForVerification.bankingData?.emolaNumber || 'N/A'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {selectedUserForVerification.kycDocuments && (
                  <div className="mt-8 space-y-4">
                    <h5 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Documentos Enviados</h5>
                    <div className="grid grid-cols-2 gap-4">
                      {selectedUserForVerification.kycDocuments.idFront && (
                        <div className="bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
                          <img src={selectedUserForVerification.kycDocuments.idFront} loading="lazy" className="w-full h-32 object-cover" alt="ID Front" />
                          <p className="p-2 text-[10px] text-center text-slate-500 font-bold">Frente do Documento</p>
                        </div>
                      )}
                      {selectedUserForVerification.kycDocuments.idBack && (
                        <div className="bg-slate-900 rounded-xl border border-slate-700 overflow-hidden">
                          <img src={selectedUserForVerification.kycDocuments.idBack} loading="lazy" className="w-full h-32 object-cover" alt="ID Back" />
                          <p className="p-2 text-[10px] text-center text-slate-500 font-bold">Verso do Documento</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <div className="p-6 bg-slate-900/50 border-t border-slate-700 flex gap-4">
                <button 
                  disabled={isVerifyingUser}
                  onClick={async () => {
                    setIsVerifyingUser(true);
                    try {
                      const { updateUserKYCStatus } = await import('../services/adminService');
                      await updateUserKYCStatus(selectedUserForVerification.id, KYCStatus.APPROVED);
                      
                      // Update associated task if exists
                      const taskToUpdate = allTasks.find(t => t.targetUserId === selectedUserForVerification.id && t.status !== 'completed' && t.status !== 'rejected');
                      if (taskToUpdate) {
                        const { doc, updateDoc } = await import('firebase/firestore');
                        const { db } = await import('../firebase');
                        await updateDoc(doc(db, 'tasks', taskToUpdate.id), { status: 'completed' });
                        setAllTasks(prev => prev.map(t => t.id === taskToUpdate.id ? { ...t, status: 'completed' } : t));
                      }

                      setShowToast({ message: "Utilizador aprovado com sucesso!", type: 'success' });
                      setTimeout(() => setShowToast(null), 3000);
                      setSelectedUserForVerification(null);
                    } catch (err) {
                      setShowToast({ message: "Erro ao aprovar utilizador.", type: 'error' });
                      setTimeout(() => setShowToast(null), 3000);
                    } finally {
                      setIsVerifyingUser(false);
                    }
                  }}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2"
                >
                  <Check className="w-5 h-5" /> Aprovar Cadastro
                </button>
                <button 
                  disabled={isVerifyingUser}
                  onClick={async () => {
                    setIsVerifyingUser(true);
                    try {
                      const { updateUserKYCStatus } = await import('../services/adminService');
                      await updateUserKYCStatus(selectedUserForVerification.id, KYCStatus.REJECTED);

                      // Update associated task if exists
                      const taskToUpdate = allTasks.find(t => t.targetUserId === selectedUserForVerification.id && t.status !== 'completed' && t.status !== 'rejected');
                      if (taskToUpdate) {
                        const { doc, updateDoc } = await import('firebase/firestore');
                        const { db } = await import('../firebase');
                        await updateDoc(doc(db, 'tasks', taskToUpdate.id), { status: 'rejected' });
                        setAllTasks(prev => prev.map(t => t.id === taskToUpdate.id ? { ...t, status: 'rejected' } : t));
                      }

                      setShowToast({ message: "Utilizador rejeitado.", type: 'success' });
                      setTimeout(() => setShowToast(null), 3000);
                      setSelectedUserForVerification(null);
                    } catch (err) {
                      setShowToast({ message: "Erro ao rejeitar utilizador.", type: 'error' });
                      setTimeout(() => setShowToast(null), 3000);
                    } finally {
                      setIsVerifyingUser(false);
                    }
                  }}
                  className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2"
                >
                  <X className="w-5 h-5" /> Rejeitar
                </button>
              </div>
            </motion.div>
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl">
            <h3 className="text-lg font-bold text-white mb-6">Atribuir Nova Tarefa</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Título da Tarefa</label>
                <input 
                  type="text" 
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  placeholder="Ex: Verificar pagamentos de hoje"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Atribuir a</label>
                <select 
                  value={taskAssignedTo}
                  onChange={(e) => setTaskAssignedTo(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                >
                  <option value="">Selecionar Admin</option>
                  {allUsers.filter(u => u.role === UserRole.ADMIN).map(u => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Prioridade</label>
                <select 
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as any)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                >
                  <option value="low">Baixa</option>
                  <option value="medium">Média</option>
                  <option value="high">Alta</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Vincular Produto (Opcional)</label>
                <select 
                  value={selectedProductIdForTask}
                  onChange={(e) => setSelectedProductIdForTask(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                >
                  <option value="">Nenhum Produto</option>
                  {allProducts.filter(p => p.status === 'pending').map(p => (
                    <option key={p.id} value={p.id}>{p.title} (Verificado)</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Descrição</label>
                <textarea 
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all h-24 resize-none"
                  placeholder="Detalhes da tarefa..."
                />
              </div>
            </div>
            <button 
              onClick={handleAssignTask}
              className="mt-6 w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2"
            >
              <Plus className="w-5 h-5" /> Atribuir Tarefa
            </button>
          </div>

          <div className="bg-slate-800 rounded-2xl border border-slate-700 shadow-xl overflow-hidden">
            <div className="p-6 border-b border-slate-700">
              <h3 className="text-lg font-bold text-white">Tarefas Ativas</h3>
            </div>
            <div className="divide-y divide-slate-700">
              {allTasks.map((t) => (
                <div key={t.id} className="p-6 hover:bg-slate-700/30 transition-colors flex items-start justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <h4 className="text-white font-bold">{t.title}</h4>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                        t.priority === 'high' ? 'bg-red-500/20 text-red-400' :
                        t.priority === 'medium' ? 'bg-amber-500/20 text-amber-400' :
                        'bg-blue-500/20 text-blue-400'
                      }`}>
                        {t.priority}
                      </span>
                    </div>
                    <p className="text-sm text-slate-400">{t.description}</p>
                    <div className="flex items-center gap-4 text-xs text-slate-500">
                      <span className="flex items-center gap-1"><Users className="w-3 h-3" /> Para: {t.assignedToName}</span>
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> Criado: {new Date(t.createdAt).toLocaleDateString()}</span>
                      {t.targetUserId && (
                        <button 
                          disabled={t.status === 'completed' || t.status === 'rejected'}
                          onClick={async () => {
                            const { getUserById } = await import('../services/adminService');
                            const targetUser = await getUserById(t.targetUserId!);
                            if (targetUser) setSelectedUserForVerification(targetUser);
                          }}
                          className={`flex items-center gap-1 px-2 py-0.5 rounded-lg transition-colors ml-2 ${
                            t.status === 'completed' || t.status === 'rejected'
                            ? 'bg-slate-500/10 text-slate-500 cursor-not-allowed'
                            : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                          }`}
                        >
                          <ShieldCheck className="w-3 h-3" /> 
                          {t.status === 'completed' ? 'Aprovado' : t.status === 'rejected' ? 'Rejeitado' : 'Verificar'}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <select 
                      value={t.status}
                      onChange={async (e) => {
                        const nextStatus = e.target.value as any;
                        const { doc, updateDoc } = await import('firebase/firestore');
                        const { db } = await import('../firebase');
                        await updateDoc(doc(db, 'tasks', t.id), { status: nextStatus });
                        setAllTasks(prev => prev.map(task => task.id === t.id ? { ...task, status: nextStatus } : task));
                      }}
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase outline-none cursor-pointer border-none transition-all ${
                        t.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400 focus:ring-1 focus:ring-emerald-500' :
                        t.status === 'rejected' ? 'bg-rose-500/20 text-rose-400 focus:ring-1 focus:ring-rose-500' :
                        t.status === 'in_progress' ? 'bg-blue-500/20 text-blue-400 focus:ring-1 focus:ring-blue-500' :
                        'bg-amber-500/20 text-amber-400 focus:ring-1 focus:ring-amber-500'
                      }`}
                    >
                      <option value="pending" className="bg-slate-800 text-amber-400">Pendente</option>
                      <option value="in_progress" className="bg-slate-800 text-blue-400">Em Progresso</option>
                      <option value="completed" className="bg-slate-800 text-emerald-400">Concluído</option>
                      <option value="rejected" className="bg-slate-800 text-rose-400">Rejeitado</option>
                    </select>
                    <button 
                      onClick={() => setConfirmModal({
                        isOpen: true,
                        onConfirm: async () => {
                          const { doc, deleteDoc } = await import('firebase/firestore');
                          const { db } = await import('../firebase');
                          await deleteDoc(doc(db, 'tasks', t.id));
                          setAllTasks(prev => prev.filter(task => task.id !== t.id));
                        },
                        title: 'Eliminar Tarefa',
                        message: `Deseja eliminar a tarefa "${t.title}"?`,
                        confirmText: 'Eliminar',
                        type: 'danger',
                        icon: 'delete'
                      })}
                      className="p-2 hover:bg-rose-500/10 text-rose-400 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        </div>
      </div>
    );
  };

  const renderSuperAdminFinance = () => {
    const totalRevenue = allTransactions.filter(t => t.status === 'completed').reduce((acc, t) => acc + t.amount, 0);
    
    return (
      <div className="space-y-8 animate-fade-in">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl">
            <h3 className="text-slate-400 text-sm font-medium mb-1">Volume de Transações</h3>
            <p className="text-2xl font-bold text-white">{allTransactions.length}</p>
            <div className="mt-4 flex items-center gap-2 text-xs text-emerald-400">
              <TrendingUp className="w-3 h-3" /> +15% vs mês anterior
            </div>
          </div>
          <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl">
            <h3 className="text-slate-400 text-sm font-medium mb-1">Comissão Acumulada</h3>
            <p className="text-2xl font-bold text-white">{formatPrice(totalRevenue * 0.1, selectedCurrency)}</p>
            <div className="mt-4 flex items-center gap-2 text-xs text-indigo-400">
              <CheckCircle className="w-3 h-3" /> Taxa atual: {marketplaceSettings.defaultCommissionRate}%
            </div>
          </div>
          <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl">
            <h3 className="text-slate-400 text-sm font-medium mb-1">Saques Verificados</h3>
            <p className="text-2xl font-bold text-white">{allWithdrawals.filter(w => w.status === 'pending').length}</p>
            <div className="mt-4 flex items-center gap-2 text-xs text-amber-400">
              <Clock className="w-3 h-3" /> Média de processamento: 2h
            </div>
          </div>
        </div>

        <div className="bg-slate-800 rounded-2xl border border-slate-700 shadow-xl overflow-hidden">
          <div className="p-6 border-b border-slate-700 flex items-center justify-between">
            <h3 className="text-lg font-bold text-white">Histórico Financeiro</h3>
            <button className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold rounded-xl transition-all">
              <Download className="w-4 h-4" /> Exportar CSV
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-900/50 border-b border-slate-700">
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">ID</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Tipo</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Valor</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700">
                {allTransactions.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-700/30 transition-colors">
                    <td className="px-6 py-4 text-xs text-slate-400 font-mono">{t.id.slice(0, 8)}</td>
                    <td className="px-6 py-4">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                        t.type === 'sale' ? 'bg-emerald-500/20 text-emerald-400' :
                        t.type === 'withdrawal' ? 'bg-rose-500/20 text-rose-400' :
                        'bg-indigo-500/20 text-indigo-400'
                      }`}>
                        {t.type}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <p className={`text-sm font-bold ${t.type === 'withdrawal' ? 'text-rose-400' : 'text-white'}`}>
                        {t.type === 'withdrawal' ? '-' : '+'}{formatPrice(t.amount, selectedCurrency)}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                        t.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400' :
                        t.status === 'pending' ? 'bg-amber-500/20 text-amber-400' :
                        'bg-rose-500/20 text-rose-400'
                      }`}>
                        {t.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500">
                      {new Date(t.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderSuperAdminSecurity = () => {
    return (
      <div className="space-y-8 animate-fade-in">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl">
          <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
            <Shield className="w-5 h-5 text-indigo-400" /> Configurações de Segurança
          </h3>
          <div className="space-y-6">
            <div className="flex items-center justify-between p-4 bg-slate-900/50 rounded-xl border border-slate-700">
              <div>
                <p className="text-sm font-bold text-white">Autenticação de Dois Fatores (2FA)</p>
                <p className="text-xs text-slate-500">Exigir 2FA para todos os administradores</p>
              </div>
              <div className="w-12 h-6 bg-indigo-600 rounded-full relative cursor-pointer">
                <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full shadow-sm" />
              </div>
            </div>
            <div className="flex items-center justify-between p-4 bg-slate-900/50 rounded-xl border border-slate-700">
              <div>
                <p className="text-sm font-bold text-white">Alertas de IP Suspeito</p>
                <p className="text-xs text-slate-500">Notificar logins de novos endereços IP</p>
              </div>
              <div className="w-12 h-6 bg-slate-700 rounded-full relative cursor-pointer">
                <div className="absolute left-1 top-1 w-4 h-4 bg-white rounded-full shadow-sm" />
              </div>
            </div>
            <div className="flex items-center justify-between p-4 bg-slate-900/50 rounded-xl border border-slate-700">
              <div>
                <p className="text-sm font-bold text-white">Bloqueio Automático</p>
                <p className="text-xs text-slate-500">Bloquear conta após 5 tentativas falhas</p>
              </div>
              <div className="w-12 h-6 bg-indigo-600 rounded-full relative cursor-pointer">
                <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full shadow-sm" />
              </div>
            </div>
            <button className="w-full py-3 bg-rose-600/10 hover:bg-rose-600/20 text-rose-400 font-bold rounded-xl transition-all flex items-center justify-center gap-2">
              <LogOut className="w-5 h-5" /> Encerrar Todas as Sessões
            </button>
          </div>
        </div>

        <div className="bg-slate-800 rounded-2xl border border-slate-700 shadow-xl overflow-hidden">
          <div className="p-6 border-b border-slate-700">
            <h3 className="text-lg font-bold text-white">Alertas de Segurança Recentes</h3>
          </div>
          <div className="divide-y divide-slate-700">
            {allLogs.filter(l => l.category === 'security').slice(0, 5).map((log) => (
              <div key={log.id} className="p-4 flex items-start gap-4 hover:bg-slate-700/30 transition-colors">
                <div className="p-2 bg-rose-500/10 text-rose-400 rounded-lg">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">{log.action}</p>
                  <p className="text-xs text-slate-500 mt-1">{log.details}</p>
                  <div className="flex items-center gap-3 mt-2 text-[10px] text-slate-600">
                    <span>IP: {log.ipAddress}</span>
                    <span>•</span>
                    <span>{new Date(log.timestamp).toLocaleString()}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      </div>
    );
  };

  const renderSuperAdminSettings = () => {
    return (
      <div className="space-y-8 animate-fade-in">
      <div className="bg-slate-800 p-8 rounded-2xl border border-slate-700 shadow-xl">
        <h3 className="text-xl font-bold text-white mb-8 flex items-center gap-2">
          <Settings className="w-6 h-6 text-indigo-400" /> Configurações da Plataforma
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-4">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Taxa de Comissão Padrão (%)</label>
            <div className="relative">
              <input 
                type="number" 
                value={marketplaceSettings.defaultCommissionRate || 0}
                onChange={(e) => setMarketplaceSettings(prev => ({ ...prev, defaultCommissionRate: Number(e.target.value) }))}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
              />
              <Percent className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            </div>
          </div>
          <div className="space-y-4">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Moeda da Plataforma</label>
            <input 
              type="text" 
              value={marketplaceSettings.currency || ''}
              onChange={(e) => setMarketplaceSettings(prev => ({ ...prev, currency: e.target.value }))}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
            />
          </div>

          <div className="space-y-4">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Taxas de Câmbio (Base: MZN)</label>
            <div className="grid grid-cols-2 gap-4">
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">USD</span>
                <input 
                  type="number" 
                  value={marketplaceSettings.exchangeRates?.USD || 0}
                  onChange={(e) => setMarketplaceSettings(prev => ({ 
                    ...prev, 
                    exchangeRates: { ...prev.exchangeRates!, USD: Number(e.target.value) } 
                  }))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-12 pr-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">EUR</span>
                <input 
                  type="number" 
                  value={marketplaceSettings.exchangeRates?.EUR || 0}
                  onChange={(e) => setMarketplaceSettings(prev => ({ 
                    ...prev, 
                    exchangeRates: { ...prev.exchangeRates!, EUR: Number(e.target.value) } 
                  }))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-12 pr-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>
            </div>
            <p className="text-[10px] text-slate-500 italic">Defina quanto 1 USD/EUR vale em MZN (Ex: 1 USD = 64 MZN)</p>
          </div>

          <div className="space-y-4">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Limite Mínimo de Saque</label>
            <input 
              type="number" 
              value={marketplaceSettings.minWithdrawalAmount || 0}
              onChange={(e) => setMarketplaceSettings(prev => ({ ...prev, minWithdrawalAmount: Number(e.target.value) }))}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
            />
          </div>
          <div className="space-y-4">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Aprovação Automática de Produtos</label>
            <div className="flex items-center gap-4 p-3 bg-slate-900/50 rounded-xl border border-slate-700">
              <div 
                onClick={() => setMarketplaceSettings(prev => ({ ...prev, autoApproveProducts: !prev.autoApproveProducts }))}
                className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${marketplaceSettings.autoApproveProducts ? 'bg-indigo-600' : 'bg-slate-700'}`}
              >
                <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-sm transition-all ${marketplaceSettings.autoApproveProducts ? 'right-1' : 'left-1'}`} />
              </div>
              <span className="text-sm text-slate-400">{marketplaceSettings.autoApproveProducts ? 'Ativado' : 'Desativado'}</span>
            </div>
          </div>

          <div className="md:col-span-2 border-t border-slate-700 pt-8 mt-4">
            <h4 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
              <Globe className="w-5 h-5 text-indigo-400" /> Identidade Visual
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Logotipo da Plataforma</label>
                <div className="flex flex-col gap-3">
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={marketplaceSettings.logoUrl || ''}
                      onChange={(e) => setMarketplaceSettings(prev => ({ ...prev, logoUrl: e.target.value }))}
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm"
                      placeholder="URL do logotipo..."
                    />
                    <button 
                      onClick={() => document.getElementById('logo-upload')?.click()}
                      className="bg-slate-700 hover:bg-slate-600 text-white px-4 rounded-xl transition-all flex items-center gap-2 text-sm font-bold"
                      title="Carregamento de ficheiro"
                    >
                      <Upload className="w-4 h-4" />
                    </button>
                    <input 
                      id="logo-upload"
                      type="file" 
                      accept="image/*"
                      className="hidden"
                      onChange={handleLogoUpload}
                    />
                  </div>
                  {marketplaceSettings.logoUrl && (
                    <div className="p-4 bg-slate-900 rounded-2xl border border-slate-700 flex items-center justify-between group">
                      <img src={marketplaceSettings.logoUrl} loading="lazy" alt="Preview Logo" className="h-10 object-contain" referrerPolicy="no-referrer" />
                      <button 
                        onClick={() => setMarketplaceSettings(prev => ({ ...prev, logoUrl: '' }))}
                        className="text-slate-500 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Favicon da Plataforma</label>
                <div className="flex flex-col gap-3">
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={marketplaceSettings.faviconUrl || ''}
                      onChange={(e) => setMarketplaceSettings(prev => ({ ...prev, faviconUrl: e.target.value }))}
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm"
                      placeholder="URL do favicon..."
                    />
                    <button 
                      onClick={() => document.getElementById('favicon-upload')?.click()}
                      className="bg-slate-700 hover:bg-slate-600 text-white px-4 rounded-xl transition-all flex items-center gap-2 text-sm font-bold"
                      title="Carregamento de ficheiro"
                    >
                      <Upload className="w-4 h-4" />
                    </button>
                    <input 
                      id="favicon-upload"
                      type="file" 
                      accept="image/*"
                      className="hidden"
                      onChange={handleFaviconUpload}
                    />
                  </div>
                  {marketplaceSettings.faviconUrl && (
                    <div className="p-4 bg-slate-900 rounded-2xl border border-slate-700 flex items-center justify-between group">
                      <img src={marketplaceSettings.faviconUrl} loading="lazy" alt="Preview Favicon" className="w-8 h-8 object-contain" referrerPolicy="no-referrer" />
                      <button 
                        onClick={() => setMarketplaceSettings(prev => ({ ...prev, faviconUrl: '' }))}
                        className="text-slate-500 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="md:col-span-2 border-t border-slate-700 pt-8 mt-4">
            <h4 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
              <List className="w-5 h-5 text-indigo-400" /> Configuração do Rodapé (Footer)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Email de Contato</label>
                <input 
                  type="email" 
                  value={marketplaceSettings.footerLinks?.contactEmail || ''}
                  onChange={(e) => setMarketplaceSettings(prev => ({ 
                    ...prev, 
                    footerLinks: { ...prev.footerLinks, contactEmail: e.target.value } 
                  }))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Telemóvel de Contacto</label>
                <input 
                  type="text" 
                  value={marketplaceSettings.footerLinks?.contactPhone || ''}
                  onChange={(e) => setMarketplaceSettings(prev => ({ 
                    ...prev, 
                    footerLinks: { ...prev.footerLinks, contactPhone: e.target.value } 
                  }))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Link: Termos de Uso</label>
                <input 
                  type="text" 
                  value={marketplaceSettings.footerLinks?.termsOfUse || ''}
                  onChange={(e) => setMarketplaceSettings(prev => ({ 
                    ...prev, 
                    footerLinks: { ...prev.footerLinks, termsOfUse: e.target.value } 
                  }))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Link: Política de Privacidade</label>
                <input 
                  type="text" 
                  value={marketplaceSettings.footerLinks?.privacyPolicy || ''}
                  onChange={(e) => setMarketplaceSettings(prev => ({ 
                    ...prev, 
                    footerLinks: { ...prev.footerLinks, privacyPolicy: e.target.value } 
                  }))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Link: Perguntas Frequentes (FAQ)</label>
                <input 
                  type="text" 
                  value={marketplaceSettings.footerLinks?.faq || ''}
                  onChange={(e) => setMarketplaceSettings(prev => ({ 
                    ...prev, 
                    footerLinks: { ...prev.footerLinks, faq: e.target.value } 
                  }))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Link: Suporte</label>
                <input 
                  type="text" 
                  value={marketplaceSettings.footerLinks?.support || ''}
                  onChange={(e) => setMarketplaceSettings(prev => ({ 
                    ...prev, 
                    footerLinks: { ...prev.footerLinks, support: e.target.value } 
                  }))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>
            </div>

            <div className="mt-8 space-y-4">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Links Úteis (Rodapé)</label>
                <button 
                  onClick={() => setMarketplaceSettings(prev => ({
                    ...prev,
                    footerLinks: {
                      ...prev.footerLinks!,
                      usefulLinks: [...(prev.footerLinks?.usefulLinks || []), { title: '', url: '' }]
                    }
                  }))}
                  className="text-xs bg-indigo-600/10 text-indigo-400 hover:bg-indigo-600/20 px-3 py-1 rounded-lg font-bold transition-all flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Adicionar Link
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3">
                {marketplaceSettings.footerLinks?.usefulLinks?.map((link, idx) => (
                  <div key={idx} className="flex gap-3 items-center bg-slate-900/50 p-3 rounded-xl border border-slate-700">
                    <input 
                      type="text"
                      placeholder="Título (ex: Sobre Nós)"
                      value={link.title || ''}
                      onChange={(e) => {
                        const newLinks = [...(marketplaceSettings.footerLinks?.usefulLinks || [])];
                        newLinks[idx].title = e.target.value;
                        setMarketplaceSettings(prev => ({ ...prev, footerLinks: { ...prev.footerLinks!, usefulLinks: newLinks } }));
                      }}
                      className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <input 
                      type="text"
                      placeholder="URL (https://...)"
                      value={link.url || ''}
                      onChange={(e) => {
                        const newLinks = [...(marketplaceSettings.footerLinks?.usefulLinks || [])];
                        newLinks[idx].url = e.target.value;
                        setMarketplaceSettings(prev => ({ ...prev, footerLinks: { ...prev.footerLinks!, usefulLinks: newLinks } }));
                      }}
                      className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <button 
                      onClick={() => {
                        const newLinks = marketplaceSettings.footerLinks?.usefulLinks?.filter((_, i) => i !== idx);
                        setMarketplaceSettings(prev => ({ ...prev, footerLinks: { ...prev.footerLinks!, usefulLinks: newLinks } }));
                      }}
                      className="p-2 text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {(!marketplaceSettings.footerLinks?.usefulLinks || marketplaceSettings.footerLinks.usefulLinks.length === 0) && (
                  <p className="text-xs text-slate-600 italic">Nenhum link útil personalizado adicionado.</p>
                )}
              </div>
            </div>
          </div>

          <div className="md:col-span-2 border-t border-slate-700 pt-8 mt-4">
            <h4 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-indigo-400" /> Métodos de Pagamento (e-Mola & M-Pesa)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-6 bg-slate-900/30 p-6 rounded-2xl border border-slate-700">
                <h5 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-orange-500"></span> e-Mola
                </h5>
                <div className="space-y-4">
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Número e-Mola</label>
                  <input 
                    type="text" 
                    value={marketplaceSettings.paymentMethodsConfig?.emola?.number || ''}
                    onChange={(e) => setMarketplaceSettings(prev => ({ 
                      ...prev, 
                      paymentMethodsConfig: { 
                        ...prev.paymentMethodsConfig!, 
                        emola: { ...prev.paymentMethodsConfig?.emola!, number: e.target.value } 
                      } 
                    }))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
                <div className="space-y-4">
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Logótipo e-Mola</label>
                  <div className="flex flex-col gap-3">
                    <div className="flex gap-2">
                      <input 
                        type="text" 
                        value={marketplaceSettings.paymentMethodsConfig?.emola?.logoUrl || ''}
                        onChange={(e) => setMarketplaceSettings(prev => ({ 
                          ...prev, 
                          paymentMethodsConfig: { 
                            ...prev.paymentMethodsConfig!, 
                            emola: { ...prev.paymentMethodsConfig?.emola!, logoUrl: e.target.value } 
                          } 
                        }))}
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm"
                        placeholder="URL do logótipo..."
                      />
                      <button 
                        onClick={() => document.getElementById('emola-logo-upload')?.click()}
                        className="bg-slate-700 hover:bg-slate-600 text-white px-4 rounded-xl transition-all flex items-center gap-2 text-sm font-bold"
                      >
                        <Upload className="w-4 h-4" />
                      </button>
                      <input 
                        id="emola-logo-upload"
                        type="file" 
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handlePaymentMethodLogoUpload(e, 'emola')}
                      />
                    </div>
                    {marketplaceSettings.paymentMethodsConfig?.emola?.logoUrl && (
                      <div className="p-2 bg-slate-900 rounded-lg border border-slate-700 inline-block self-start">
                        <img src={marketplaceSettings.paymentMethodsConfig.emola.logoUrl} loading="lazy" alt="e-Mola Logo" className="h-8 object-contain" referrerPolicy="no-referrer" />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-6 bg-slate-900/30 p-6 rounded-2xl border border-slate-700">
                <h5 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-red-500"></span> M-Pesa
                </h5>
                <div className="space-y-4">
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Número M-Pesa</label>
                  <input 
                    type="text" 
                    value={marketplaceSettings.paymentMethodsConfig?.mpesa?.number || ''}
                    onChange={(e) => setMarketplaceSettings(prev => ({ 
                      ...prev, 
                      paymentMethodsConfig: { 
                        ...prev.paymentMethodsConfig!, 
                        mpesa: { ...prev.paymentMethodsConfig?.mpesa!, number: e.target.value } 
                      } 
                    }))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
                <div className="space-y-4">
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Titular da Conta</label>
                  <input 
                    type="text" 
                    value={marketplaceSettings.paymentMethodsConfig?.mpesa?.accountHolder || ''}
                    onChange={(e) => setMarketplaceSettings(prev => ({ 
                      ...prev, 
                      paymentMethodsConfig: { 
                        ...prev.paymentMethodsConfig!, 
                        mpesa: { ...prev.paymentMethodsConfig?.mpesa!, accountHolder: e.target.value } 
                      } 
                    }))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
                <div className="space-y-4">
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Logótipo M-Pesa</label>
                  <div className="flex flex-col gap-3">
                    <div className="flex gap-2">
                      <input 
                        type="text" 
                        value={marketplaceSettings.paymentMethodsConfig?.mpesa?.logoUrl || ''}
                        onChange={(e) => setMarketplaceSettings(prev => ({ 
                          ...prev, 
                          paymentMethodsConfig: { 
                            ...prev.paymentMethodsConfig!, 
                            mpesa: { ...prev.paymentMethodsConfig?.mpesa!, logoUrl: e.target.value } 
                          } 
                        }))}
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm"
                        placeholder="URL do logótipo..."
                      />
                      <button 
                        onClick={() => document.getElementById('mpesa-logo-upload')?.click()}
                        className="bg-slate-700 hover:bg-slate-600 text-white px-4 rounded-xl transition-all flex items-center gap-2 text-sm font-bold"
                      >
                        <Upload className="w-4 h-4" />
                      </button>
                      <input 
                        id="mpesa-logo-upload"
                        type="file" 
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handlePaymentMethodLogoUpload(e, 'mpesa')}
                      />
                    </div>
                    {marketplaceSettings.paymentMethodsConfig?.mpesa?.logoUrl && (
                      <div className="p-2 bg-slate-900 rounded-lg border border-slate-700 inline-block self-start">
                        <img src={marketplaceSettings.paymentMethodsConfig.mpesa.logoUrl} loading="lazy" alt="M-Pesa Logo" className="h-8 object-contain" referrerPolicy="no-referrer" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 space-y-6 bg-slate-900/30 p-6 rounded-2xl border border-slate-700">
              <h5 className="text-sm font-bold text-white flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500"></span> PayPal
              </h5>
              <div className="space-y-4">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Logótipo PayPal</label>
                <div className="flex flex-col gap-3">
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={marketplaceSettings.paymentMethodsConfig?.paypal?.logoUrl || ''}
                      onChange={(e) => setMarketplaceSettings(prev => ({ 
                        ...prev, 
                        paymentMethodsConfig: { 
                          ...prev.paymentMethodsConfig!, 
                          paypal: { ...prev.paymentMethodsConfig?.paypal!, logoUrl: e.target.value } 
                        } 
                      }))}
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm"
                      placeholder="URL do logótipo..."
                    />
                    <button 
                      onClick={() => document.getElementById('paypal-logo-upload')?.click()}
                      className="bg-slate-700 hover:bg-slate-600 text-white px-4 rounded-xl transition-all flex items-center gap-2 text-sm font-bold"
                    >
                      <Upload className="w-4 h-4" />
                    </button>
                    <input 
                      id="paypal-logo-upload"
                      type="file" 
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handlePaymentMethodLogoUpload(e, 'paypal')}
                    />
                  </div>
                  {marketplaceSettings.paymentMethodsConfig?.paypal?.logoUrl && (
                    <div className="p-2 bg-slate-900 rounded-lg border border-slate-700 inline-block self-start">
                      <img src={marketplaceSettings.paymentMethodsConfig.paypal.logoUrl} loading="lazy" alt="PayPal Logo" className="h-8 object-contain" referrerPolicy="no-referrer" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="md:col-span-2 space-y-6">
            <div className="space-y-4">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Modo de Manutenção</label>
              <div className="flex items-center justify-between p-4 bg-rose-500/5 rounded-xl border border-rose-500/20">
                <div>
                  <p className="text-sm font-bold text-white">Ativar Modo de Manutenção</p>
                  <p className="text-xs text-slate-500">Apenas administradores poderão acessar a plataforma</p>
                </div>
                <div 
                  onClick={() => setMarketplaceSettings(prev => ({ ...prev, maintenanceMode: !prev.maintenanceMode }))}
                  className={`w-14 h-7 rounded-full relative cursor-pointer transition-colors ${marketplaceSettings.maintenanceMode ? 'bg-rose-600' : 'bg-slate-700'}`}
                >
                  <div className={`absolute top-1 w-5 h-5 bg-white rounded-full shadow-sm transition-all ${marketplaceSettings.maintenanceMode ? 'right-1' : 'left-1'}`} />
                </div>
              </div>
            </div>

            {marketplaceSettings.maintenanceMode && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 bg-slate-900/50 rounded-2xl border border-slate-800"
              >
                <div className="space-y-4">
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                    <MessageSquare className="w-3 h-3" /> Mensagem Personalizada
                  </label>
                  <textarea 
                    value={marketplaceSettings.maintenanceMessage || ''}
                    onChange={(e) => setMarketplaceSettings(prev => ({ ...prev, maintenanceMessage: e.target.value }))}
                    placeholder="Ex: Estamos a melhorar a plataforma para oferecer a melhor experiência possível..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all h-32 resize-none text-sm"
                  />
                </div>
                <div className="space-y-4">
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                    <Clock className="w-3 h-3" /> Data/Hora de Término (Opcional)
                  </label>
                  <input 
                    type="datetime-local"
                    value={marketplaceSettings.maintenanceCountdown || ''}
                    onChange={(e) => setMarketplaceSettings(prev => ({ ...prev, maintenanceCountdown: e.target.value }))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-sm"
                  />
                  <p className="text-[10px] text-slate-500 italic">
                    Se definido, um contador regressivo será exibido na página de manutenção.
                  </p>
                </div>
              </motion.div>
            )}
          </div>
        </div>
        <div className="mt-12 flex justify-end">
          <button 
            onClick={async () => {
              const { doc, setDoc } = await import('firebase/firestore');
              const { db } = await import('../firebase');
              await setDoc(doc(db, 'settings', 'marketplace'), marketplaceSettings);
              logActivity('Configurações Atualizadas', 'Configurações da plataforma modificadas', 'system');
              setShowToast({ message: "Configurações salvas com sucesso!", type: 'success' });
              setTimeout(() => setShowToast(null), 3000);
            }}
            className="px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-lg shadow-indigo-500/20 transition-all"
          >
            Guardar Alterações
          </button>
        </div>
        </div>
      </div>
    );
  };

  const renderSuperAdmin = () => {
    const adminTabs = [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'users', label: 'Utilizadores', icon: Users },
      { id: 'payments', label: 'Pagamentos', icon: CreditCard },
      { id: 'products', label: 'Produtos', icon: Package },
      { id: 'tasks', label: 'Tarefas', icon: ListTodo },
      { id: 'finance', label: 'Finanças', icon: DollarSign },
      { id: 'security', label: 'Segurança', icon: ShieldCheck },
      { id: 'settings', label: 'Configurações', icon: Settings },
    ];

    return (
      <div className="flex flex-col lg:flex-row gap-6 pb-12 relative">
        {/* Super Admin Sub-Navigation (Sidebar) - Fixed to the left edge of screen */}
        <motion.div 
          animate={{ width: isAdminSidebarCollapsed ? 80 : 260 }}
          className="hidden lg:block shrink-0 z-30"
        >
          <div className={`bg-slate-900/95 p-4 border-r border-slate-700/50 backdrop-blur-xl fixed left-0 top-0 bottom-0 transition-all duration-300 shadow-[20px_0_50px_rgba(0,0,0,0.5)] flex flex-col z-40`}
               style={{ width: isAdminSidebarCollapsed ? '80px' : '260px' }}>
            
            <div className="flex items-center gap-3 mb-10 px-2 pt-6">
              <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20 shrink-0">
                <Shield className="w-6 h-6 text-white" />
              </div>
              {!isAdminSidebarCollapsed && (
                <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}>
                  <h2 className="text-white font-black text-lg tracking-tighter">PRIME <span className="text-indigo-500">ADMIN</span></h2>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Super Control</p>
                </motion.div>
              )}
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto pr-2 custom-scrollbar">
              {!isAdminSidebarCollapsed && <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] mb-4 px-3">Menu Principal</p>}
              {adminTabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setSuperAdminSubTab(tab.id as any)}
                  title={isAdminSidebarCollapsed ? tab.label : ""}
                  className={`w-full flex items-center gap-3 px-4 py-3.5 text-sm font-bold rounded-2xl transition-all group relative ${
                    superAdminSubTab === tab.id 
                    ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-600/20' 
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  } ${isAdminSidebarCollapsed ? 'justify-center' : ''}`}
                >
                  <tab.icon className={`w-5 h-5 shrink-0 transition-transform group-hover:scale-110 ${superAdminSubTab === tab.id ? 'text-white' : 'text-slate-400 group-hover:text-indigo-400'}`} />
                  {!isAdminSidebarCollapsed && <span>{tab.label}</span>}
                  {superAdminSubTab === tab.id && (
                    <motion.div 
                      layoutId="activeAdminTab"
                      className="absolute left-0 w-1 h-6 bg-white rounded-r-full"
                    />
                  )}
                </button>
              ))}
            </div>

            <div className="mt-auto pt-6 border-t border-slate-800">
              <button 
                onClick={() => setIsAdminSidebarCollapsed(!isAdminSidebarCollapsed)}
                className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-slate-800 rounded-2xl transition-all mb-4"
              >
                {isAdminSidebarCollapsed ? <ChevronRight className="w-5 h-5 mx-auto" /> : (
                  <>
                    <ChevronLeft className="w-5 h-5" />
                    <span className="text-xs font-bold">Recolher Menu</span>
                  </>
                )}
              </button>

              <div className={`flex items-center gap-3 p-3 rounded-2xl bg-slate-800/50 border border-slate-700/30 ${isAdminSidebarCollapsed ? 'justify-center' : ''}`}>
                <div className="relative shrink-0">
                  <img src={user.avatar} loading="lazy" className="w-10 h-10 rounded-xl object-cover border-2 border-indigo-500/30" alt="admin"/>
                  <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 border-2 border-slate-900 rounded-full"></div>
                </div>
                {!isAdminSidebarCollapsed && (
                  <div className="overflow-hidden">
                    <p className="text-xs font-black text-white truncate">{user.name}</p>
                    <div className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></span>
                      <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-tighter">Super Admin</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Mobile Sub-Nav */}
        <div className="lg:hidden flex flex-wrap gap-2 bg-slate-800/50 p-1.5 rounded-2xl border border-slate-700/50 backdrop-blur-sm sticky top-0 z-10">
          {adminTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSuperAdminSubTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition-all ${
                superAdminSubTab === tab.id 
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20' 
                : 'text-slate-400 hover:bg-slate-700 hover:text-white'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Dynamic Content - Offset for fixed sidebar on desktop */}
        <div className={`flex-1 min-h-[600px] transition-all duration-300 ${isAdminSidebarCollapsed ? 'lg:ml-20' : 'lg:ml-64'}`}>
          {superAdminSubTab === 'dashboard' && renderSuperAdminDashboard()}
          {superAdminSubTab === 'users' && renderSuperAdminUsers()}
          {superAdminSubTab === 'payments' && renderSuperAdminPayments()}
          {superAdminSubTab === 'products' && renderSuperAdminProducts()}
          {superAdminSubTab === 'tasks' && renderSuperAdminTasks()}
          {superAdminSubTab === 'finance' && renderSuperAdminFinance()}
          {superAdminSubTab === 'security' && renderSuperAdminSecurity()}
          {superAdminSubTab === 'settings' && renderSuperAdminSettings()}
        </div>
      </div>
    );
  };

  const renderAdminTasks = () => (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
        <div className="p-4 border-b border-slate-700">
          <h3 className="text-lg font-bold text-white">Minhas Tarefas Atribuídas</h3>
        </div>
        <div className="divide-y divide-slate-700">
          {allTasks.filter(t => t.assignedToId === user.id).length === 0 ? (
            <div className="p-8 text-center text-slate-500">
              Nenhuma tarefa atribuída no momento.
            </div>
          ) : (
            allTasks.filter(t => t.assignedToId === user.id).map(t => (
              <div key={t.id} className="p-6 hover:bg-slate-700/30 transition-colors flex items-start justify-between">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <h4 className="text-white font-bold">{t.title}</h4>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                      t.priority === 'high' ? 'bg-red-500/20 text-red-400' :
                      t.priority === 'medium' ? 'bg-amber-500/20 text-amber-400' :
                      'bg-blue-500/20 text-blue-400'
                    }`}>
                      {t.priority}
                    </span>
                  </div>
                  <p className="text-sm text-slate-400">{t.description}</p>
                  <div className="flex items-center gap-4 text-xs text-slate-500">
                    <span>Prazo: {new Date(t.dueDate).toLocaleDateString()}</span>
                    <span>Atribuído por: Super Admin</span>
                    {t.productId && (
                      <div className="flex gap-2 ml-4">
                        <button 
                          onClick={() => {
                            const prod = allProducts.find(p => p.id === t.productId);
                            if (prod) setSelectedProductForDetails(prod);
                          }}
                          className="flex items-center gap-1 px-2 py-1 bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20 rounded-lg transition-colors"
                        >
                          <Eye className="w-3 h-3" /> Detalhes do Produto
                        </button>
                        <button 
                          onClick={() => {
                            const prod = allProducts.find(p => p.id === t.productId);
                            if (prod) setSelectedProductForDetails(prod);
                          }}
                          className="flex items-center gap-1 px-2 py-1 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 rounded-lg transition-colors"
                        >
                          <Download className="w-3 h-3" /> Download p/ Análise
                        </button>
                      </div>
                    )}
                    {t.targetUserId && (
                      <div className="flex gap-2 ml-4">
                        <button 
                          disabled={t.status === 'completed' || t.status === 'rejected'}
                          onClick={async () => {
                            const { getUserById } = await import('../services/adminService');
                            const targetUser = await getUserById(t.targetUserId!);
                            if (targetUser) setSelectedUserForVerification(targetUser);
                          }}
                          className={`flex items-center gap-1 px-2 py-1 rounded-lg transition-colors ${
                            t.status === 'completed' || t.status === 'rejected'
                            ? 'bg-slate-500/10 text-slate-500 cursor-not-allowed'
                            : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                          }`}
                        >
                          <ShieldCheck className="w-3 h-3" /> 
                          {t.status === 'completed' ? 'Aprovado' : t.status === 'rejected' ? 'Rejeitado' : 'Verificar Utilizador'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <select 
                    value={t.status}
                    onChange={async (e) => {
                      const nextStatus = e.target.value as any;
                      const { doc, updateDoc } = await import('firebase/firestore');
                      const { db } = await import('../firebase');
                      await updateDoc(doc(db, 'tasks', t.id), { status: nextStatus });
                      setAllTasks(prev => prev.map(task => task.id === t.id ? { ...task, status: nextStatus } : task));
                    }}
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase outline-none cursor-pointer border-none transition-all ${
                      t.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400 focus:ring-1 focus:ring-emerald-500' :
                      t.status === 'rejected' ? 'bg-rose-500/20 text-rose-400 focus:ring-1 focus:ring-rose-500' :
                      t.status === 'in_progress' ? 'bg-blue-500/20 text-blue-400 focus:ring-1 focus:ring-blue-500' :
                      'bg-amber-500/20 text-amber-400 focus:ring-1 focus:ring-amber-500'
                    }`}
                  >
                    <option value="pending" className="bg-slate-800 text-amber-400">Pendente</option>
                    <option value="in_progress" className="bg-slate-800 text-blue-400">Em Progresso</option>
                    <option value="completed" className="bg-slate-800 text-emerald-400">Concluído</option>
                    <option value="rejected" className="bg-slate-800 text-rose-400">Rejeitado</option>
                  </select>
                  {t.status !== 'completed' && (
                    <button 
                      onClick={async () => {
                        const { doc, updateDoc } = await import('firebase/firestore');
                        const { db } = await import('../firebase');
                        const nextStatus = t.status === 'pending' ? 'in_progress' : 'completed';
                        await updateDoc(doc(db, 'tasks', t.id), { status: nextStatus });
                        setAllTasks(prev => prev.map(task => task.id === t.id ? { ...task, status: nextStatus } : task));
                      }}
                      className="text-xs bg-slate-700 hover:bg-slate-600 text-white px-3 py-1.5 rounded transition-colors"
                    >
                      {t.status === 'pending' ? 'Iniciar' : 'Concluir'}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar */}
        <motion.div 
          animate={{ width: isSidebarCollapsed ? 80 : 256 }}
          className="hidden md:block shrink-0"
        >
          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700 h-full relative">
            <button 
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              className="absolute -right-3 top-10 bg-indigo-600 text-white rounded-full p-1 border border-slate-700 hover:bg-indigo-700 transition-colors z-10"
            >
              {isSidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>

            <div className={`flex items-center gap-3 mb-8 p-2 ${isSidebarCollapsed ? 'justify-center' : ''}`}>
              <img src={user.avatar} loading="lazy" className="w-12 h-12 rounded-full shrink-0" alt="profile"/>
              {!isSidebarCollapsed && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <p className="font-bold text-white truncate max-w-[140px]">{user.name}</p>
                  <p className="text-xs text-indigo-400 uppercase font-semibold">{user.role}</p>
                </motion.div>
              )}
            </div>
            
            <nav className="space-y-2">
              {isSuperAdmin && (
                <button 
                  onClick={() => {
                    setActiveTab('super_admin');
                    fetchSuperAdminData();
                  }}
                  title={isSidebarCollapsed ? "Super Admin" : ""}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'super_admin' ? 'bg-purple-600/20 text-purple-400' : 'text-slate-400 hover:bg-slate-700'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
                >
                  <ShieldCheck className="h-5 w-5 shrink-0" />
                  {!isSidebarCollapsed && <span>Super Admin</span>}
                </button>
              )}

              {isAdmin && !isSuperAdmin && (
                <button 
                  onClick={() => {
                    setActiveTab('tasks');
                    fetchSuperAdminData(); // Reusing this to fetch tasks
                  }}
                  title={isSidebarCollapsed ? "Minhas Tarefas" : ""}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'tasks' ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-400 hover:bg-slate-700'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
                >
                  <ListTodo className="h-5 w-5 shrink-0" />
                  {!isSidebarCollapsed && <span>Minhas Tarefas</span>}
                </button>
              )}

              {(isSuperAdmin || !isAdmin) && (
                <button 
                  onClick={() => setActiveTab('overview')}
                  title={isSidebarCollapsed ? "Visão Geral" : ""}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'overview' ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-400 hover:bg-slate-700'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
                >
                  <LayoutDashboard className="h-5 w-5 shrink-0" />
                  {!isSidebarCollapsed && <span>Visão Geral</span>}
                </button>
              )}

              <button 
                onClick={() => setActiveTab('profile')}
                title={isSidebarCollapsed ? "Meu Perfil" : ""}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'profile' ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-400 hover:bg-slate-700'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
              >
                <Users className="h-5 w-5 shrink-0" />
                {!isSidebarCollapsed && <span>Meu Perfil</span>}
              </button>
              
              <button 
                onClick={() => setActiveTab('purchases')}
                title={isSidebarCollapsed ? "Minhas Compras" : ""}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'purchases' ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-400 hover:bg-slate-700'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
              >
                <ShoppingBag className="h-5 w-5 shrink-0" />
                {!isSidebarCollapsed && <span>Minhas Compras</span>}
              </button>

              <button 
                onClick={() => setActiveTab('wishlist')}
                title={isSidebarCollapsed ? "Lista de Desejos" : ""}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'wishlist' ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-400 hover:bg-slate-700'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
              >
                <Heart className="h-5 w-5 shrink-0" />
                {!isSidebarCollapsed && <span>Lista de Desejos</span>}
              </button>

              <button 
                onClick={() => setActiveTab('my_affiliations')}
                title={isSidebarCollapsed ? "Minhas Afiliações" : ""}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'my_affiliations' ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-400 hover:bg-slate-700'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
              >
                <Users className="h-5 w-5 shrink-0" />
                {!isSidebarCollapsed && <span>Minhas Afiliações</span>}
              </button>

              <button 
                onClick={() => setActiveTab('comments')}
                title={isSidebarCollapsed ? "Comentários" : ""}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'comments' ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-400 hover:bg-slate-700'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
              >
                <MessageSquare className="h-5 w-5 shrink-0" />
                {!isSidebarCollapsed && <span>Comentários</span>}
              </button>

              {isSuperAdmin && (
                  <button 
                    onClick={() => setActiveTab('admin_payments')}
                    title={isSidebarCollapsed ? "Pagamentos" : ""}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'admin_payments' ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-400 hover:bg-slate-700'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
                  >
                    <CreditCard className="h-5 w-5 shrink-0" />
                    {!isSidebarCollapsed && <span>Pagamentos</span>}
                  </button>
              )}

              {isVendor && (
                  <button 
                      onClick={() => setActiveTab('products')}
                      title={isSidebarCollapsed ? "Meus Produtos" : ""}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'products' ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-400 hover:bg-slate-700'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
                  >
                      <Package className="h-5 w-5 shrink-0" />
                      {!isSidebarCollapsed && <span>Meus Produtos</span>}
                  </button>
              )}

              {isVendor && (
                  <button 
                      onClick={() => setActiveTab('affiliate_requests')}
                      title={isSidebarCollapsed ? "Solicitações de Afiliados" : ""}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'affiliate_requests' ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-400 hover:bg-slate-700'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
                  >
                      <UserPlus className="h-5 w-5 shrink-0" />
                      {!isSidebarCollapsed && <span>Solicitações de Afiliados</span>}
                  </button>
              )}

              {isSuperAdmin && (
                  <button 
                      onClick={() => setActiveTab('backend')}
                      title={isSidebarCollapsed ? "Código Backend" : ""}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'backend' ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-400 hover:bg-slate-700'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
                  >
                      <Shield className="h-5 w-5 shrink-0" />
                      {!isSidebarCollapsed && <span>Código Backend</span>}
                  </button>
              )}
              
              {isSuperAdmin && (
                  <button 
                    onClick={() => setActiveTab('settings')}
                    title={isSidebarCollapsed ? "Configurações" : ""}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'settings' ? 'bg-indigo-600/20 text-indigo-400' : 'text-slate-400 hover:bg-slate-700'} ${isSidebarCollapsed ? 'justify-center' : ''}`}
                  >
                    <Settings className="h-5 w-5 shrink-0" />
                    {!isSidebarCollapsed && <span>Configurações</span>}
                  </button>
              )}
            </nav>
          </div>
        </motion.div>

        {/* Mobile Sidebar (always full width or drawer) */}
        <div className="md:hidden w-full">
          <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
            <nav className="flex overflow-x-auto gap-2 pb-2 scrollbar-hide">
              {/* ... mobile nav items ... */}
              {isSuperAdmin && (
                <button 
                  onClick={() => setActiveTab('super_admin')}
                  className={`whitespace-nowrap px-4 py-2 rounded-lg text-sm transition-colors ${activeTab === 'super_admin' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:bg-slate-700'}`}
                >
                  Super Admin
                </button>
              )}
              {isAdmin && !isSuperAdmin && (
                <button 
                  onClick={() => setActiveTab('tasks')}
                  className={`whitespace-nowrap px-4 py-2 rounded-lg text-sm transition-colors ${activeTab === 'tasks' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-700'}`}
                >
                  Tarefas
                </button>
              )}
              <button 
                onClick={() => setActiveTab('overview')}
                className={`whitespace-nowrap px-4 py-2 rounded-lg text-sm transition-colors ${activeTab === 'overview' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-700'}`}
              >
                Geral
              </button>
              <button 
                onClick={() => setActiveTab('profile')}
                className={`whitespace-nowrap px-4 py-2 rounded-lg text-sm transition-colors ${activeTab === 'profile' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-700'}`}
              >
                Perfil
              </button>
              <button 
                onClick={() => setActiveTab('wishlist')}
                className={`whitespace-nowrap px-4 py-2 rounded-lg text-sm transition-colors ${activeTab === 'wishlist' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-700'}`}
              >
                Desejos
              </button>
              <button 
                onClick={() => setActiveTab('my_affiliations')}
                className={`whitespace-nowrap px-4 py-2 rounded-lg text-sm transition-colors ${activeTab === 'my_affiliations' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-700'}`}
              >
                Afiliações
              </button>
              <button 
                onClick={() => setActiveTab('purchases')}
                className={`whitespace-nowrap px-4 py-2 rounded-lg text-sm transition-colors ${activeTab === 'purchases' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-700'}`}
              >
                Compras
              </button>
              {isSuperAdmin && (
                <button 
                  onClick={() => setActiveTab('admin_payments')}
                  className={`whitespace-nowrap px-4 py-2 rounded-lg text-sm transition-colors ${activeTab === 'admin_payments' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-700'}`}
                >
                  Pagamentos
                </button>
              )}
              {isVendor && (
                <button 
                  onClick={() => setActiveTab('products')}
                  className={`whitespace-nowrap px-4 py-2 rounded-lg text-sm transition-colors ${activeTab === 'products' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-700'}`}
                >
                  Produtos
                </button>
              )}
              {isVendor && (
                <button 
                  onClick={() => setActiveTab('affiliate_requests')}
                  className={`whitespace-nowrap px-4 py-2 rounded-lg text-sm transition-colors ${activeTab === 'affiliate_requests' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-700'}`}
                >
                  Pedidos Afiliados
                </button>
              )}
              {isSuperAdmin && (
                <>
                  <button 
                    onClick={() => setActiveTab('backend')}
                    className={`whitespace-nowrap px-4 py-2 rounded-lg text-sm transition-colors ${activeTab === 'backend' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-700'}`}
                  >
                    Backend
                  </button>
                  <button 
                    onClick={() => setActiveTab('settings')}
                    className={`whitespace-nowrap px-4 py-2 rounded-lg text-sm transition-colors ${activeTab === 'settings' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-700'}`}
                  >
                    Configurações
                  </button>
                </>
              )}
            </nav>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1">
          <h2 className="text-2xl font-bold text-white mb-6">
            {activeTab === 'overview' && 'Painel Geral'}
            {activeTab === 'super_admin' && 'Painel Super Admin (Controle Total)'}
            {activeTab === 'tasks' && 'Minhas Tarefas Administrativas'}
            {activeTab === 'profile' && 'Completar Cadastro'}
            {activeTab === 'products' && 'Gerenciamento de Produtos'}
            {activeTab === 'purchases' && 'Meus Ativos Adquiridos'}
            {activeTab === 'wishlist' && 'Minha Lista de Desejos'}
            {activeTab === 'my_affiliations' && 'Minhas Solicitações de Afiliação'}
            {activeTab === 'affiliate_requests' && 'Gerenciamento de Afiliados'}
            {activeTab === 'admin_payments' && 'Verificação de Pagamentos Manuais'}
            {activeTab === 'settings' && 'Configurações da Conta & API'}
            {activeTab === 'backend' && 'Código Fonte do Servidor (Python/Django)'}
          </h2>
          
          {activeTab === 'overview' && renderOverview()}
          {activeTab === 'super_admin' && renderSuperAdmin()}
          {activeTab === 'tasks' && renderAdminTasks()}
          {activeTab === 'profile' && renderProfile()}
          {activeTab === 'products' && renderProductForm()}
          {activeTab === 'purchases' && renderPurchases()}
          {activeTab === 'wishlist' && renderWishlist()}
          {activeTab === 'my_affiliations' && renderMyAffiliations()}
          {activeTab === 'comments' && renderCommentsModeration()}
          {activeTab === 'affiliate_requests' && renderAffiliateRequests()}
          {activeTab === 'admin_payments' && renderAdminPayments()}
          {activeTab === 'settings' && renderSettings()}
          {activeTab === 'backend' && renderBackendCode()}
        </div>
      </div>

      {/* Toast Notification */}
      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ opacity: 0, y: 50, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 50, x: '-50%' }}
            className={`fixed bottom-8 left-1/2 z-[200] px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border backdrop-blur-xl ${
              showToast.type === 'success' 
              ? 'bg-emerald-500/90 border-emerald-400/50 text-white' 
              : 'bg-rose-500/90 border-rose-400/50 text-white'
            }`}
          >
            {showToast.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
            <span className="font-bold text-sm tracking-tight">{showToast.message}</span>
            <button onClick={() => setShowToast(null)} className="ml-4 p-1 hover:bg-white/20 rounded-lg transition-colors">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Product Details Modal for Admins */}
      <AnimatePresence>
        {selectedProductForDetails && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-slate-800 w-full max-w-4xl max-h-[90vh] rounded-3xl border border-slate-700 shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="p-6 border-b border-slate-700 flex justify-between items-center bg-slate-900/50">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-indigo-500/20 rounded-xl">
                    <Package className="w-6 h-6 text-indigo-400" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">{selectedProductForDetails.title}</h2>
                    <p className="text-xs text-slate-400">ID: {selectedProductForDetails.id}</p>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedProductForDetails(null)}
                  className="p-2 hover:bg-slate-700 rounded-xl transition-colors text-slate-400 hover:text-white"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {/* Left Column: Image & Basic Info */}
                  <div className="space-y-6">
                    <div className="aspect-video rounded-2xl overflow-hidden border border-slate-700">
                      <img 
                        src={selectedProductForDetails.image} 
                        className="w-full h-full object-cover" 
                        alt={selectedProductForDetails.title} 
                      />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-slate-900/50 p-4 rounded-2xl border border-slate-700">
                        <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">Preço</p>
                        <p className="text-lg font-bold text-white">{formatPrice(convertPrice(applyRegionalPricing(selectedProductForDetails.price, userCountry), selectedCurrency), selectedCurrency)}</p>
                      </div>
                      <div className="bg-slate-900/50 p-4 rounded-2xl border border-slate-700">
                        <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">Comissão</p>
                        <p className="text-lg font-bold text-indigo-400">{selectedProductForDetails.commissionRate}%</p>
                      </div>
                      <div className="bg-slate-900/50 p-4 rounded-2xl border border-slate-700">
                        <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">Categoria</p>
                        <p className="text-sm font-bold text-white">{selectedProductForDetails.category}</p>
                      </div>
                      <div className="bg-slate-900/50 p-4 rounded-2xl border border-slate-700">
                        <p className="text-[10px] font-bold text-slate-500 uppercase mb-1">Status</p>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                          selectedProductForDetails.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400' :
                          selectedProductForDetails.status === 'pending' ? 'bg-amber-500/20 text-amber-400' :
                          'bg-rose-500/20 text-rose-400'
                        }`}>
                          {selectedProductForDetails.status}
                        </span>
                      </div>
                    </div>

                    <div className="bg-slate-900/50 p-6 rounded-2xl border border-slate-700">
                      <h3 className="text-sm font-bold text-white mb-3">Descrição do Produto</h3>
                      <p className="text-sm text-slate-400 leading-relaxed">{selectedProductForDetails.description}</p>
                    </div>
                  </div>

                  {/* Right Column: Modules & Files */}
                  <div className="space-y-6">
                    <h3 className="text-lg font-bold text-white flex items-center gap-2">
                      <List className="w-5 h-5 text-indigo-400" />
                      Módulos e Ficheiros para Análise
                    </h3>
                    
                    <div className="space-y-4">
                      {selectedProductForDetails.modules && selectedProductForDetails.modules.length > 0 ? (
                        selectedProductForDetails.modules.map((module, mIdx) => (
                          <div key={mIdx} className="bg-slate-900/50 rounded-2xl border border-slate-700 overflow-hidden">
                            <div className="p-4 bg-slate-700/30 border-b border-slate-700">
                              <h4 className="text-sm font-bold text-white">{module.title}</h4>
                            </div>
                            <div className="p-4 space-y-3">
                              {module.files.map((file, fIdx) => (
                                <div key={fIdx} className="flex items-center justify-between p-3 bg-slate-800 rounded-xl border border-slate-700 group hover:border-indigo-500/50 transition-colors">
                                  <div className="flex items-center gap-3">
                                    <div className="p-2 bg-slate-700 rounded-lg group-hover:bg-indigo-500/20 transition-colors">
                                      <FileText className="w-4 h-4 text-slate-400 group-hover:text-indigo-400" />
                                    </div>
                                    <div>
                                      <p className="text-xs font-bold text-white line-clamp-1">{file.name}</p>
                                      <p className="text-[10px] text-slate-500">{(file.size / (1024 * 1024)).toFixed(2)} MB • {file.type}</p>
                                    </div>
                                  </div>
                                  <a 
                                    href={file.url} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="p-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-all shadow-lg shadow-indigo-900/20"
                                    title="Download para Análise"
                                  >
                                    <Download className="w-4 h-4" />
                                  </a>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="p-8 text-center bg-slate-900/50 rounded-2xl border border-dashed border-slate-700">
                          <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-3 opacity-50" />
                          <p className="text-sm text-slate-500">Nenhum ficheiro anexado a este produto.</p>
                        </div>
                      )}
                    </div>

                    {selectedProductForDetails.status === 'pending' && (
                      <div className="pt-6 border-t border-slate-700 flex gap-4">
                        <button 
                          onClick={async () => {
                            const { doc, updateDoc } = await import('firebase/firestore');
                            const { db } = await import('../firebase');
                            await updateDoc(doc(db, 'products', selectedProductForDetails.id), { status: 'approved' });
                            setAllProducts(prev => prev.map(prod => prod.id === selectedProductForDetails.id ? { ...prod, status: 'approved' } : prod));
                            logActivity('Produto Aprovado', `Produto: ${selectedProductForDetails.title}`, 'moderation');
                            setSelectedProductForDetails(null);
                          }}
                          className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2"
                        >
                          <Check className="w-5 h-5" /> Aprovar Produto
                        </button>
                        <button 
                          onClick={async () => {
                            const { doc, updateDoc } = await import('firebase/firestore');
                            const { db } = await import('../firebase');
                            await updateDoc(doc(db, 'products', selectedProductForDetails.id), { status: 'rejected' });
                            setAllProducts(prev => prev.map(prod => prod.id === selectedProductForDetails.id ? { ...prod, status: 'rejected' } : prod));
                            logActivity('Produto Rejeitado', `Produto: ${selectedProductForDetails.title}`, 'moderation');
                            setSelectedProductForDetails(null);
                          }}
                          className="flex-1 bg-rose-600 hover:bg-rose-700 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2"
                        >
                          <X className="w-5 h-5" /> Rejeitar
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmationModal 
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal({ ...confirmModal, isOpen: false })}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmText={confirmModal.confirmText}
        type={confirmModal.type}
        icon={confirmModal.icon}
      />
    </div>
  );
};

export default Dashboard;
