import React, { useState, useEffect } from 'react';
import { 
  User, UserRole, Product, Order, OrderStatus, 
  PaymentDetails, PaymentStatus, ActivityLog, 
  MarketplaceSettings, VendorLevel, ProductCategory,
  PaymentMethod, AdminTask 
} from '../types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell 
} from 'recharts';
import { StarIcon, MagicIcon, SearchIcon, XIcon, CartIcon, UserIcon, ChartIcon, VerifiedBadgeIcon, CheckIcon } from '../components/Icons';
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Plus, ShieldCheck, MessageSquare, Users, Eye, ListTodo, Clock, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ProductForm from '../components/ProductForm';
import { db, handleFirestoreError, OperationType, auth } from '../firebase';
import { collection, onSnapshot, doc, updateDoc, query, orderBy, where, deleteDoc } from 'firebase/firestore';

import { formatPrice, applyRegionalPricing, convertPrice } from '../services/currencyService';
import { Currency, ProductComment, AffiliateRequest } from '../types';
import { subscribeToAllComments, updateCommentStatus, deleteComment } from '../services/commentService';
import { subscribeToAllAffiliateRequests, updateAffiliateRequestStatus } from '../services/affiliateService';
import { subscribeToAdminTasks, updateAdminTaskStatus } from '../services/adminService';
import { subscribeToAllOrders, subscribeToPendingPayments, updatePaymentStatus } from '../services/orderService';

