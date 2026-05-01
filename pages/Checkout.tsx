import React, { useState } from 'react';
import { CartItem, PaymentMethod, Order, OrderStatus, PaymentStatus, PaymentDetails, Currency, MarketplaceSettings, User } from '../types';
import ManualPayment from '../components/ManualPayment';
import { generateOrderReference } from '../services/paymentService';
import { CheckCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

import { PayPalButtons } from "@paypal/react-paypal-js";

import { formatPrice, applyRegionalPricing, convertPrice } from '../services/currencyService';

interface CheckoutProps {
  items: CartItem[];
  onComplete: (details?: PaymentDetails) => void;
  onCancel: () => void;
  currency: Currency;
  userCountry: string;
  settings?: MarketplaceSettings | null;
  user?: User | null;
}

const Checkout: React.FC<CheckoutProps> = ({ items, onComplete, onCancel, currency, userCountry, settings, user }) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentFlow, setPaymentFlow] = useState<'selection' | 'manual'>('selection');
  const [showSuccess, setShowSuccess] = useState(false);
  const [successDetails, setSuccessDetails] = useState<PaymentDetails | undefined>(undefined);
  
  const totalUSD = items.reduce((acc, item) => {
    const adjustedPrice = applyRegionalPricing(item.price, userCountry);
    return acc + adjustedPrice * item.quantity;
  }, 0);

  const totalFinal = convertPrice(totalUSD, currency);

  const [order] = useState<Order>(() => ({
    id: `ORD-${Math.random().toString(36).substr(2, 9)}`,
    userId: user?.id || 'u1',
    userName: user?.name || 'Usuário Teste',
    items,
    total: totalFinal,
    status: OrderStatus.PENDING,
    paymentMethod: PaymentMethod.PAYPAL,
    reference: generateOrderReference(),
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 30 * 60000).toISOString(),
    affiliateId: localStorage.getItem('primex_affiliate_id') || undefined
  }));

  const handleManualConfirm = async (details: PaymentDetails) => {
      setIsProcessing(true);
      
      // 1. Backend Price Validation
      try {
        await fetch('/api/checkout/validar-preco', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items,
            countryCode: userCountry,
            totalInformado: totalUSD
          })
        });
      } catch (e) {
        console.error('Price validation failed:', e);
      }

      // 2. Save Order to Firestore
      const { createOrder } = await import('../services/orderService');
      const orderId = await createOrder(order);
      const orderWithId = { ...order, id: orderId || order.id };

      // 3. Simulate backend processing
      setTimeout(async () => {
          setIsProcessing(false);
          
          // Trigger notification for payment pending
          try {
            await fetch('/api/notificar', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                event: 'PAGAMENTO_PENDENTE', // Custom event for pending
                data: {
                  userId: order.userId,
                  userName: order.userName,
                  userEmail: user?.email,
                  userPhone: user?.phone,
                  amount: totalFinal,
                  reference: details.reference,
                  productName: items[0].title + (items.length > 1 ? ` (+${items.length - 1})` : '')
                }
              })
            });
          } catch (e) {
            console.error('Error triggering pending notification:', e);
          }

          setSuccessDetails(details);
          setShowSuccess(true);
      }, 2000);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-12 animate-fade-in">
      <AnimatePresence>
        {showSuccess && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 p-8 rounded-2xl shadow-2xl max-w-md w-full text-center"
            >
              <div className="flex justify-center mb-6">
                <div className="bg-emerald-500/20 p-4 rounded-full">
                  <CheckCircle className="w-12 h-12 text-emerald-500" />
                </div>
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">Pagamento Processado!</h3>
              <p className="text-slate-400 mb-8">
                {successDetails 
                  ? "O seu pedido foi registado com sucesso e aguarda confirmação do pagamento manual."
                  : "O seu pagamento foi confirmado com sucesso. O seu pedido está a ser processado."}
              </p>
              <button 
                onClick={() => onComplete(successDetails)}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-indigo-900/20"
              >
                Continuar para os Meus Pedidos
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {paymentFlow === 'selection' ? (
        <div className="bg-slate-800 rounded-2xl border border-slate-700 shadow-2xl overflow-hidden">
            <div className="p-8 border-b border-slate-700 bg-slate-800/50">
            <h2 className="text-2xl font-bold text-white">Finalizar Pedido</h2>
            <p className="text-slate-400 text-sm">Escolha seu método de pagamento preferido.</p>
            </div>

            <div className="p-8 space-y-6">
            <div className="space-y-4">
                {items.map((item) => {
                  const adjustedItemPrice = convertPrice(applyRegionalPricing(item.price, userCountry), currency);
                  return (
                    <div key={item.id} className="flex justify-between items-center py-2 border-b border-slate-700/50">
                        <div>
                        <h4 className="text-white font-medium">{item.title}</h4>
                        <p className="text-slate-500 text-xs">{item.quantity}x {formatPrice(adjustedItemPrice, currency)}</p>
                        </div>
                        <span className="text-white font-bold">{formatPrice(adjustedItemPrice * item.quantity, currency)}</span>
                    </div>
                  );
                })}
            </div>

            <div className="bg-slate-900/50 p-6 rounded-xl border border-slate-700">
                <div className="flex justify-between items-center text-xl font-bold text-white">
                <span>Total a Pagar</span>
                <span>{formatPrice(totalFinal, currency)}</span>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                <div className="relative z-0 group">
                    <PayPalButtons 
                        style={{ layout: "vertical", color: "blue", shape: "rect", label: "pay" }}
                        createOrder={(data, actions) => {
                            return actions.order.create({
                                intent: "CAPTURE",
                                purchase_units: [
                                    {
                                        amount: {
                                            currency_code: "USD",
                                            value: totalUSD.toFixed(2),
                                        },
                                        description: `Compra no Prime X Marketplace - Pedido ${order.reference}`,
                                    },
                                ],
                            });
                        }}
                        onApprove={async (data, actions) => {
                            if (actions.order) {
                                const details = await actions.order.capture();
                                console.log("PayPal Payment Success:", details);
                                setShowSuccess(true);
                            }
                        }}
                        onError={(err) => {
                            console.error("PayPal Error:", err);
                            alert("Ocorreu um erro ao processar o pagamento com PayPal.");
                        }}
                    />
                    {settings?.paymentMethodsConfig?.paypal?.logoUrl && (
                      <div className="mt-2 flex justify-center">
                        <img src={settings.paymentMethodsConfig.paypal.logoUrl} alt="PayPal" loading="lazy" className="h-6 object-contain" referrerPolicy="no-referrer" />
                      </div>
                    )}
                </div>
                
                {userCountry === 'MZ' ? (
                  <button 
                  onClick={() => setPaymentFlow('manual')}
                  disabled={isProcessing}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-indigo-900/20 flex flex-col items-center justify-center leading-tight h-[55px] relative overflow-hidden"
                  >
                      <div className="flex items-center gap-2">
                        {settings?.paymentMethodsConfig?.mpesa?.logoUrl && (
                          <img src={settings.paymentMethodsConfig.mpesa.logoUrl} alt="M-Pesa" loading="lazy" className="h-5 w-5 object-contain rounded" referrerPolicy="no-referrer" />
                        )}
                        {settings?.paymentMethodsConfig?.emola?.logoUrl && (
                          <img src={settings.paymentMethodsConfig.emola.logoUrl} alt="e-Mola" loading="lazy" className="h-5 w-5 object-contain rounded" referrerPolicy="no-referrer" />
                        )}
                        <div className="flex flex-col items-center">
                          <span className="text-[10px] opacity-80 font-normal uppercase tracking-wider">Pagar via</span>
                          <span className="text-sm">M-Pesa / e-Mola</span>
                        </div>
                      </div>
                  </button>
                ) : userCountry === 'BR' ? (
                  <button 
                  onClick={() => setPaymentFlow('manual')}
                  disabled={isProcessing}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-emerald-900/20 flex flex-col items-center justify-center leading-tight h-[55px]"
                  >
                      <span className="text-[10px] opacity-80 font-normal uppercase tracking-wider">Pagar via</span>
                      <span className="text-base">PIX (Manual)</span>
                  </button>
                ) : (
                  <div className="bg-slate-800/50 border border-slate-700 rounded-xl flex items-center justify-center p-4 text-slate-500 text-xs text-center italic">
                    Outros métodos de pagamento indisponíveis para sua região.
                  </div>
                )}
            </div>
            
            <button 
                onClick={onCancel}
                disabled={isProcessing}
                className="w-full text-slate-400 hover:text-white text-sm font-medium transition-colors"
            >
                Cancelar e voltar
            </button>
            </div>
        </div>
      ) : (
        <ManualPayment 
            order={order} 
            onConfirm={handleManualConfirm} 
            onCancel={() => setPaymentFlow('selection')} 
            currency={currency}
        />
      )}
    </div>
  );
};

export default Checkout;
