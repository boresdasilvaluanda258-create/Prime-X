import React, { useState, useEffect } from 'react';
import { PLATFORM_PAYMENT_INFO } from '../constants';
import { Order, PaymentDetails, PaymentStatus, PaymentMethod, Currency, MarketplaceSettings } from '../types';
import { validatePayment } from '../services/paymentService';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';

import { formatPrice } from '../services/currencyService';

interface ManualPaymentProps {
  order: Order;
  onConfirm: (details: PaymentDetails) => void;
  onCancel: () => void;
  currency: Currency;
}

const ManualPayment: React.FC<ManualPaymentProps> = ({ order, onConfirm, onCancel, currency }) => {
  const [step, setStep] = useState<'instructions' | 'form'>('instructions');
  const [method, setMethod] = useState<PaymentMethod>(() => {
    if (currency === Currency.BRL) return PaymentMethod.PIX;
    return PaymentMethod.MPESA;
  });
  const [transactionCode, setTransactionCode] = useState('');
  const [senderPhone, setSenderPhone] = useState('');
  const [proofImage, setProofImage] = useState<string | undefined>(undefined);
  const [timeLeft, setTimeLeft] = useState(1800); // 30 minutes in seconds
  const [settings, setSettings] = useState<MarketplaceSettings | null>(null);

  useEffect(() => {
    const fetchSettings = async () => {
      const settingsDoc = await getDoc(doc(db, 'settings', 'marketplace'));
      if (settingsDoc.exists()) {
        setSettings(settingsDoc.data() as MarketplaceSettings);
      }
    };
    fetchSettings();
  }, []);

  useEffect(() => {
    if (timeLeft <= 0) return;
    const timer = setInterval(() => setTimeLeft(prev => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProofImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = () => {
    if (!transactionCode || !senderPhone) {
        alert("Por favor, preencha todos os campos obrigatórios.");
        return;
    }

    // Simulate validation
    const validation = validatePayment(
        { method, transactionCode, senderPhone, proofImage, amountExpected: order.total },
        order,
        ['USED123'], // Mock existing codes
        ['840000000'] // Mock trusted phones
    );

    const details: PaymentDetails = {
        orderId: order.id,
        reference: order.reference,
        method,
        transactionCode,
        senderPhone,
        proofImage,
        amountExpected: order.total,
        score: validation.score,
        status: validation.status,
        createdAt: new Date().toISOString()
    };

    onConfirm(details);
  };

  const getPaymentInfo = () => {
    if (method === PaymentMethod.PIX) return (PLATFORM_PAYMENT_INFO as any).pix;
    
    if (settings?.paymentMethodsConfig) {
        if (method === PaymentMethod.MPESA && settings.paymentMethodsConfig.mpesa) {
            return {
                number: settings.paymentMethodsConfig.mpesa.number,
                name: settings.paymentMethodsConfig.mpesa.accountHolder,
                instructions: PLATFORM_PAYMENT_INFO.mpesa.instructions
            };
        }
        if (method === PaymentMethod.EMOLA && settings.paymentMethodsConfig.emola) {
            return {
                number: settings.paymentMethodsConfig.emola.number,
                name: settings.paymentMethodsConfig.emola.accountHolder,
                instructions: PLATFORM_PAYMENT_INFO.emola.instructions
            };
        }
    }

    return method === PaymentMethod.MPESA ? PLATFORM_PAYMENT_INFO.mpesa : PLATFORM_PAYMENT_INFO.emola;
  };

  const info = getPaymentInfo();

  return (
    <div className="bg-slate-800 rounded-2xl border border-slate-700 shadow-2xl overflow-hidden animate-fade-in">
      <div className="p-6 border-b border-slate-700 flex justify-between items-center bg-slate-900/30">
        <div>
            <h2 className="text-xl font-bold text-white">Pagamento Manual</h2>
            <p className="text-slate-400 text-xs">Referência: {order.reference}</p>
        </div>
        <div className={`px-3 py-1 rounded-full text-xs font-bold ${timeLeft < 300 ? 'bg-red-500/20 text-red-400' : 'bg-indigo-500/20 text-indigo-400'}`}>
            Expira em: {formatTime(timeLeft)}
        </div>
      </div>

      <div className="p-8">
        {step === 'instructions' ? (
          <div className="space-y-6">
            <div className="flex gap-4">
                {currency === Currency.MZN ? (
                  [PaymentMethod.MPESA, PaymentMethod.EMOLA].map(m => (
                      <button 
                          key={m}
                          onClick={() => setMethod(m)}
                          className={`flex-1 p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${method === m ? 'border-indigo-500 bg-indigo-500/10' : 'border-slate-700 bg-slate-900/50 hover:border-slate-600'}`}
                      >
                          <img 
                              loading="lazy"
                              src={
                                m === PaymentMethod.MPESA 
                                  ? (settings?.paymentMethodsConfig?.mpesa?.logoUrl || 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ad/M-Pesa_logo.png/640px-M-Pesa_logo.png') 
                                  : (settings?.paymentMethodsConfig?.emola?.logoUrl || 'https://www.movitel.co.mz/images/emola.png')
                              } 
                              className="h-8 object-contain" 
                              alt={m} 
                              referrerPolicy="no-referrer"
                          />
                          <span className="text-sm font-bold text-white">{m}</span>
                      </button>
                  ))
                ) : currency === Currency.BRL ? (
                  <button 
                      onClick={() => setMethod(PaymentMethod.PIX)}
                      className={`flex-1 p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 border-indigo-500 bg-indigo-500/10`}
                  >
                      <img 
                          loading="lazy"
                          src="https://upload.wikimedia.org/wikipedia/commons/thumb/a/a2/Logo_Pix.png/640px-Logo_Pix.png" 
                          className="h-8 object-contain" 
                          alt="PIX" 
                      />
                      <span className="text-sm font-bold text-white">PIX</span>
                  </button>
                ) : null}
            </div>

            <div className="bg-slate-900 p-6 rounded-xl border border-slate-700 space-y-4">
                <div className="flex justify-between items-center">
                    <span className="text-slate-400 text-sm">{method === PaymentMethod.PIX ? 'Chave PIX' : 'Número de Destino'}</span>
                    <span className="text-white font-mono font-bold text-lg">{method === PaymentMethod.PIX ? (info as any).key : info.number}</span>
                </div>
                <div className="flex justify-between items-center">
                    <span className="text-slate-400 text-sm">Titular</span>
                    <span className="text-white font-bold">{info.name}</span>
                </div>
                <div className="flex justify-between items-center">
                    <span className="text-slate-400 text-sm">Valor Total</span>
                    <span className="text-indigo-400 font-bold text-xl">{formatPrice(order.total, currency)}</span>
                </div>
                <div className="pt-4 border-t border-slate-800 text-center">
                    <p className="text-xs text-slate-500 italic">{info.instructions}</p>
                </div>
            </div>

            <div className="flex gap-4">
                <button 
                    onClick={onCancel}
                    className="flex-1 text-slate-400 hover:text-white font-medium py-3"
                >
                    Cancelar
                </button>
                <button 
                    onClick={() => setStep('form')}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition-all"
                >
                    Já fiz o pagamento
                </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1">Código da Transação</label>
                    <input 
                        type="text" 
                        value={transactionCode}
                        onChange={(e) => setTransactionCode(e.target.value.toUpperCase())}
                        className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
                        placeholder="Ex: 8J23K9L0P1"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1">Número do Remetente</label>
                    <input 
                        type="tel" 
                        value={senderPhone}
                        onChange={(e) => setSenderPhone(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-600 rounded-lg px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                        placeholder="84XXXXXXX ou 86XXXXXXX"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-slate-400 mb-1">Comprovativo (Opcional)</label>
                    <div className="relative group">
                        <input 
                            type="file" 
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        />
                        <div className="w-full bg-slate-900 border-2 border-dashed border-slate-700 rounded-lg p-6 text-center group-hover:border-indigo-500 transition-colors">
                            {proofImage ? (
                                <img src={proofImage} loading="lazy" className="h-20 mx-auto rounded" alt="proof" />
                            ) : (
                                <div className="text-slate-500">
                                    <p className="text-sm">Clique ou arraste o comprovativo</p>
                                    <p className="text-[10px] mt-1 uppercase">PNG, JPG até 5MB</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <div className="flex gap-4">
                <button 
                    onClick={() => setStep('instructions')}
                    className="flex-1 text-slate-400 hover:text-white font-medium py-3"
                >
                    Voltar
                </button>
                <button 
                    onClick={handleSubmit}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-emerald-900/20"
                >
                    Enviar Confirmação
                </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ManualPayment;