interface AdminDashboardProps {
  user: User;
  selectedCurrency: Currency;
  userCountry: string;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ user, selectedCurrency, userCountry }) => {
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'products' | 'users' | 'payments' | 'orders' | 'reports' | 'commissions' | 'security' | 'settings' | 'moderation' | 'tasks'>('overview');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isPanelsCollapsed, setIsPanelsCollapsed] = useState(false);
  const [showNewProductModal, setShowNewProductModal] = useState(false);

  const [moderationTab, setModerationTab] = useState<'products' | 'comments' | 'affiliates'>('products');
  const [adminTasks, setAdminTasks] = useState<AdminTask[]>([]);

  // Mock Data for Admin
  const [stats] = useState({
    revenue: { day: 1250, month: 45000, year: 540000 },
    orders: 1240,
    activeUsers: 850,
    conversionRate: 3.2,
    growth: 12.5
  });

  const [insights] = useState([
    { type: 'negative', text: 'Vendas caíram 12% esta semana em relação à anterior.' },
    { type: 'positive', text: 'O vendedor "TechMaster" está com alta performance (98% aprovação).' },
    { type: 'warning', text: '3 pedidos pendentes de verificação manual há mais de 24h.' }
  ]);

  const [products, setProducts] = useState<Product[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [allComments, setAllComments] = useState<ProductComment[]>([]);
  const [allAffiliateRequests, setAllAffiliateRequests] = useState<AffiliateRequest[]>([]);
  const [allOrdersTransactions, setAllOrdersTransactions] = useState<Order[]>([]);
  const [showToast, setShowToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Auto-hide toast
  useEffect(() => {
    if (showToast) {
      const timer = setTimeout(() => setShowToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [showToast]);

  // Fetch real products
  useEffect(() => {
    if (!auth.currentUser) {
      setIsLoadingProducts(false);
      return;
    }

    const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const productsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Product[];
      setProducts(productsData);
      setIsLoadingProducts(false);
    }, (err) => {
      if (err.message.includes('Missing or insufficient permissions')) {
        console.warn("Permission denied for Admin products listener - expected if not admin yet");
        setIsLoadingProducts(false);
        return;
      }
      handleFirestoreError(err, OperationType.GET, 'products');
      setIsLoadingProducts(false);
    });

    // Subscriptions for moderation
    const unsubComments = subscribeToAllComments(setAllComments);
    const unsubAffiliates = subscribeToAllAffiliateRequests(setAllAffiliateRequests);
    const unsubTasks = subscribeToAdminTasks(setAdminTasks);
    const unsubOrders = subscribeToAllOrders(setAllOrdersTransactions);
    const unsubPendingPayments = subscribeToPendingPayments((payments) => {
      setPendingPayments(payments as PaymentDetails[]);
    });

    return () => {
      unsubscribe();
      unsubComments();
      unsubAffiliates();
      unsubTasks();
      unsubOrders();
      unsubPendingPayments();
    };
  }, []);

  const handleToggleVerify = async (productId: string, currentStatus: boolean) => {
    try {
      const productRef = doc(db, 'products', productId);
      await updateDoc(productRef, {
        verified: !currentStatus
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
    }
  };

  const handleApproveProduct = async (product: Product) => {
    try {
      const productRef = doc(db, 'products', product.id);
      await updateDoc(productRef, {
        status: 'approved'
      });

      // Notificar todos os vendedores que um novo produto foi aprovado
      await fetch('/api/notificar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'PRODUTO_APROVADO',
          data: {
            userId: product.vendorId,
            productName: product.title,
            productId: product.id
          }
        })
      });
    } catch (err) {
      console.error('Erro ao aprovar produto:', err);
    }
  };

  const handleApprovePayment = async (payment: PaymentDetails) => {
    try {
      await updatePaymentStatus(payment.id as string, payment.orderId, PaymentStatus.PAID);
      setShowToast({ message: `Pagamento ${payment.reference} aprovado!`, type: 'success' });
    } catch (err) {
      console.error('Erro ao aprovar pagamento:', err);
      setShowToast({ message: 'Erro ao aprovar pagamento.', type: 'error' });
    }
  };

  const handleRejectPayment = async (payment: PaymentDetails) => {
    const reason = prompt("Motivo da rejeição:");
    if (reason === null) return;
    
    try {
      await updatePaymentStatus(payment.id as string, payment.orderId, PaymentStatus.REJECTED);
      setShowToast({ message: `Pagamento ${payment.reference} rejeitado!`, type: 'success' });
    } catch (err) {
      console.error('Erro ao rejeitar pagamento:', err);
      setShowToast({ message: 'Erro ao rejeitar pagamento.', type: 'error' });
    }
  };

  const [users, setUsers] = useState<User[]>([
    {
      id: 'u1',
      name: 'João Silva',
      email: 'joao@email.com',
      role: UserRole.CUSTOMER,
      avatar: 'https://i.pravatar.cc/150?u=u1',
      balance: 0,
      status: 'active',
      joinedAt: '2023-01-15',
      lastActive: '2026-04-04'
    },
    {
      id: 'v1',
      name: 'TechMaster',
      email: 'tech@master.com',
      role: UserRole.VENDOR,
      avatar: 'https://i.pravatar.cc/150?u=v1',
      balance: 12500,
      status: 'active',
      vendorLevel: VendorLevel.PREMIUM,
      joinedAt: '2023-05-20',
      lastActive: '2026-04-04'
    }
  ]);

  const [orders] = useState<Order[]>([
    {
      id: 'ORD-001',
      userId: 'u1',
      userName: 'João Silva',
      items: [],
      total: 199.90,
      status: OrderStatus.PAID,
      paymentMethod: 'PayPal' as any,
      reference: 'PAY-12345',
      createdAt: '2026-04-03T14:30:00Z',
      expiresAt: '2026-04-03T15:00:00Z'
    }
  ]);

  const [logs] = useState<ActivityLog[]>([
    {
      id: 'l1',
      userId: 'admin-1',
      userName: 'Admin',
      action: 'Aprovação de Produto',
      details: 'Produto "Curso Master Python" aprovado.',
      timestamp: new Date().toISOString(),
      ipAddress: '192.168.1.1'
    }
  ]);

  const COLORS = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ef4444'];

  const [pendingPayments, setPendingPayments] = useState<PaymentDetails[]>([
    {
      orderId: 'ORD-123',
      reference: 'ORD-XJ23K9L0',
      method: PaymentMethod.MPESA,
      transactionCode: '8J23K9L0P1',
      senderPhone: '841234567',
      amountExpected: 49.99,
      score: 85,
      status: PaymentStatus.AUTO_APPROVED,
      createdAt: new Date().toISOString()
    },
    {
      orderId: 'ORD-124',
      reference: 'ORD-YJ23K9L1',
      method: PaymentMethod.EMOLA,
      transactionCode: '9J23K9L0P2',
      senderPhone: '861234567',
      amountExpected: 199.00,
      score: 65,
      status: PaymentStatus.MANUAL_REVIEW,
      createdAt: new Date().toISOString()
    }
  ]);

  const [marketplaceSettings, setMarketplaceSettings] = useState<MarketplaceSettings>({
    defaultCommissionRate: 30,
    currency: 'BRL',
    language: 'pt-BR',
    allowManualPayments: true,
    allowPaypal: true,
    maintenanceMode: false
  });

  const renderModeration = () => (
    <div className="space-y-6 animate-fade-in">
      <div className="flex gap-4 p-1 bg-slate-800 rounded-xl border border-slate-700 w-max">
        <button 
          onClick={() => setModerationTab('products')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
            moderationTab === 'products' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
          }`}
        >
          Produtos Pendentes ({products.filter(p => p.status === 'pending').length})
        </button>
        <button 
          onClick={() => setModerationTab('comments')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
            moderationTab === 'comments' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
          }`}
        >
          Comentários ({allComments.filter(c => c.status === 'pending' || c.status === 'flagged').length})
        </button>
        <button 
          onClick={() => setModerationTab('affiliates')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${
            moderationTab === 'affiliates' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'
          }`}
        >
          Afiliações ({allAffiliateRequests.filter(a => a.status === 'pending').length})
        </button>
      </div>

      {moderationTab === 'products' && (
        <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-lg">
          <table className="w-full text-left">
            <thead className="bg-slate-900/50 text-slate-400 text-[10px] uppercase font-bold tracking-widest">
              <tr>
                <th className="px-6 py-4">Produto</th>
                <th className="px-6 py-4">Vendedor</th>
                <th className="px-6 py-4">Preço</th>
                <th className="px-6 py-4">Data</th>
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700 text-sm">
              {products.filter(p => p.status === 'pending').length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500 italic">
                    Nenhum produto pendente de revisão.
                  </td>
                </tr>
              ) : (
                products.filter(p => p.status === 'pending').map(p => (
                  <tr key={p.id} className="hover:bg-slate-700/30 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <img src={p.image} loading="lazy" className="w-10 h-10 rounded-lg object-cover" alt={p.title} />
                        <div>
                          <p className="text-white font-bold">{p.title}</p>
                          <p className="text-[10px] text-slate-500">{p.category}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-300">{p.vendorName}</td>
                    <td className="px-6 py-4 text-white font-bold">
                      {formatPrice(convertPrice(applyRegionalPricing(p.price, userCountry), selectedCurrency), selectedCurrency)}
                    </td>
                    <td className="px-6 py-4 text-slate-500 text-xs">
                      {p.createdAt?.toDate ? p.createdAt.toDate().toLocaleDateString() : new Date(p.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-right space-x-3">
                      <button 
                        onClick={() => handleApproveProduct(p)}
                        className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-emerald-700 transition-colors"
                      >
                        Aprovar
                      </button>
                      <button 
                        onClick={async () => {
                          const productRef = doc(db, 'products', p.id);
                          await updateDoc(productRef, { status: 'rejected' });
                        }}
                        className="text-rose-400 hover:text-rose-300 text-xs font-bold"
                      >
                        Rejeitar
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {moderationTab === 'comments' && (
        <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-lg">
          <div className="p-6 border-b border-slate-700 bg-slate-900/20">
            <h3 className="text-white font-bold">Comentários e Avaliações</h3>
          </div>
          <div className="divide-y divide-slate-700">
            {allComments.filter(c => c.status === 'pending' || c.status === 'flagged').length === 0 ? (
              <div className="px-6 py-12 text-center text-slate-500 italic text-sm">
                Nenhum comentário pendente ou sinalizado.
              </div>
            ) : (
              allComments.filter(c => c.status === 'pending' || c.status === 'flagged').map(comment => (
                <div key={comment.id} className="p-6 hover:bg-slate-700/20 transition-colors">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex gap-4">
                      <div className="relative">
                        <img src={comment.userAvatar} loading="lazy" className="w-12 h-12 rounded-full border border-slate-600 object-cover" alt={comment.userName} />
                        <div className="absolute -bottom-1 -right-1 bg-slate-900 rounded-full p-1 border border-slate-700">
                          <MessageSquare className="w-2 h-2 text-indigo-400" />
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-white font-bold text-sm">{comment.userName}</p>
                          {comment.status === 'flagged' && (
                            <span className="bg-rose-500/10 text-rose-400 px-2 py-0.5 rounded text-[10px] font-bold border border-rose-500/20 uppercase tracking-widest">
                              Sinalizado
                            </span>
                          )}
                          {comment.status === 'pending' && (
                            <span className="bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded text-[10px] font-bold border border-amber-500/20 uppercase tracking-widest">
                              Pendente
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] text-slate-500">em</span>
                          <span className="text-[10px] text-indigo-400 font-bold bg-indigo-400/10 px-2 py-0.5 rounded border border-indigo-400/20">
                            {comment.productTitle || 'Produto não especificado'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-1.5">
                          <div className="flex items-center gap-0.5">
                            {[...Array(5)].map((_, i) => (
                              <StarIcon key={i} className={`w-2.5 h-2.5 ${i < comment.rating ? 'text-yellow-400 fill-current' : 'text-slate-600'}`} />
                            ))}
                          </div>
                          <span className="text-[10px] text-slate-500">{new Date(comment.createdAt).toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => updateCommentStatus(comment.id, 'approved')}
                        className="bg-emerald-600/10 text-emerald-400 border border-emerald-500/20 px-3 py-1.5 rounded-lg text-[10px] font-bold hover:bg-emerald-600 hover:text-white transition-all shadow-lg shadow-emerald-900/10"
                      >
                        Aprovar
                      </button>
                      <button 
                        onClick={() => updateCommentStatus(comment.id, 'rejected')}
                        className="bg-rose-600/10 text-rose-400 border border-rose-500/20 px-3 py-1.5 rounded-lg text-[10px] font-bold hover:bg-rose-600 hover:text-white transition-all shadow-lg shadow-rose-900/10"
                      >
                        Rejeitar
                      </button>
                      <button 
                        onClick={() => deleteComment(comment.id)}
                        className="bg-slate-700/50 text-slate-400 hover:bg-rose-600 hover:text-white p-1.5 rounded-lg transition-all"
                        title="Eliminar permanentemente"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-700/50 ml-16">
                    <p className="text-slate-300 text-sm italic leading-relaxed">"{comment.content}"</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {moderationTab === 'affiliates' && (
        <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-lg">
          <table className="w-full text-left">
            <thead className="bg-slate-900/50 text-slate-400 text-[10px] uppercase font-bold tracking-widest">
              <tr>
                <th className="px-6 py-4">Candidato</th>
                <th className="px-6 py-4">Produto</th>
                <th className="px-6 py-4">Plano de Promoção</th>
                <th className="px-6 py-4">Data</th>
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700 text-sm">
              {allAffiliateRequests.filter(a => a.status === 'pending').length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500 italic">
                    Nenhuma solicitação de afiliação pendente.
                  </td>
                </tr>
              ) : (
                allAffiliateRequests.filter(a => a.status === 'pending').map(req => (
                  <tr key={req.id} className="hover:bg-slate-700/30 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <img src={req.requesterProfile?.avatar || 'https://i.pravatar.cc/150'} loading="lazy" className="w-8 h-8 rounded-full border border-slate-600" alt={req.requesterName} />
                        <div>
                          <p className="text-white font-bold">{req.requesterName}</p>
                          <p className="text-[10px] text-slate-500">{req.requesterEmail}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-300 font-medium">{req.productTitle}</td>
                    <td className="px-6 py-4 text-slate-400 italic text-xs max-w-xs truncate">"{req.promotionPlan}"</td>
                    <td className="px-6 py-4 text-slate-500 text-xs">{new Date(req.createdAt).toLocaleDateString()}</td>
                    <td className="px-6 py-4 text-right space-x-3">
                      <button 
                        onClick={() => updateAffiliateRequestStatus(req.id, 'approved')}
                        className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold hover:bg-emerald-700 transition-colors"
                      >
                        Aprovar
                      </button>
                      <button 
                        onClick={() => updateAffiliateRequestStatus(req.id, 'rejected')}
                        className="text-rose-400 hover:text-rose-300 text-xs font-bold"
                      >
                        Rejeitar
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderOverview = () => (
    <div className="space-y-8 animate-fade-in">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">Painel de Controle</h2>
        <button 
          onClick={() => setIsPanelsCollapsed(!isPanelsCollapsed)}
          className="flex items-center gap-2 text-xs font-bold text-indigo-400 hover:text-indigo-300 transition-colors bg-slate-800/50 px-3 py-1.5 rounded-lg border border-slate-700/50"
        >
          {isPanelsCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          {isPanelsCollapsed ? 'Expandir Painel' : 'Recolher Painel'}
        </button>
      </div>

      {!isPanelsCollapsed && (
        <>
          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-lg">
              <p className="text-slate-400 text-xs uppercase font-bold tracking-wider">Receita Mensal</p>
              <p className="text-3xl font-bold text-white mt-2">{formatPrice(convertPrice(stats.revenue.month, selectedCurrency), selectedCurrency)}</p>
              <div className="flex items-center gap-1 mt-2 text-emerald-400 text-xs font-bold">
                <span>↑ {stats.growth}%</span>
                <span className="text-slate-500 font-normal">vs mês anterior</span>
              </div>
            </div>
            <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-lg">
              <p className="text-slate-400 text-xs uppercase font-bold tracking-wider">Pedidos Totais</p>
              <p className="text-3xl font-bold text-indigo-400 mt-2">{stats.orders}</p>
              <p className="text-xs text-slate-500 mt-2">Média de 41 pedidos/dia</p>
            </div>
            <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-lg">
              <p className="text-slate-400 text-xs uppercase font-bold tracking-wider">Usuários Ativos</p>
              <p className="text-3xl font-bold text-cyan-400 mt-2">{stats.activeUsers}</p>
              <p className="text-xs text-slate-500 mt-2">75 novos esta semana</p>
            </div>
            <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-lg">
              <p className="text-slate-400 text-xs uppercase font-bold tracking-wider">Taxa de Conversão</p>
              <p className="text-3xl font-bold text-emerald-400 mt-2">{stats.conversionRate}%</p>
              <div className="w-full bg-slate-900 h-1.5 rounded-full mt-3 overflow-hidden">
                <div className="bg-emerald-500 h-full" style={{ width: `${stats.conversionRate * 10}%` }}></div>
              </div>
            </div>
          </div>

          {/* Insights & Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 bg-slate-800 rounded-2xl border border-slate-700 p-6 shadow-lg">
              <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
                <ChartIcon className="h-5 w-5 text-indigo-500" />
                Crescimento de Vendas
              </h3>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={[
                    { name: 'Seg', sales: 400 },
                    { name: 'Ter', sales: 300 },
                    { name: 'Qua', sales: 600 },
                    { name: 'Qui', sales: 800 },
                    { name: 'Sex', sales: 500 },
                    { name: 'Sab', sales: 900 },
                    { name: 'Dom', sales: 1100 },
                  ]}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#1e293b', border: 'none', borderRadius: '12px', color: '#fff' }}
                      itemStyle={{ color: '#6366f1' }}
                    />
                    <Line type="monotone" dataKey="sales" stroke="#6366f1" strokeWidth={4} dot={{ r: 4, fill: '#6366f1' }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="space-y-6">
              <div className="bg-slate-800 rounded-2xl border border-slate-700 p-6 shadow-lg">
                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                  <MagicIcon className="h-5 w-5 text-indigo-500" />
                  Insights da IA
                </h3>
                <div className="space-y-4">
                  {insights.map((insight, idx) => (
                    <div key={idx} className={`p-3 rounded-xl border flex gap-3 ${
                      insight.type === 'negative' ? 'bg-red-500/10 border-red-500/30 text-red-400' :
                      insight.type === 'positive' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' :
                      'bg-amber-500/10 border-amber-500/30 text-amber-400'
                    }`}>
                      <div className="shrink-0 mt-1">
                        {insight.type === 'negative' ? '↓' : insight.type === 'positive' ? '↑' : '⚠'}
                      </div>
                      <p className="text-xs font-medium leading-relaxed">{insight.text}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-slate-800 rounded-2xl border border-slate-700 p-6 shadow-lg">
                <h3 className="text-lg font-bold text-white mb-4">Vendas por Categoria</h3>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Software', value: 400 },
                          { name: 'Cursos', value: 300 },
                          { name: 'Mentoria', value: 200 },
                        ]}
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {COLORS.map((color, index) => (
                          <Cell key={`cell-${index}`} fill={color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );

  const renderPayments = () => (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-lg">
        <div className="p-6 border-b border-slate-700 bg-slate-900/20 flex justify-between items-center">
          <h3 className="text-white font-bold">Validação de Pagamentos Manuais</h3>
          <div className="flex gap-2">
            <span className="bg-amber-500/10 text-amber-400 px-3 py-1 rounded-lg text-xs font-bold border border-amber-500/20">
              {pendingPayments.length} Pendentes
            </span>
          </div>
        </div>
        <table className="w-full text-left">
          <thead className="bg-slate-900/50 text-slate-400 text-[10px] uppercase font-bold tracking-widest">
            <tr>
              <th className="px-6 py-4">Referência</th>
              <th className="px-6 py-4">Método</th>
              <th className="px-6 py-4">Código / Comprovativo</th>
              <th className="px-6 py-4 text-center">Score IA</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700 text-sm">
            {pendingPayments.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-slate-500 italic">
                  Nenhum pagamento pendente no momento.
                </td>
              </tr>
            ) : (
              pendingPayments.map(p => (
                <tr key={p.orderId} className="hover:bg-slate-700/30 transition-colors">
                  <td className="px-6 py-4">
                    <p className="text-white font-bold">{p.reference}</p>
                    <p className="text-[10px] text-slate-500">{new Date(p.createdAt).toLocaleString()}</p>
                    <p className="text-[10px] text-indigo-400 font-mono mt-0.5">{p.orderId}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className="bg-slate-900 px-2 py-1 rounded text-[10px] text-slate-300 font-bold">
                      {p.method}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-1">
                      <p className="font-mono text-xs text-indigo-300">{p.transactionCode}</p>
                      {p.senderPhone && <p className="text-[10px] text-slate-500">Origem: {p.senderPhone}</p>}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-12 h-1.5 bg-slate-900 rounded-full overflow-hidden">
                        <div className={`h-full ${p.score >= 80 ? 'bg-emerald-500' : p.score >= 50 ? 'bg-amber-500' : 'bg-rose-500'}`} style={{ width: `${p.score}%` }}></div>
                      </div>
                      <span className="text-[10px] font-bold text-white">{p.score}%</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${
                      p.status === PaymentStatus.AUTO_APPROVED ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                      p.status === PaymentStatus.MANUAL_REVIEW ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                      'bg-slate-500/10 text-slate-400 border border-slate-500/20'
                    }`}>
                      {p.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <button 
                        onClick={() => handleRejectPayment(p)}
                        className="text-rose-400 hover:bg-rose-500 hover:text-white px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all border border-rose-500/20 hover:border-rose-500"
                      >
                        Rejeitar
                      </button>
                      <button 
                        onClick={() => handleApprovePayment(p)}
                        className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-[10px] font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-900/20"
                      >
                        Aprovar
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
  );

  const renderOrders = () => (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-lg">
        <div className="p-6 border-b border-slate-700 bg-slate-900/20">
          <h3 className="text-white font-bold">Histórico Geral de Pedidos</h3>
        </div>
        <table className="w-full text-left">
          <thead className="bg-slate-900/50 text-slate-400 text-[10px] uppercase font-bold tracking-widest">
            <tr>
              <th className="px-6 py-4">ID Pedido</th>
              <th className="px-6 py-4">Cliente</th>
              <th className="px-6 py-4 text-center">Itens</th>
              <th className="px-6 py-4">Total</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Data</th>
              <th className="px-6 py-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700 text-sm">
            {allOrdersTransactions.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-slate-500 italic">
                  Nenhum pedido encontrado no histórico.
                </td>
              </tr>
            ) : (
              allOrdersTransactions.map(o => (
                <tr key={o.id} className="hover:bg-slate-700/30 transition-colors">
                  <td className="px-6 py-4 text-white font-mono text-xs">{o.id}</td>
                  <td className="px-6 py-4">
                    <p className="text-slate-300 font-medium">{o.userName}</p>
                    <p className="text-[10px] text-slate-500 truncate max-w-[150px]">{o.userId}</p>
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span className="bg-slate-900 px-2 py-1 rounded text-xs text-slate-400">
                      {o.items?.length || 0}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-white font-bold">
                    {formatPrice(convertPrice(o.total, selectedCurrency), selectedCurrency)}
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      o.status === OrderStatus.PAID ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 
                      o.status === OrderStatus.PENDING ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                      o.status === OrderStatus.CANCELLED ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                      'bg-slate-500/10 text-slate-400 border border-slate-500/20'
                    }`}>
                      {o.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-500 text-xs">
                    {new Date(o.createdAt).toLocaleString('pt-MZ', {
                      day: '2-digit',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button className="text-indigo-400 hover:text-indigo-300 font-bold transition-all hover:scale-110">
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderCommissions = () => (
    <div className="space-y-6 animate-fade-in">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-800 p-8 rounded-2xl border border-slate-700 shadow-lg">
          <h3 className="text-lg font-bold text-white mb-6">Configuração de Taxas</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Comissão Padrão do Marketplace (%)</label>
              <div className="flex gap-4">
                <input 
                  type="number" 
                  value={marketplaceSettings.defaultCommissionRate}
                  onChange={(e) => setMarketplaceSettings({...marketplaceSettings, defaultCommissionRate: Number(e.target.value)})}
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                />
                <button className="bg-indigo-600 text-white px-6 py-2 rounded-xl font-bold hover:bg-indigo-700 transition-colors">Salvar</button>
              </div>
            </div>
            <p className="text-[10px] text-slate-500">Esta taxa será aplicada a todas as novas vendas por padrão.</p>
          </div>
        </div>

        <div className="bg-slate-800 p-8 rounded-2xl border border-slate-700 shadow-lg">
          <h3 className="text-lg font-bold text-white mb-6">Pagamentos a Vendedores</h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center p-4 bg-slate-900/50 rounded-xl border border-slate-700/50">
              <div>
                <p className="text-white font-bold">TechMaster</p>
                <p className="text-xs text-slate-500">Saldo: R$ 12.500,00</p>
              </div>
              <button className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-xs font-bold hover:bg-emerald-700 transition-colors">Pagar Agora</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderSettings = () => (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      <div className="bg-slate-800 p-8 rounded-2xl border border-slate-700 shadow-lg">
        <h3 className="text-lg font-bold text-white mb-6">Configurações Gerais</h3>
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-bold text-sm">Modo de Manutenção</p>
              <p className="text-xs text-slate-500">Bloqueia o acesso de clientes ao marketplace.</p>
            </div>
            <button 
              onClick={() => setMarketplaceSettings({...marketplaceSettings, maintenanceMode: !marketplaceSettings.maintenanceMode})}
              className={`w-12 h-6 rounded-full relative transition-colors ${marketplaceSettings.maintenanceMode ? 'bg-rose-500' : 'bg-slate-700'}`}
            >
              <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${marketplaceSettings.maintenanceMode ? 'right-1' : 'left-1'}`}></div>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Moeda Principal</label>
              <select className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-white outline-none">
                <option value="BRL">Real (R$)</option>
                <option value="USD">Dólar ($)</option>
                <option value="MZN">Metical (MT)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Idioma</label>
              <select className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-white outline-none">
                <option value="pt-BR">Português</option>
                <option value="en-US">English</option>
              </select>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-700">
            <h4 className="text-white font-bold text-sm mb-4">Métodos de Pagamento Ativos</h4>
            <div className="space-y-3">
              {[
                { id: 'paypal', label: 'PayPal', active: marketplaceSettings.allowPaypal },
                { id: 'manual', label: 'M-Pesa / e-Mola', active: marketplaceSettings.allowManualPayments },
              ].map(method => (
                <div key={method.id} className="flex items-center justify-between p-3 bg-slate-900/50 rounded-xl border border-slate-700/50">
                  <span className="text-sm text-slate-300">{method.label}</span>
                  <div className="w-10 h-5 bg-indigo-600 rounded-full relative">
                    <div className="absolute right-1 top-1 w-3 h-3 bg-white rounded-full"></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderProducts = () => (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-between items-center">
        <div className="relative w-96">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input 
            type="text" 
            placeholder="Buscar produtos..." 
            className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-10 pr-4 py-2 text-sm text-white focus:ring-2 focus:ring-indigo-500 outline-none"
          />
        </div>
        <div className="flex gap-2">
          <button className="bg-slate-800 text-slate-300 px-4 py-2 rounded-xl text-sm font-medium border border-slate-700 hover:bg-slate-700 transition-colors">Filtros</button>
          <button 
            onClick={() => setShowNewProductModal(true)}
            className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-indigo-700 transition-colors"
          >
            Novo Produto
          </button>
        </div>
      </div>

      <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-lg">
        <table className="w-full text-left">
          <thead className="bg-slate-900/50 text-slate-400 text-[10px] uppercase font-bold tracking-widest">
            <tr>
              <th className="px-6 py-4">Produto</th>
              <th className="px-6 py-4">Vendedor</th>
              <th className="px-6 py-4">Preço</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Estoque</th>
              <th className="px-6 py-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700 text-sm">
            {products.map(p => (
              <tr key={p.id} className="hover:bg-slate-700/30 transition-colors">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <img src={p.image} loading="lazy" className="w-10 h-10 rounded-lg object-cover" alt={p.title} />
                    <div>
                      <p className="text-white font-bold">{p.title}</p>
                      <p className="text-[10px] text-slate-500">{p.category}</p>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 text-slate-300">{p.vendorName}</td>
                <td className="px-6 py-4 text-white font-bold">
                  {formatPrice(convertPrice(applyRegionalPricing(p.price, userCountry), selectedCurrency), selectedCurrency)}
                </td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    p.status === 'approved' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                    p.status === 'pending' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                    'bg-red-500/10 text-red-400 border border-red-500/20'
                  }`}>
                    {p.status === 'approved' ? 'Aprovado' : p.status === 'pending' ? 'Pendente' : 'Rejeitado'}
                  </span>
                </td>
                <td className="px-6 py-4 text-slate-400">{p.stock}</td>
                <td className="px-6 py-4 text-right space-x-3">
                  <button 
                    onClick={() => handleToggleVerify(p.id, !!p.verified)}
                    className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-all flex items-center gap-2 ml-auto ${
                      p.verified 
                      ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20' 
                      : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-lg shadow-indigo-900/20'
                    }`}
                  >
                    {p.verified ? (
                      <>Remover Verificação</>
                    ) : (
                      <><VerifiedBadgeIcon className="h-3 w-3" /> Verificar</>
                    )}
                  </button>
                  <div className="flex items-center justify-end gap-3 mt-2">
                    <button className="text-indigo-400 hover:text-indigo-300 font-bold flex items-center gap-1 group text-xs">
                      <MagicIcon className="h-3 w-3 group-hover:animate-spin" />
                      AI Scan
                    </button>
                    <button className="text-slate-400 hover:text-white transition-colors text-xs">Editar</button>
                    <button 
                      onClick={async () => {
                        const productRef = doc(db, 'products', p.id);
                        await updateDoc(productRef, {
                          isFeatured: !p.isFeatured
                        });
                      }}
                      className={`text-xs font-bold px-2 py-1 rounded-lg transition-all flex items-center gap-1 ${
                        p.isFeatured 
                        ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/20' 
                        : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                      }`}
                    >
                      <StarIcon className={`h-3 w-3 ${p.isFeatured ? 'fill-current' : ''}`} />
                      {p.isFeatured ? 'Destaque' : 'Destacar'}
                    </button>
                    {p.status === 'pending' && (
                      <button 
                        onClick={() => handleApproveProduct(p)}
                        className="text-emerald-400 hover:text-emerald-300 font-bold text-xs"
                      >
                        Aprovar
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderUsers = () => (
    <div className="space-y-6 animate-fade-in">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-lg">
          <p className="text-slate-400 text-xs font-bold uppercase tracking-wider">Total de Usuários</p>
          <p className="text-3xl font-bold text-white mt-2">1,240</p>
        </div>
        <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-lg">
          <p className="text-slate-400 text-xs font-bold uppercase tracking-wider">Vendedores Ativos</p>
          <p className="text-3xl font-bold text-indigo-400 mt-2">85</p>
        </div>
        <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-lg">
          <p className="text-slate-400 text-xs font-bold uppercase tracking-wider">Contas Suspensas</p>
          <p className="text-3xl font-bold text-rose-500 mt-2">12</p>
        </div>
      </div>

      <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-lg">
        <table className="w-full text-left">
          <thead className="bg-slate-900/50 text-slate-400 text-[10px] uppercase font-bold tracking-widest">
            <tr>
              <th className="px-6 py-4">Usuário</th>
              <th className="px-6 py-4">Papel</th>
              <th className="px-6 py-4">Nível</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Desde</th>
              <th className="px-6 py-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700 text-sm">
            {users.map(u => (
              <tr key={u.id} className="hover:bg-slate-700/30 transition-colors">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <img src={u.avatar} loading="lazy" className="w-8 h-8 rounded-full border border-slate-600" alt={u.name} />
                    <div>
                      <p className="text-white font-bold">{u.name}</p>
                      <p className="text-[10px] text-slate-500">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${
                    u.role === UserRole.ADMIN ? 'text-rose-400' :
                    u.role === UserRole.VENDOR ? 'text-indigo-400' :
                    'text-slate-400'
                  }`}>
                    {u.role}
                  </span>
                </td>
                <td className="px-6 py-4">
                  {u.vendorLevel ? (
                    <span className="bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded text-[10px] font-bold">
                      {u.vendorLevel}
                    </span>
                  ) : '-'}
                </td>
                <td className="px-6 py-4">
                  <span className={`w-2 h-2 rounded-full inline-block mr-2 ${
                    u.status === 'active' ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}></span>
                  <span className="text-slate-300 capitalize">{u.status}</span>
                </td>
                <td className="px-6 py-4 text-slate-500 text-xs">{u.joinedAt}</td>
                <td className="px-6 py-4 text-right space-x-3">
                  <button className="text-slate-400 hover:text-white transition-colors">Ver Perfil</button>
                  <button className="text-rose-500 hover:text-rose-400 font-bold">Banir</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderSecurity = () => (
    <div className="space-y-6 animate-fade-in">
      <div className="bg-slate-800 rounded-2xl border border-slate-700 p-6 shadow-lg">
        <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
          <ChartIcon className="h-5 w-5 text-rose-500" />
          Logs de Atividade do Sistema
        </h3>
        <div className="space-y-4">
          {logs.map(log => (
            <div key={log.id} className="flex gap-4 p-4 bg-slate-900/50 rounded-xl border border-slate-700/50 hover:border-slate-600 transition-colors">
              <div className="shrink-0 w-10 h-10 bg-slate-800 rounded-full flex items-center justify-center text-slate-400">
                <UserIcon className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <div className="flex justify-between items-start">
                  <p className="text-white font-bold text-sm">{log.userName} <span className="text-slate-500 font-normal">fez</span> {log.action}</p>
                  <span className="text-[10px] text-slate-500 font-mono">{new Date(log.timestamp).toLocaleString()}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{log.details}</p>
                <p className="text-[10px] text-slate-600 mt-2 font-mono">IP: {log.ipAddress}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-lg">
          <h3 className="text-white font-bold mb-4">Controle de Permissões</h3>
          <div className="space-y-3">
            {['Administrador', 'Moderador', 'Suporte'].map(role => (
              <div key={role} className="flex justify-between items-center p-3 bg-slate-900/50 rounded-lg">
                <span className="text-sm text-slate-300">{role}</span>
                <button className="text-xs text-indigo-400 font-bold hover:underline">Configurar</button>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-lg">
          <h3 className="text-white font-bold mb-4">Segurança da Conta</h3>
          <div className="flex items-center justify-between p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
            <div>
              <p className="text-emerald-400 font-bold text-sm">Autenticação 2FA</p>
              <p className="text-xs text-emerald-500/70">Ativado para todos os administradores</p>
            </div>
            <div className="w-10 h-5 bg-emerald-500 rounded-full relative">
              <div className="absolute right-1 top-1 w-3 h-3 bg-white rounded-full"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderReports = () => (
    <div className="space-y-6 animate-fade-in">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-800 p-8 rounded-2xl border border-slate-700 shadow-lg">
          <h3 className="text-lg font-bold text-white mb-6">Relatórios de Receita</h3>
          <div className="space-y-4">
            <button className="w-full bg-slate-900 border border-slate-700 p-4 rounded-xl flex items-center justify-between hover:bg-slate-700 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-600/20 rounded-lg flex items-center justify-center text-indigo-400">
                  <ChartIcon className="h-5 w-5" />
                </div>
                <div className="text-left">
                  <p className="text-white font-bold text-sm">Vendas por Categoria</p>
                  <p className="text-[10px] text-slate-500">PDF • Gerado hoje</p>
                </div>
              </div>
              <span className="text-xs text-indigo-400 font-bold">Baixar</span>
            </button>
            <button className="w-full bg-slate-900 border border-slate-700 p-4 rounded-xl flex items-center justify-between hover:bg-slate-700 transition-colors">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-emerald-600/20 rounded-lg flex items-center justify-center text-emerald-400">
                  <ChartIcon className="h-5 w-5" />
                </div>
                <div className="text-left">
                  <p className="text-white font-bold text-sm">Performance de Vendedores</p>
                  <p className="text-[10px] text-slate-500">Excel • Gerado ontem</p>
                </div>
              </div>
              <span className="text-xs text-indigo-400 font-bold">Baixar</span>
            </button>
          </div>
        </div>

        <div className="bg-slate-800 p-8 rounded-2xl border border-slate-700 shadow-lg">
          <h3 className="text-lg font-bold text-white mb-6">Exportação Personalizada</h3>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Data Início</label>
                <input type="date" className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-white text-xs outline-none" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Data Fim</label>
                <input type="date" className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-white text-xs outline-none" />
              </div>
            </div>
            <button className="w-full bg-indigo-600 text-white py-3 rounded-xl font-bold hover:bg-indigo-700 transition-colors">Gerar Relatório Customizado</button>
          </div>
        </div>
      </div>
    </div>
  );

  const handleUpdateTaskStatus = async (taskId: string, status: AdminTask['status']) => {
    try {
      await updateAdminTaskStatus(taskId, status);
      setShowToast({ message: 'Status da tarefa atualizado!', type: 'success' });
    } catch (err) {
      console.error("Erro ao atualizar status da tarefa:", err);
      setShowToast({ message: 'Erro ao atualizar status.', type: 'error' });
    }
  };

  const renderTasks = () => (
    <div className="space-y-6 animate-fade-in relative">
      {/* Toast Notification */}
      <AnimatePresence>
        {showToast && (
          <motion.div 
            initial={{ opacity: 0, y: -20, x: '-50%' }}
            animate={{ opacity: 1, y: 20, x: '-50%' }}
            exit={{ opacity: 0, y: -20, x: '-50%' }}
            className={`fixed top-4 left-1/2 z-[100] px-6 py-3 rounded-2xl border shadow-2xl flex items-center gap-3 font-bold text-sm ${
              showToast.type === 'success' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
            }`}
          >
            {showToast.type === 'success' ? <ShieldCheck className="w-4 h-4" /> : <XIcon className="w-4 h-4" />}
            {showToast.message}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="bg-slate-800 rounded-2xl border border-slate-700 overflow-hidden shadow-xl">
        <div className="p-6 border-b border-slate-700 flex justify-between items-center">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <ListTodo className="w-5 h-5 text-indigo-500" />
            Gerenciamento de Tarefas
          </h3>
          <span className="text-xs text-slate-500">
            {adminTasks.length} tarefas totais
          </span>
        </div>
        <div className="divide-y divide-slate-700">
          {adminTasks.length === 0 ? (
            <div className="p-12 text-center text-slate-500">
              Nenhuma tarefa encontrada.
            </div>
          ) : (
            adminTasks.map((t) => (
              <div key={t.id} className="p-6 hover:bg-slate-700/30 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="flex items-center flex-wrap gap-2">
                    <h4 className="text-white font-bold">{t.title}</h4>
                    <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase ${
                      t.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400' :
                      t.status === 'in_progress' ? 'bg-blue-500/10 text-blue-400' :
                      t.status === 'rejected' ? 'bg-rose-500/10 text-rose-400' :
                      'bg-amber-500/10 text-amber-400'
                    }`}>
                      {t.status === 'pending' ? 'Pendente' : 
                       t.status === 'in_progress' ? 'Em Progresso' : 
                       t.status === 'completed' ? 'Concluído' : 'Rejeitado'}
                    </span>
                    <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase ${
                      t.priority === 'high' ? 'bg-red-500/20 text-red-400' :
                      t.priority === 'medium' ? 'bg-amber-500/20 text-amber-400' :
                      'bg-indigo-500/20 text-indigo-400'
                    }`}>
                      {t.priority}
                    </span>
                  </div>
                  <p className="text-sm text-slate-400 max-w-2xl">{t.description}</p>
                  <div className="flex flex-wrap items-center gap-4 text-[10px] text-slate-500 uppercase tracking-widest font-bold">
                    <span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> Responsável: {t.assignedToName}</span>
                    <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Criado em: {new Date(t.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                
                <div className="flex items-center gap-4">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Mudar Status</label>
                    <select 
                      value={t.status}
                      onChange={(e) => handleUpdateTaskStatus(t.id, e.target.value as any)}
                      className={`text-xs font-bold px-3 py-2 rounded-lg outline-none transition-all cursor-pointer border ${
                        t.status === 'completed' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                        t.status === 'rejected' ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' :
                        t.status === 'in_progress' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                        'bg-amber-500/10 text-amber-400 border-amber-500/20'
                      } hover:bg-slate-700`}
                    >
                      <option value="pending" className="bg-slate-800 text-amber-400">Pendente</option>
                      <option value="in_progress" className="bg-slate-800 text-blue-400">Em Progresso</option>
                      <option value="completed" className="bg-slate-800 text-emerald-400">Concluído</option>
                      <option value="rejected" className="bg-slate-800 text-rose-400">Rejeitado</option>
                    </select>
                  </div>
                  
                  <button 
                    onClick={async () => {
                      if (confirm(`Deseja eliminar a tarefa "${t.title}"?`)) {
                        await deleteDoc(doc(db, 'tasks', t.id));
                      }
                    }}
                    className="p-2 hover:bg-rose-500/10 text-rose-400 rounded-lg transition-colors mt-4"
                    title="Eliminar Tarefa"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );

  const subTabs = [
    { id: 'overview', label: 'Dashboard', icon: <ChartIcon className="h-4 w-4" /> },
    { id: 'tasks', label: 'Tarefas', icon: <ListTodo className="h-4 w-4" /> },
    { id: 'moderation', label: 'Moderação', icon: <ShieldCheck className="h-4 w-4" /> },
    { id: 'products', label: 'Produtos', icon: <CartIcon className="h-4 w-4" /> },
    { id: 'users', label: 'Usuários', icon: <UserIcon className="h-4 w-4" /> },
    { id: 'payments', label: 'Validações', icon: <ChartIcon className="h-4 w-4" /> },
    { id: 'orders', label: 'Histórico', icon: <CartIcon className="h-4 w-4" /> },
    { id: 'reports', label: 'Relatórios', icon: <ChartIcon className="h-4 w-4" /> },
    { id: 'commissions', label: 'Comissões', icon: <ChartIcon className="h-4 w-4" /> },
    { id: 'security', label: 'Segurança', icon: <ChartIcon className="h-4 w-4" /> },
    { id: 'settings', label: 'Configurações', icon: <ChartIcon className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col">
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Sidebar Navigation - Desktop */}
        <motion.div 
          animate={{ width: isSidebarCollapsed ? 80 : 256 }}
          className="hidden lg:flex bg-slate-800 border-r border-slate-700 flex-col relative"
        >
          <button 
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className="absolute -right-3 top-10 bg-indigo-600 text-white rounded-full p-1 border border-slate-700 hover:bg-indigo-700 transition-colors z-10"
          >
            {isSidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>

          <div className={`p-6 border-b border-slate-700 ${isSidebarCollapsed ? 'flex justify-center' : ''}`}>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shrink-0">
                <MagicIcon className="h-5 w-5 text-white" />
              </div>
              {!isSidebarCollapsed && "Admin Central"}
            </h2>
          </div>
          <nav className="flex-1 overflow-y-auto p-4 space-y-1">
            {subTabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id as any)}
                title={isSidebarCollapsed ? tab.label : ""}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                  activeSubTab === tab.id 
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' 
                  : 'text-slate-400 hover:bg-slate-700 hover:text-white'
                } ${isSidebarCollapsed ? 'justify-center' : ''}`}
              >
                <div className="shrink-0">{tab.icon}</div>
                {!isSidebarCollapsed && tab.label}
              </button>
            ))}
          </nav>
          <div className="p-4 border-t border-slate-700">
            <div className={`flex items-center gap-3 p-3 bg-slate-900/50 rounded-xl ${isSidebarCollapsed ? 'justify-center' : ''}`}>
              <img src={user.avatar} loading="lazy" className="w-8 h-8 rounded-full shrink-0" alt={user.name} />
              {!isSidebarCollapsed && (
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">{user.name}</p>
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest">Super Admin</p>
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* Mobile Navigation */}
        <div className="lg:hidden bg-slate-800 border-b border-slate-700 overflow-x-auto scrollbar-hide">
          <div className="flex p-2 gap-2">
            {subTabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  activeSubTab === tab.id 
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' 
                  : 'text-slate-400 hover:bg-slate-700'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-slate-900/50">
          <header className="mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h1 className="text-2xl font-bold text-white">
                {subTabs.find(t => t.id === activeSubTab)?.label}
              </h1>
              <p className="text-slate-500 text-sm">Bem-vindo de volta ao centro de comando.</p>
            </div>
            <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
              <div className="flex items-center gap-4">
                <button className="relative p-2 text-slate-400 hover:text-white transition-colors">
                  <CartIcon className="h-6 w-6" />
                  <span className="absolute top-1 right-1 w-2 h-2 bg-rose-500 rounded-full"></span>
                </button>
                <div className="h-8 w-px bg-slate-700"></div>
              </div>
              <button className="bg-slate-800 text-white px-4 py-2 rounded-xl text-sm font-bold border border-slate-700 hover:bg-slate-700 transition-colors">
                Exportar Dados
              </button>
            </div>
          </header>

          {activeSubTab === 'overview' && renderOverview()}
          {activeSubTab === 'tasks' && renderTasks()}
          {activeSubTab === 'moderation' && renderModeration()}
          {activeSubTab === 'products' && renderProducts()}
          {activeSubTab === 'users' && renderUsers()}
          {activeSubTab === 'payments' && renderPayments()}
          {activeSubTab === 'orders' && renderOrders()}
          {activeSubTab === 'commissions' && renderCommissions()}
          {activeSubTab === 'settings' && renderSettings()}
          {activeSubTab === 'security' && renderSecurity()}
          {activeSubTab === 'reports' && renderReports()}
        </div>
      </div>

      <AnimatePresence>
        {showNewProductModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowNewProductModal(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-700 flex justify-between items-center">
                <div>
                  <h3 className="text-xl font-bold text-white">Criar Novo Produto Digital</h3>
                  <p className="text-xs text-slate-500 mt-1">Preencha os detalhes para publicar na marketplace.</p>
                </div>
                <button onClick={() => setShowNewProductModal(false)} className="text-slate-400 hover:text-white p-2 hover:bg-slate-700 rounded-lg transition-colors">
                  <XIcon className="h-6 w-6" />
                </button>
              </div>
              <div className="p-6">
                <ProductForm 
                  onSuccess={() => {
                    setShowNewProductModal(false);
                    // In a real app, we would refresh the products list here
                    alert("Produto publicado com sucesso!");
                  }} 
                  onCancel={() => setShowNewProductModal(false)} 
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminDashboard;
