import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, 
  MapPin, 
  CreditCard, 
  Shield, 
  Phone, 
  CheckCircle, 
  AlertCircle, 
  Clock, 
  Upload, 
  ChevronRight, 
  ArrowLeft,
  Store,
  Briefcase,
  Users,
  Smartphone,
  Mail,
  Zap,
  MessageSquare,
  Sparkles,
  Lock,
  Loader2
} from 'lucide-react';
import { 
  User as UserType, 
  UserAccountType, 
  KYCStatus,
  UserRole
} from '../types';
import { VerificacaoTelefone } from '../components/VerificacaoTelefone';
import { auth } from '../firebase';
import { sendEmailVerification } from 'firebase/auth';

interface ProfileCompletionProps {
  user: UserType;
  onSave: (updatedUser: Partial<UserType>) => Promise<void>;
  onBack?: () => void;
}

const ProfileCompletion: React.FC<ProfileCompletionProps> = ({ user, onSave, onBack }) => {
  const [activeStep, setActiveStep] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [showToast, setShowToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [showAiAssistant, setShowAiAssistant] = useState(true);
  const [resendLoading, setResendLoading] = useState(false);

  const isEmailVerified = auth.currentUser?.emailVerified || user.verificationStatus?.email;

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setResendLoading(true);
    try {
      await sendEmailVerification(auth.currentUser);
      setShowToast({ message: 'E-mail de verificação reenviado!', type: 'success' });
    } catch (err) {
      console.error("Error resending verification email:", err);
      setShowToast({ message: 'Erro ao reenviar e-mail de verificação.', type: 'error' });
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
        // The sync logic in App.tsx will update Firestore
      } else {
        setShowToast({ message: 'O e-mail ainda não foi verificado.', type: 'error' });
      }
    } catch (err) {
      console.error("Error checking verification:", err);
    } finally {
      setResendLoading(false);
    }
  };

  // Form State
  const [profileData, setProfileData] = useState<Partial<UserType>>({
    location: user.location || { address: '', city: '', country: 'Moçambique', postalCode: '' },
    bankingData: user.bankingData || { paypalEmail: '', mpesaNumber: '', emolaNumber: '' },
    phone: user.phone || '',
    accountType: user.accountType || UserAccountType.CLIENT,
    storeData: user.storeData || { name: '', category: '', description: '' },
    verificationStatus: user.verificationStatus || { email: true, phone: false, payment: false, kyc: false }
  });

  // KYC State
  const [kycDocs, setKycDocs] = useState({
    idFront: user.kycDocuments?.idFront || null,
    idBack: user.kycDocuments?.idBack || null,
    selfie: user.kycDocuments?.selfie || null,
    proofOfAddress: user.kycDocuments?.proofOfAddress || null,
  });

  const handleFileChange = (docId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // In a real app, we would upload to Firebase Storage here
      // For now, we'll just simulate it with a local URL
      const url = URL.createObjectURL(file);
      setKycDocs(prev => ({ ...prev, [docId]: url }));
      setProfileData(prev => ({
        ...prev,
        kycDocuments: { ...prev.kycDocuments, [docId]: url }
      }));
    }
  };

  const handleVerifyMpesa = () => {
    if (!profileData.bankingData?.mpesaNumber) return setShowToast({ message: 'Introduza o número M-Pesa.', type: 'error' });
    setIsSaving(true);
    setTimeout(() => {
      setProfileData(prev => ({
        ...prev,
        bankingData: { ...prev.bankingData, mpesaVerified: true },
        verificationStatus: { ...prev.verificationStatus!, payment: true }
      }));
      setIsSaving(false);
      setShowToast({ message: 'M-Pesa verificado com sucesso!', type: 'success' });
    }, 2000);
  };

  const handleVerifyEmola = () => {
    if (!profileData.bankingData?.emolaNumber) return setShowToast({ message: 'Introduza o número e-Mola.', type: 'error' });
    setIsSaving(true);
    setTimeout(() => {
      setProfileData(prev => ({
        ...prev,
        bankingData: { ...prev.bankingData, emolaVerified: true },
        verificationStatus: { ...prev.verificationStatus!, payment: true }
      }));
      setIsSaving(false);
      setShowToast({ message: 'e-Mola verificado com sucesso!', type: 'success' });
    }, 2000);
  };

  // Calculate Progress
  const calculateProgress = () => {
    let completed = 0;
    const total = 6;

    if (profileData.location?.address && profileData.location?.city) completed++;
    if (profileData.bankingData?.mpesaNumber || profileData.bankingData?.paypalEmail) completed++;
    if (profileData.phone && profileData.verificationStatus?.phone) completed++;
    if (kycDocs.idFront && kycDocs.idBack && kycDocs.selfie) completed++;
    if (profileData.accountType) completed++;
    if (profileData.verificationStatus?.email) completed++;

    return Math.round((completed / total) * 100);
  };

  const progress = calculateProgress();

  const handleSave = async () => {
    // Validate PayPal Email if provided
    if (profileData.bankingData?.paypalEmail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(profileData.bankingData.paypalEmail)) {
        setShowToast({ message: "Por favor, insira um e-mail PayPal válido.", type: 'error' });
        return;
      }
    }

    console.log("Starting profile save...", profileData);
    setIsSaving(true);
    try {
      const finalProgress = calculateProgress();
      console.log("Calculated progress:", finalProgress);
      
      await onSave({
        ...profileData,
        isProfileComplete: finalProgress === 100
      });

      // Se o perfil foi completado agora, disparar notificação de boas-vindas
      if (finalProgress === 100 && !user.isProfileComplete) {
        try {
          await fetch('/api/notificar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              event: 'USUARIO_REGISTADO',
              data: {
                userId: user.id,
                userName: user.name,
                userEmail: user.email,
                userPhone: profileData.phone,
                fcmToken: user.fcmToken
              }
            })
          });
        } catch (e) {
          console.error('Erro ao disparar notificação de boas-vindas:', e);
        }
      }
      
      setShowToast({ message: 'Perfil atualizado com sucesso!', type: 'success' });
      console.log("Profile saved successfully. Redirecting in 1s...");
      
      // Redirect after a short delay to show the success message
      setTimeout(() => {
        if (onBack) {
          console.log("Executing onBack redirect to dashboard");
          onBack();
        } else {
          console.warn("onBack prop is missing in ProfileCompletion");
        }
      }, 1000);
    } catch (error) {
      console.error("Error in ProfileCompletion handleSave:", error);
      setShowToast({ message: 'Erro ao atualizar o perfil. Verifique a sua ligação.', type: 'error' });
    } finally {
      setIsSaving(false);
      setTimeout(() => setShowToast(null), 3000);
    }
  };

  const steps = [
    { id: 'status', title: 'Estado', icon: Shield },
    { id: 'location', title: 'Localização', icon: MapPin },
    { id: 'payments', title: 'Pagamentos', icon: CreditCard },
    { id: 'contact', title: 'Contacto', icon: Phone },
    { id: 'kyc', title: 'Documentos', icon: Lock },
    { id: 'account', title: 'Tipo de Conta', icon: User },
  ];

  const aiSuggestions = [
    { condition: !profileData.phone, message: 'Verifique o seu número de telemóvel para aumentar a segurança.' },
    { condition: !profileData.bankingData?.mpesaNumber && !profileData.bankingData?.paypalEmail, message: 'Adicione um método de recebimento para começar a vender.' },
    { condition: user.kycStatus === KYCStatus.NOT_SUBMITTED, message: 'Envie os seus documentos KYC para desbloquear limites maiores.' },
    { condition: progress < 100, message: 'Complete o seu perfil para ganhar o selo de conta verificada.' },
  ].filter(s => s.condition);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 p-4 md:p-8 font-sans">
      {/* Toast */}
      <AnimatePresence>
        {showToast && (
          <motion.div 
            initial={{ opacity: 0, y: -50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -50 }}
            className={`fixed top-8 left-1/2 -translate-x-1/2 z-50 px-6 py-3 rounded-full shadow-2xl flex items-center gap-2 ${
              showToast.type === 'success' ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
            }`}
          >
            {showToast.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <span className="font-medium">{showToast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <header className="mb-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            {onBack && (
              <button onClick={onBack} className="p-2 hover:bg-slate-900 rounded-full transition-colors">
                <ArrowLeft className="w-6 h-6" />
              </button>
            )}
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                Completar Perfil
              </h1>
              <p className="text-slate-400 mt-1">Complete o seu perfil para desbloquear todas as funcionalidades do Prime X.</p>
            </div>
          </div>

          <div className="bg-slate-900/50 p-4 rounded-2xl border border-slate-800 flex items-center gap-6 min-w-[300px]">
            <div className="flex-1">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-slate-400">Progresso do Perfil</span>
                <span className="font-bold text-indigo-400">{progress}%</span>
              </div>
              <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  className="h-full bg-gradient-to-r from-indigo-500 to-purple-500"
                />
              </div>
            </div>
            <button 
              onClick={handleSave}
              className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2 rounded-xl font-bold transition-all shadow-lg shadow-indigo-900/20"
            >
              Completar agora
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Sidebar Navigation */}
          <nav className="lg:col-span-3 flex lg:flex-col overflow-x-auto lg:overflow-x-visible gap-2 pb-2 lg:pb-0 scrollbar-hide">
            {steps.map((step, index) => (
              <button
                key={step.id}
                onClick={() => setActiveStep(index)}
                className={`flex-shrink-0 lg:w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                  activeStep === index 
                    ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20' 
                    : 'text-slate-400 hover:bg-slate-900 border border-transparent'
                }`}
              >
                <step.icon className="w-5 h-5 shrink-0" />
                <span className="font-medium whitespace-nowrap">{step.title}</span>
                {activeStep === index && <ChevronRight className="w-4 h-4 ml-auto hidden lg:block" />}
              </button>
            ))}
          </nav>

          {/* Main Content */}
          <main className="lg:col-span-6">
            <div className="bg-slate-900/40 border border-slate-800 rounded-3xl p-8 backdrop-blur-sm shadow-xl">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeStep}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                >
                  {/* Step 0: Status */}
                  {activeStep === 0 && (
                    <div className="space-y-8">
                      <div className="flex items-center justify-between">
                        <h2 className="text-2xl font-bold text-white">Estado da Conta</h2>
                        <div className={`px-4 py-1 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-2 ${
                          user.kycStatus === KYCStatus.APPROVED 
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}>
                          <div className={`w-2 h-2 rounded-full ${user.kycStatus === KYCStatus.APPROVED ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                          {user.kycStatus === KYCStatus.APPROVED ? 'Verificado' : 'Pendente'}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4">
                        {[
                          { label: 'E-mail verificado', status: isEmailVerified, icon: Mail, type: 'email' },
                          { label: 'Telemóvel verificado', status: profileData.verificationStatus?.phone, icon: Smartphone, type: 'phone' },
                          { label: 'Pagamento configurado', status: profileData.verificationStatus?.payment, icon: CreditCard, type: 'payment' },
                          { label: 'Documentação KYC', status: user.kycStatus === KYCStatus.APPROVED, icon: Shield, type: 'kyc' },
                        ].map((item, i) => (
                          <div key={i} className="flex flex-col gap-4 p-4 bg-slate-800/30 rounded-2xl border border-slate-700/30">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <div className={`p-2 rounded-lg ${item.status ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-700 text-slate-500'}`}>
                                  <item.icon className="w-5 h-5" />
                                </div>
                                <span className="font-medium">{item.label}</span>
                              </div>
                              {item.status ? (
                                <CheckCircle className="w-6 h-6 text-emerald-400" />
                              ) : (
                                <AlertCircle className="w-6 h-6 text-slate-600" />
                              )}
                            </div>
                            
                            {!item.status && item.type === 'email' && (
                              <div className="flex items-center gap-2 pl-11">
                                <button 
                                  onClick={handleResendVerification}
                                  disabled={resendLoading}
                                  className="text-xs font-bold text-indigo-400 hover:text-indigo-300 transition-colors disabled:opacity-50"
                                >
                                  {resendLoading ? 'A enviar...' : 'Reenviar link'}
                                </button>
                                <span className="text-slate-600">|</span>
                                <button 
                                  onClick={handleCheckEmailVerification}
                                  disabled={resendLoading}
                                  className="text-xs font-bold text-indigo-400 hover:text-indigo-300 transition-colors disabled:opacity-50"
                                >
                                  {resendLoading ? 'A validar...' : 'Já verifiquei'}
                                </button>
                              </div>
                            )}

                            {!item.status && item.type === 'phone' && (
                              <div className="pl-11">
                                <button 
                                  onClick={() => setActiveStep(3)}
                                  className="text-xs font-bold text-indigo-400 hover:text-indigo-300 transition-colors"
                                >
                                  Verificar agora
                                </button>
                              </div>
                            )}

                            {!item.status && item.type === 'payment' && (
                              <div className="pl-11">
                                <button 
                                  onClick={() => setActiveStep(2)}
                                  className="text-xs font-bold text-indigo-400 hover:text-indigo-300 transition-colors"
                                >
                                  Configurar agora
                                </button>
                              </div>
                            )}

                            {!item.status && item.type === 'kyc' && (
                              <div className="pl-11">
                                <button 
                                  onClick={() => setActiveStep(4)}
                                  className="text-xs font-bold text-indigo-400 hover:text-indigo-300 transition-colors"
                                >
                                  Enviar documentos
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Step 1: Location */}
                  {activeStep === 1 && (
                    <div className="space-y-6">
                      <h2 className="text-2xl font-bold text-white">Dados de Localização</h2>
                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-slate-400 mb-1">Morada Completa</label>
                          <input 
                            type="text" 
                            value={profileData.location?.address}
                            onChange={(e) => setProfileData({...profileData, location: {...profileData.location, address: e.target.value}})}
                            className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all"
                            placeholder="Rua, Número, Bairro"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-slate-400 mb-1">Cidade</label>
                            <input 
                              type="text" 
                              value={profileData.location?.city}
                              onChange={(e) => setProfileData({...profileData, location: {...profileData.location, city: e.target.value}})}
                              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all"
                              placeholder="Ex: Maputo"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-slate-400 mb-1">Código Postal</label>
                            <input 
                              type="text" 
                              value={profileData.location?.postalCode}
                              onChange={(e) => setProfileData({...profileData, location: {...profileData.location, postalCode: e.target.value}})}
                              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all"
                              placeholder="0000"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-slate-400 mb-1">País</label>
                          <select 
                            value={profileData.location?.country}
                            onChange={(e) => setProfileData({...profileData, location: {...profileData.location, country: e.target.value}})}
                            className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none transition-all appearance-none"
                          >
                            <option value="Moçambique">Moçambique</option>
                            <option value="Angola">Angola</option>
                            <option value="Portugal">Portugal</option>
                            <option value="Brasil">Brasil</option>
                            <option value="Outro">Outro</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Step 2: Payments */}
                  {activeStep === 2 && (
                    <div className="space-y-6">
                      <h2 className="text-2xl font-bold text-white">Pagamentos e Recebimentos</h2>
                      <p className="text-slate-400 text-sm">Configure como deseja receber os seus ganhos e realizar pagamentos.</p>
                      
                      <div className="space-y-4">
                        <div className="p-6 bg-slate-800/30 border border-slate-700/50 rounded-2xl space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-indigo-500/10 rounded-lg flex items-center justify-center text-indigo-400">
                                <Zap className="w-6 h-6" />
                              </div>
                              <div>
                                <h3 className="font-bold text-white">M-Pesa</h3>
                                <p className="text-xs text-slate-400">Pagamento móvel local</p>
                              </div>
                            </div>
                            {profileData.bankingData?.mpesaVerified ? (
                              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                                <CheckCircle className="w-4 h-4" /> Validado
                              </span>
                            ) : (
                              <button 
                                onClick={handleVerifyMpesa}
                                className="text-xs font-bold text-indigo-400 hover:text-indigo-300"
                              >
                                Verificar
                              </button>
                            )}
                          </div>
                          <input 
                            type="text" 
                            value={profileData.bankingData?.mpesaNumber}
                            onChange={(e) => setProfileData({...profileData, bankingData: {...profileData.bankingData, mpesaNumber: e.target.value}})}
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                            placeholder="84 / 85..."
                          />
                        </div>

                        <div className="p-6 bg-slate-800/30 border border-slate-700/50 rounded-2xl space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-orange-500/10 rounded-lg flex items-center justify-center text-orange-400">
                                <Zap className="w-6 h-6" />
                              </div>
                              <div>
                                <h3 className="font-bold text-white">e-Mola</h3>
                                <p className="text-xs text-slate-400">Pagamento móvel local</p>
                              </div>
                            </div>
                            {profileData.bankingData?.emolaVerified ? (
                              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                                <CheckCircle className="w-4 h-4" /> Validado
                              </span>
                            ) : (
                              <button 
                                onClick={handleVerifyEmola}
                                className="text-xs font-bold text-indigo-400 hover:text-indigo-300"
                              >
                                Verificar
                              </button>
                            )}
                          </div>
                          <input 
                            type="text" 
                            value={profileData.bankingData?.emolaNumber}
                            onChange={(e) => setProfileData({...profileData, bankingData: {...profileData.bankingData, emolaNumber: e.target.value}})}
                            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                            placeholder="86 / 87..."
                          />
                        </div>

                        <div className="p-6 bg-slate-800/30 border border-slate-700/50 rounded-2xl space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-blue-500/10 rounded-lg flex items-center justify-center text-blue-400">
                                <CreditCard className="w-6 h-6" />
                              </div>
                              <div>
                                <h3 className="font-bold text-white">PayPal</h3>
                                <p className="text-xs text-slate-400">Pagamentos internacionais</p>
                              </div>
                            </div>
                            <button className="text-xs font-bold text-indigo-400 hover:text-indigo-300">Conectar</button>
                          </div>
                          <input 
                            type="email" 
                            value={profileData.bankingData?.paypalEmail}
                            onChange={(e) => setProfileData({...profileData, bankingData: {...profileData.bankingData, paypalEmail: e.target.value}})}
                            className={`w-full bg-slate-900 border rounded-xl px-4 py-3 text-white focus:ring-2 focus:outline-none transition-all ${
                              profileData.bankingData?.paypalEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileData.bankingData.paypalEmail)
                              ? 'border-rose-500/50 focus:ring-rose-500/20'
                              : 'border-slate-700 focus:ring-indigo-500/20'
                            }`}
                            placeholder="seuemail@exemplo.com"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Step 3: Contact */}
                  {activeStep === 3 && (
                    <div className="space-y-6">
                      <div className="flex items-center justify-between">
                        <h2 className="text-2xl font-bold text-white">Informações de Contacto</h2>
                        {profileData.verificationStatus?.phone && (
                          <div className="flex items-center gap-2 text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full text-xs font-bold">
                            <CheckCircle className="w-3 h-3" /> Verificado
                          </div>
                        )}
                      </div>
                      
                      <div className="bg-slate-800/20 border border-slate-700/50 p-6 rounded-3xl">
                        {profileData.verificationStatus?.phone ? (
                          <div className="text-center py-8 space-y-4">
                            <div className="w-20 h-20 bg-emerald-500/10 rounded-full flex items-center justify-center text-emerald-400 mx-auto">
                              <CheckCircle className="w-10 h-10" />
                            </div>
                            <div>
                              <h3 className="text-xl font-bold text-white">Telemóvel Verificado!</h3>
                              <p className="text-slate-400 mt-1">O seu número {profileData.phone} está pronto a ser utilizado.</p>
                            </div>
                            <button 
                              onClick={() => setProfileData(prev => ({ 
                                ...prev, 
                                verificationStatus: { ...prev.verificationStatus!, phone: false } 
                              }))}
                              className="text-sm text-slate-500 hover:text-slate-300 font-medium"
                            >
                              Alterar número de telemóvel
                            </button>
                          </div>
                        ) : (
                          <VerificacaoTelefone 
                            phone={profileData.phone || ''}
                            onPhoneChange={(phone) => setProfileData(prev => ({ ...prev, phone }))}
                            onVerified={() => {
                              setProfileData(prev => ({
                                ...prev,
                                verificationStatus: { ...prev.verificationStatus!, phone: true }
                              }));
                              setShowToast({ message: 'Telemóvel verificado com sucesso!', type: 'success' });
                            }}
                          />
                        )}
                      </div>
                      
                      <div className="bg-amber-500/10 border border-amber-500/20 p-4 rounded-2xl flex gap-3">
                        <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
                        <p className="text-xs text-amber-200/80 leading-relaxed">
                          <span className="font-bold text-amber-400">Atenção:</span> A verificação do telemóvel é obrigatória para realizar compras e vendas no Prime X. O código será enviado via WhatsApp.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Step 4: KYC */}
                  {activeStep === 4 && (
                    <div className="space-y-6">
                      <div className="flex items-center justify-between">
                        <h2 className="text-2xl font-bold text-white">Documentos (KYC)</h2>
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-400 bg-slate-800 px-3 py-1 rounded-full">
                          <Clock className="w-3 h-3" />
                          {user.kycStatus === KYCStatus.PENDING ? 'Em análise' : 'A aguardar envio'}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {[
                          { id: 'idFront', label: 'Documento de Identificação (Frente)', icon: Shield },
                          { id: 'idBack', label: 'Documento de Identificação (Verso)', icon: Shield },
                          { id: 'selfie', label: 'Selfie com Documento', icon: User },
                          { id: 'proofOfAddress', label: 'Comprovativo de Morada', icon: MapPin },
                        ].map((doc) => (
                          <div 
                            key={doc.id} 
                            onClick={() => document.getElementById(`file-${doc.id}`)?.click()}
                            className={`p-4 border-2 border-dashed rounded-2xl transition-all cursor-pointer group relative overflow-hidden ${
                              kycDocs[doc.id as keyof typeof kycDocs] 
                                ? 'border-emerald-500/50 bg-emerald-500/5' 
                                : 'border-slate-700 hover:border-indigo-500/50'
                            }`}
                          >
                            <input 
                              type="file" 
                              id={`file-${doc.id}`} 
                              className="hidden" 
                              onChange={(e) => handleFileChange(doc.id, e)}
                              accept="image/*"
                            />
                            {kycDocs[doc.id as keyof typeof kycDocs] ? (
                              <div className="flex flex-col items-center text-center gap-2">
                                <div className="w-full h-24 rounded-lg overflow-hidden mb-2">
                                  <img src={kycDocs[doc.id as keyof typeof kycDocs]!} loading="lazy" alt={doc.label} className="w-full h-full object-cover" />
                                </div>
                                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                                  <CheckCircle className="w-4 h-4" /> Ficheiro selecionado
                                </span>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center text-center gap-2">
                                <div className="p-3 bg-slate-800 rounded-full text-slate-400 group-hover:text-indigo-400 group-hover:bg-indigo-500/10 transition-all">
                                  <Upload className="w-6 h-6" />
                                </div>
                                <span className="text-xs font-bold text-slate-400 group-hover:text-slate-200">{doc.label}</span>
                                <span className="text-[10px] text-slate-500">PNG, JPG até 5MB</span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Step 5: Account Type */}
                  {activeStep === 5 && (
                    <div className="space-y-8">
                      <h2 className="text-2xl font-bold text-white">Tipo de Conta</h2>
                      
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {[
                          { id: UserAccountType.CLIENT, label: 'Cliente', icon: Users, desc: 'Compre produtos digitais' },
                          { id: UserAccountType.VENDOR, label: 'Vendedor', icon: Store, desc: 'Venda os seus próprios produtos' },
                          { id: UserAccountType.AFFILIATE, label: 'Afiliado', icon: Briefcase, desc: 'Ganhe comissões recomendando' },
                        ].map((type) => (
                          <button
                            key={type.id}
                            onClick={() => setProfileData({...profileData, accountType: type.id})}
                            className={`p-6 rounded-2xl border-2 transition-all text-left space-y-3 ${
                              profileData.accountType === type.id 
                                ? 'border-indigo-500 bg-indigo-500/5 ring-4 ring-indigo-500/10' 
                                : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                            }`}
                          >
                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                              profileData.accountType === type.id ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-400'
                            }`}>
                              <type.icon className="w-6 h-6" />
                            </div>
                            <div>
                              <h3 className="font-bold text-white">{type.label}</h3>
                              <p className="text-xs text-slate-400">{type.desc}</p>
                            </div>
                          </button>
                        ))}
                      </div>

                      {profileData.accountType === UserAccountType.VENDOR && (
                        <motion.div 
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="p-8 bg-slate-900/50 border border-slate-800 rounded-3xl space-y-6"
                        >
                          <div className="flex items-center gap-3 mb-4">
                            <Store className="w-6 h-6 text-indigo-400" />
                            <h3 className="text-xl font-bold text-white">Configurações da Loja</h3>
                          </div>
                          <div className="space-y-4">
                            <div>
                              <label className="block text-sm font-medium text-slate-400 mb-1">Nome da Loja</label>
                              <input 
                                type="text" 
                                value={profileData.storeData?.name}
                                onChange={(e) => setProfileData({...profileData, storeData: {...profileData.storeData, name: e.target.value}})}
                                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                placeholder="Ex: Digital Pro Store"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-slate-400 mb-1">Categoria Principal</label>
                              <select 
                                value={profileData.storeData?.category}
                                onChange={(e) => setProfileData({...profileData, storeData: {...profileData.storeData, category: e.target.value}})}
                                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                              >
                                <option value="Software">Software</option>
                                <option value="Cursos">Cursos</option>
                                <option value="Ebooks">Ebooks</option>
                                <option value="Design">Design</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-slate-400 mb-1">Descrição da Loja</label>
                              <textarea 
                                value={profileData.storeData?.description}
                                onChange={(e) => setProfileData({...profileData, storeData: {...profileData.storeData, description: e.target.value}})}
                                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none h-32 resize-none"
                                placeholder="Conte um pouco sobre o que você vende..."
                              />
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              <div className="mt-12 pt-8 border-t border-slate-800 flex items-center justify-between">
                <button 
                  onClick={() => setActiveStep(prev => Math.max(0, prev - 1))}
                  disabled={activeStep === 0}
                  className="px-6 py-3 text-slate-400 hover:text-white disabled:opacity-30 transition-colors font-bold"
                >
                  Anterior
                </button>
                {activeStep < steps.length - 1 ? (
                  <button 
                    onClick={() => setActiveStep(prev => prev + 1)}
                    className="bg-slate-800 hover:bg-slate-700 text-white px-8 py-3 rounded-xl font-bold transition-all border border-slate-700"
                  >
                    Próximo
                  </button>
                ) : (
                  <button 
                    onClick={handleSave}
                    disabled={isSaving}
                    className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white px-10 py-3 rounded-xl font-bold transition-all shadow-xl shadow-indigo-900/40 disabled:opacity-50"
                  >
                    {isSaving ? 'A guardar...' : 'Guardar e Finalizar'}
                  </button>
                )}
              </div>
            </div>
          </main>

          {/* AI Assistant Sidebar */}
          <aside className="lg:col-span-3">
            <AnimatePresence>
              {showAiAssistant && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="bg-indigo-600/10 border border-indigo-500/20 rounded-3xl p-6 sticky top-8"
                >
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center text-white">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <span className="font-bold text-indigo-400">Prime AI</span>
                    </div>
                    <button onClick={() => setShowAiAssistant(false)} className="text-slate-500 hover:text-slate-300">
                      <ArrowLeft className="w-4 h-4 rotate-180" />
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div className="bg-slate-900/80 p-4 rounded-2xl border border-slate-800 text-sm">
                      <p className="text-slate-300 leading-relaxed">
                        Olá, <span className="text-indigo-400 font-bold">{user.name}</span>! Analisei o seu perfil e tenho algumas sugestões para si:
                      </p>
                    </div>

                    <div className="space-y-3">
                      {aiSuggestions.map((suggestion, i) => (
                        <motion.div 
                          key={i}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.1 }}
                          className="flex gap-3 p-3 bg-slate-900/40 rounded-xl border border-slate-800/50 text-xs"
                        >
                          <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                          <span className="text-slate-400">{suggestion.message}</span>
                        </motion.div>
                      ))}
                    </div>

                    <button className="w-full mt-4 py-3 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2">
                      <MessageSquare className="w-4 h-4" />
                      Falar com o Assistente
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {!showAiAssistant && (
              <button 
                onClick={() => setShowAiAssistant(true)}
                className="fixed bottom-8 right-8 w-14 h-14 bg-indigo-600 text-white rounded-full shadow-2xl flex items-center justify-center hover:scale-110 transition-all z-40"
              >
                <Sparkles className="w-6 h-6" />
              </button>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};

export default ProfileCompletion;
