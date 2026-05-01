import React from 'react';
import { Product, User, UserRole, Currency } from '../types';
import { StarIcon, HeartIcon, VerifiedBadgeIcon } from '../components/Icons';
import { PayPalButtons } from "@paypal/react-paypal-js";
import { Share2, Copy, Mail, Send } from 'lucide-react';
import { formatPrice, convertPrice, applyRegionalPricing } from '../services/currencyService';
import { submitAffiliateRequest, checkExistingRequest } from '../services/affiliateService';
import CommentSection from '../components/CommentSection';

interface ProductDetailsProps {
  product: Product;
  user: User | null;
  onBack: () => void;
  onAddToCart: (product: Product) => void;
  onUpdateProduct: (product: Product) => void;
  isWishlisted?: boolean;
  onToggleWishlist?: (e: React.MouseEvent, product: Product) => void;
  currency: Currency;
  userCountry: string;
}

const ProductDetails: React.FC<ProductDetailsProps> = ({ 
  product, 
  user, 
  onBack, 
  onAddToCart, 
  onUpdateProduct,
  isWishlisted = false,
  onToggleWishlist,
  currency,
  userCountry
}) => {
  const [isAffiliate, setIsAffiliate] = React.useState(false);
  const [showAffiliateSuccess, setShowAffiliateSuccess] = React.useState(false);
  const [customAffiliateRate, setCustomAffiliateRate] = React.useState(product.affiliateCommissionRate || 10);
  const [isSaving, setIsSaving] = React.useState(false);
  const [showShareMenu, setShowShareMenu] = React.useState(false);
  const [affiliateRequest, setAffiliateRequest] = React.useState<any>(null);
  const [promotionPlan, setPromotionPlan] = React.useState('');
  const [isSubmittingRequest, setIsSubmittingRequest] = React.useState(false);
  const [showRequestForm, setShowRequestForm] = React.useState(false);

  const adjustedPriceUSD = applyRegionalPricing(product.price, userCountry);
  const finalPrice = convertPrice(adjustedPriceUSD, currency);

  React.useEffect(() => {
    if (user && product) {
      checkExistingRequest(user.id, product.id).then(request => {
        if (request) {
          setAffiliateRequest(request);
          if (request.status === 'approved') {
            setIsAffiliate(true);
          }
        }
      });
    }
  }, [user, product]);

  const isVendorOwner = user?.id === product.vendorId || user?.role === UserRole.ADMIN;

  const affiliateRate = isVendorOwner ? customAffiliateRate : (product.affiliateCommissionRate || 10);
  const affiliateCommission = (adjustedPriceUSD * affiliateRate) / 100;

  const handleSaveCommission = () => {
    setIsSaving(true);
    // Simulate API call
    setTimeout(() => {
      setIsSaving(false);
      onUpdateProduct({
        ...product,
        affiliateCommissionRate: customAffiliateRate
      });
      alert("Comissão atualizada com sucesso!");
    }, 800);
  };

  const handleBecomeAffiliate = () => {
    if (!user) {
      alert("Você precisa estar logado para solicitar afiliação.");
      return;
    }
    setShowRequestForm(true);
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promotionPlan.trim()) return alert("Por favor, descreva seu plano de promoção.");
    
    setIsSubmittingRequest(true);
    try {
      await submitAffiliateRequest({
        productId: product.id,
        productTitle: product.title,
        vendorId: product.vendorId,
        requesterId: user!.id,
        requesterName: user!.name,
        requesterEmail: user!.email,
        requesterProfile: {
          avatar: user!.avatar,
          phone: user!.phone,
          location: user!.location ? `${user!.location.city || ''}, ${user!.location.country || ''}` : undefined,
          joinedAt: user!.joinedAt,
          vendorLevel: user!.vendorLevel,
          isProfileComplete: user!.isProfileComplete
        },
        promotionPlan: promotionPlan
      });
      
      const newRequest = await checkExistingRequest(user!.id, product.id);
      setAffiliateRequest(newRequest);
      setShowRequestForm(false);
      alert("Solicitação enviada com sucesso! O vendedor analisará seu pedido.");
    } catch (err) {
      alert("Erro ao enviar solicitação.");
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  const handleShare = async () => {
    const shareData = {
      title: product.title,
      text: `Confira este produto no Prime X: ${product.title}`,
      url: window.location.href,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        console.log('Error sharing:', err);
      }
    } else {
      setShowShareMenu(!showShareMenu);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(window.location.href);
    alert("Link copiado para a área de transferência!");
    setShowShareMenu(false);
  };

  const shareByEmail = () => {
    const subject = encodeURIComponent(`Confira este produto: ${product.title}`);
    const body = encodeURIComponent(`Olá,\n\nVeja este produto incrível que encontrei no Prime X Marketplace: ${product.title}\n\nLink: ${window.location.href}`);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
    setShowShareMenu(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <button onClick={onBack} className="text-slate-400 hover:text-white mb-6 flex items-center gap-2">
        ← Voltar para a loja
      </button>

      <div className={`bg-slate-800 rounded-2xl overflow-hidden border shadow-2xl ${product.verified ? 'border-indigo-500/30 ring-1 ring-indigo-500/10' : 'border-slate-700'}`}>
        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Image Side */}
          <div className="h-96 md:h-full bg-slate-900 relative">
             <img src={product.image} alt={product.title} loading="lazy" className="w-full h-full object-cover" />
             <div className="absolute inset-0 bg-gradient-to-t from-slate-900 to-transparent opacity-60"></div>
             {product.verified && (
               <div className="absolute top-6 left-6 bg-indigo-600 text-white px-4 py-2 rounded-full shadow-xl flex items-center gap-2 animate-fade-in border border-indigo-400/30">
                 <VerifiedBadgeIcon className="h-5 w-5" />
                 <span className="text-sm font-bold tracking-tight">Produto Verificado</span>
               </div>
             )}
          </div>

          {/* Info Side */}
          <div className="p-8 md:p-12 flex flex-col justify-center">
            <div className="mb-4 flex items-center gap-3">
               <span className="bg-indigo-500/20 text-indigo-300 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                 {product.category}
               </span>
               {product.verified && (
                 <div className="flex items-center gap-1.5 text-indigo-400 bg-indigo-400/10 px-3 py-1 rounded-full border border-indigo-400/20 group relative cursor-help">
                   <VerifiedBadgeIcon className="h-4 w-4" />
                   <span className="text-[10px] font-bold uppercase tracking-widest">Verificado</span>
                   
                   {/* Tooltip */}
                   <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 bg-slate-900 text-white text-[10px] p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none shadow-xl border border-slate-700 z-10 text-center">
                     Este produto foi verificado manualmente pela nossa equipe de qualidade.
                     <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-slate-900"></div>
                   </div>
                 </div>
               )}
            </div>
            
            <div className="flex items-center gap-2 mb-4">
              <h1 className="text-3xl md:text-4xl font-bold text-white tracking-tight">{product.title}</h1>
              {product.verified && (
                <VerifiedBadgeIcon className="h-6 w-6 text-indigo-500 flex-shrink-0" />
              )}
            </div>
            
            <div className="flex items-center gap-4 mb-6">
                <div className="flex items-center text-yellow-400">
                    {[1,2,3,4,5].map(i => (
                        <StarIcon key={i} className="h-5 w-5" filled={i <= Math.round(product.rating)} />
                    ))}
                </div>
                <span className="text-slate-400 text-sm">{product.sales} Vendas</span>
            </div>

            <p className="text-slate-300 text-lg leading-relaxed mb-8">
                {product.description}
            </p>

            <div className="flex items-center justify-between mb-8 p-4 bg-slate-700/30 rounded-lg border border-slate-600">
                <div className="text-slate-400">
                    <span className="block text-xs uppercase">Vendedor</span>
                    <span className="font-semibold text-white">{product.vendorName}</span>
                </div>
                <div className="text-right">
                    <span className="block text-xs uppercase text-slate-400">Preço</span>
                    <span className="text-3xl font-bold text-white">{formatPrice(finalPrice, currency)}</span>
                </div>
            </div>

            <div className="space-y-4">
                <div className="flex gap-3">
                    <button 
                        onClick={() => onAddToCart(product)}
                        className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-indigo-900/20 flex items-center justify-center gap-2"
                    >
                        Adicionar ao Carrinho
                    </button>
                    <div className="relative">
                      <button 
                          onClick={handleShare}
                          className="h-full px-4 rounded-xl border bg-slate-700/30 border-slate-600 text-slate-400 hover:text-white hover:border-slate-500 transition-all flex items-center justify-center"
                          title="Compartilhar Produto"
                      >
                          <Share2 className="h-6 w-6" />
                      </button>
                      
                      {showShareMenu && (
                        <div className="absolute bottom-full right-0 mb-2 w-48 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden z-20 animate-fade-in">
                          <button 
                            onClick={copyToClipboard}
                            className="w-full flex items-center gap-3 px-4 py-3 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors text-sm"
                          >
                            <Copy className="h-4 w-4" />
                            Copiar Link
                          </button>
                          <button 
                            onClick={shareByEmail}
                            className="w-full flex items-center gap-3 px-4 py-3 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors text-sm"
                          >
                            <Mail className="h-4 w-4" />
                            Enviar por Email
                          </button>
                        </div>
                      )}
                    </div>
                    <button 
                        onClick={(e) => onToggleWishlist?.(e, product)}
                        className={`px-4 rounded-xl border transition-all flex items-center justify-center ${
                            isWishlisted 
                            ? 'bg-rose-500/10 border-rose-500 text-rose-500' 
                            : 'bg-slate-700/30 border-slate-600 text-slate-400 hover:text-white hover:border-slate-500'
                        }`}
                        title={isWishlisted ? "Remover da Lista de Desejos" : "Adicionar à Lista de Desejos"}
                    >
                        <HeartIcon className="h-6 w-6" filled={isWishlisted} />
                    </button>
                </div>
                <div className="relative z-0">
                    <PayPalButtons 
                        style={{ layout: "horizontal", color: "blue", shape: "rect", label: "buynow" }}
                        createOrder={(data, actions) => {
                            return actions.order.create({
                                intent: "CAPTURE",
                                purchase_units: [
                                    {
                                        amount: {
                                            currency_code: "USD",
                                            value: adjustedPriceUSD.toFixed(2),
                                        },
                                        description: `Compra direta no Prime X Marketplace - ${product.title}`,
                                    },
                                ],
                            });
                        }}
                        onApprove={async (data, actions) => {
                            if (actions.order) {
                                const details = await actions.order.capture();
                                console.log("Direct PayPal Payment Success:", details);
                                alert("Pagamento realizado com sucesso! Você receberá o acesso por email.");
                            }
                        }}
                    />
                </div>
                <div className="flex items-center justify-center gap-4 text-xs text-slate-500">
                    <span>100% Seguro</span>
                    <span>•</span>
                    <span>Acesso Imediato</span>
                    <span>•</span>
                    <span>Garantia de Devolução</span>
                </div>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-700">
                <h4 className="text-sm font-semibold text-white mb-2">Programa de Afiliados</h4>
                
                {isVendorOwner ? (
                    <div className="bg-indigo-900/20 p-4 rounded-xl border border-indigo-500/30">
                        <p className="text-xs text-indigo-300 mb-4 font-medium">
                            Você é o vendedor deste produto. Defina a comissão para seus afiliados:
                        </p>
                        <div className="flex gap-3 items-end">
                            <div className="flex-1">
                                <label className="block text-[10px] uppercase text-slate-500 mb-1">Comissão (%)</label>
                                <input 
                                    type="number" 
                                    value={customAffiliateRate}
                                    onChange={(e) => setCustomAffiliateRate(Number(e.target.value))}
                                    className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                                />
                            </div>
                            <button 
                                onClick={handleSaveCommission}
                                disabled={isSaving}
                                className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2.5 rounded-lg transition-all disabled:opacity-50"
                            >
                                {isSaving ? "Salvando..." : "Salvar"}
                            </button>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-2 italic">
                            Os afiliados receberão {formatPrice(affiliateCommission, currency)} por venda.
                        </p>
                    </div>
                ) : !isAffiliate ? (
                    <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-700">
                        <p className="text-xs text-slate-400 mb-4">
                            Ganhe <span className="text-emerald-400 font-bold">{formatPrice(affiliateCommission, currency)} ({affiliateRate}%)</span> por cada venda que você indicar deste produto.
                        </p>
                        
                        {affiliateRequest ? (
                            <div className={`p-3 rounded-lg border text-xs font-medium text-center ${
                                affiliateRequest.status === 'pending' ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' :
                                'bg-rose-500/10 border-rose-500/30 text-rose-400'
                            }`}>
                                {affiliateRequest.status === 'pending' ? (
                                    'Sua solicitação está sendo analisada pelo vendedor.'
                                ) : (
                                    <>
                                        Solicitação Rejeitada.
                                        {affiliateRequest.rejectionReason && (
                                            <p className="mt-1 text-[10px] opacity-80">Motivo: {affiliateRequest.rejectionReason}</p>
                                        )}
                                    </>
                                )}
                            </div>
                        ) : showRequestForm ? (
                            <form onSubmit={handleSubmitRequest} className="space-y-3 animate-fade-in">
                                <div>
                                    <label className="block text-[10px] uppercase text-slate-500 mb-1">Como você pretende promover este produto?</label>
                                    <textarea 
                                        value={promotionPlan}
                                        onChange={(e) => setPromotionPlan(e.target.value)}
                                        placeholder="Ex: Redes sociais, blog, tráfego pago..."
                                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:ring-2 focus:ring-indigo-500 outline-none min-h-[80px]"
                                        required
                                    />
                                </div>
                                <div className="flex gap-2">
                                    <button 
                                        type="button"
                                        onClick={() => setShowRequestForm(false)}
                                        className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold py-2 rounded-lg transition-all"
                                    >
                                        Cancelar
                                    </button>
                                    <button 
                                        type="submit"
                                        disabled={isSubmittingRequest}
                                        className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-2 rounded-lg transition-all flex items-center justify-center gap-2"
                                    >
                                        {isSubmittingRequest ? 'Enviando...' : <><Send className="w-3 h-3" /> Enviar Pedido</>}
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <button 
                                onClick={handleBecomeAffiliate}
                                className="w-full bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-600/50 text-xs font-bold py-2 rounded-lg transition-all"
                            >
                                Solicitar Afiliação
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="space-y-3 animate-fade-in">
                        {showAffiliateSuccess && (
                            <div className="bg-emerald-500/20 text-emerald-400 text-[10px] font-bold py-1 px-2 rounded mb-2 text-center">
                                Registro concluído com sucesso!
                            </div>
                        )}
                        <p className="text-xs text-slate-400">
                            Você é um afiliado deste produto. Use seu link exclusivo abaixo:
                        </p>
                        <div className="flex gap-2">
                            <input 
                                type="text" 
                                readOnly 
                                value={`${window.location.origin}${window.location.pathname}?ref=${user?.id || 'u1'}`} 
                                className="bg-slate-900 border border-slate-600 rounded text-slate-400 text-xs px-3 py-2 w-full font-mono" 
                            />
                            <button 
                                onClick={() => {
                                    navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?ref=${user?.id || 'u1'}`);
                                    alert("Link copiado!");
                                }}
                                className="bg-slate-700 hover:bg-slate-600 text-white text-xs px-3 py-2 rounded shrink-0"
                            >
                                Copiar
                            </button>
                        </div>
                        <p className="text-[10px] text-slate-500 italic">Comissão: {formatPrice(affiliateCommission, currency)} por venda.</p>
                    </div>
                )}
            </div>
          </div>
        </div>

        {/* Comments Section */}
        <div className="mt-12">
          <CommentSection 
            productId={product.id} 
            productTitle={product.title}
            user={user} 
            vendorId={product.vendorId} 
          />
        </div>
      </div>
    </div>
  );
};

export default ProductDetails;
