import React, { useState } from 'react';
import { 
  signInWithPopup, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { XIcon } from './Icons';
import { UserRole } from '../types';
import { Loader2, AlertCircle } from 'lucide-react';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  autoTriggerGoogle?: boolean;
}

const LoginModal: React.FC<LoginModalProps> = ({ isOpen, onClose, autoTriggerGoogle }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string; name?: string }>({});
  const [loading, setLoading] = useState(false);
  const isInIframe = window.self !== window.top;

  const validate = () => {
    const errors: { email?: string; password?: string; name?: string } = {};
    if (!email) {
      errors.email = 'O e-mail é obrigatório';
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      errors.email = 'E-mail inválido';
    }
    
    if (!password) {
      errors.password = 'A palavra-passe é obrigatória';
    } else if (password.length < 6) {
      errors.password = 'A palavra-passe deve ter pelo menos 6 caracteres';
    }

    if (!isLogin && !name) {
      errors.name = 'O nome é obrigatório';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const syncUserToFirestore = async (user: any) => {
    const userDocRef = doc(db, 'users', user.uid);
    const userDoc = await getDoc(userDocRef);
    
    if (!userDoc.exists()) {
      await setDoc(userDocRef, {
        id: user.uid,
        name: user.displayName || 'Utilizador',
        email: user.email || '',
        avatar: user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || 'U')}&background=random`,
        role: (user.email === 'boresdasilval@gmail.com' || user.email === 'primextechnology258@gmail.com' || user.email === 'boresdasilvaluanda258@gmail.com') ? UserRole.SUPER_ADMIN : UserRole.CUSTOMER,
        balance: 0,
        status: 'active',
        joinedAt: new Date().toISOString().split('T')[0],
        lastActive: new Date().toISOString().split('T')[0],
        isProfileComplete: false,
        verificationStatus: {
          email: user.emailVerified || false,
          phone: false,
          payment: false,
          kyc: false
        }
      });
    } else {
      await setDoc(userDocRef, {
        lastActive: new Date().toISOString().split('T')[0]
      }, { merge: true });
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setSuccessMessage(null);
    setFieldErrors({});
    setLoading(true);

    try {
      const result = await signInWithPopup(auth, googleProvider);
      await syncUserToFirestore(result.user);
      onClose();
    } catch (err: any) {
      console.error("Google Login Error:", err);
      if (err.code === 'auth/popup-blocked') {
        setError("O popup foi bloqueado pelo navegador. Por favor, permita popups para este site ou use o botão 'Abrir em Nova Aba' abaixo.");
      } else if (err.code === 'auth/popup-closed-by-user') {
        setError("O login foi cancelado. Se você estiver no celular ou dentro de um iframe, tente abrir o site em uma nova aba.");
      } else if (err.code === 'auth/network-request-failed') {
        setError("Erro de rede: Isso geralmente é causado por bloqueadores de anúncios (Ad-blockers) ou restrições de cookies de terceiros.");
      } else {
        setError(`Erro: ${err.message || "Ocorreu um erro ao entrar com o Google."}`);
      }
    } finally {
      setLoading(false);
    }
  };

  // Auto-trigger Google login if requested
  React.useEffect(() => {
    if (isOpen && autoTriggerGoogle && !loading && !error) {
      handleGoogleLogin();
    }
  }, [isOpen, autoTriggerGoogle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setError(null);
    setSuccessMessage(null);
    try {
      if (isLogin) {
        const result = await signInWithEmailAndPassword(auth, email, password);
        await syncUserToFirestore(result.user);
      } else {
        const result = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(result.user, { displayName: name });
        await sendEmailVerification(result.user);
        await syncUserToFirestore(result.user);
        setSuccessMessage("Conta criada! Enviámos um e-mail de verificação para o seu endereço. Por favor, verifique a sua caixa de entrada.");
        setIsLogin(true);
        setLoading(false);
        return;
      }
      onClose();
    } catch (err: any) {
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError('E-mail ou senha incorretos.');
      } else if (err.code === 'auth/email-already-in-use') {
        setError('Este e-mail já está em uso.');
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-slate-800 w-full max-w-md rounded-2xl border border-slate-700 shadow-2xl overflow-hidden animate-scale-in">
        <div className="p-6 border-b border-slate-700 flex justify-between items-center bg-slate-900/50">
          <h2 className="text-xl font-bold text-white">
            {isLogin ? 'Bem-vindo de volta' : 'Criar a sua conta'}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
            <XIcon className="h-6 w-6" />
          </button>
        </div>

        <div className="p-8 space-y-6">
          {error && (
            <div className="space-y-3">
              <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-4 rounded-xl text-sm font-medium leading-relaxed flex items-start gap-3">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              {error.includes('popup-closed-by-user') && (
                <div className="bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 p-4 rounded-xl text-xs leading-relaxed">
                  <p className="font-bold mb-1">Por que isso acontece?</p>
                  <p>O ambiente de preview (iframe) e navegadores móveis costumam restringir popups de autenticação por segurança.</p>
                  <p className="mt-2 font-bold mb-1">Como resolver:</p>
                  <ul className="list-disc ml-4 space-y-1">
                    <li>Use o ícone <strong>"Abrir em nova aba"</strong> no canto superior direito do preview.</li>
                    <li>Certifique-se de que <strong>cookies de terceiros</strong> estão permitidos.</li>
                    <li>Tente usar o <strong>login por e-mail</strong> abaixo se o Google continuar falhando.</li>
                  </ul>
                </div>
              )}
            </div>
          )}

          {successMessage && (
            <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-4 rounded-xl text-sm font-medium leading-relaxed flex items-start gap-3">
              <Loader2 className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {!isLogin && (
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Nome Completo</label>
                <input 
                  type="text" 
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (fieldErrors.name) setFieldErrors({ ...fieldErrors, name: undefined });
                  }}
                  className={`w-full bg-slate-900 border ${fieldErrors.name ? 'border-rose-500 ring-1 ring-rose-500' : 'border-slate-700'} rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all`}
                  placeholder="O seu nome"
                />
                {fieldErrors.name && <p className="text-rose-500 text-[10px] font-bold mt-1 uppercase tracking-wider">{fieldErrors.name}</p>}
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">E-mail</label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors({ ...fieldErrors, email: undefined });
                }}
                className={`w-full bg-slate-900 border ${fieldErrors.email ? 'border-rose-500 ring-1 ring-rose-500' : 'border-slate-700'} rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all`}
                placeholder="o-seu@email.com"
              />
              {fieldErrors.email && <p className="text-rose-500 text-[10px] font-bold mt-1 uppercase tracking-wider">{fieldErrors.email}</p>}
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Palavra-passe</label>
              <input 
                type="password" 
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors({ ...fieldErrors, password: undefined });
                }}
                className={`w-full bg-slate-900 border ${fieldErrors.password ? 'border-rose-500 ring-1 ring-rose-500' : 'border-slate-700'} rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all`}
                placeholder="••••••••"
              />
              {fieldErrors.password && <p className="text-rose-500 text-[10px] font-bold mt-1 uppercase tracking-wider">{fieldErrors.password}</p>}
            </div>

            <button 
              type="submit" 
              disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-indigo-900/20 active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>A processar...</span>
                </>
              ) : (
                <span>{isLogin ? 'Iniciar sessão' : 'Registar'}</span>
              )}
            </button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-700"></div>
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-slate-800 px-2 text-slate-500 font-bold">Ou continue com</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <button 
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full bg-white hover:bg-slate-100 text-slate-900 font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin text-slate-900" />
              ) : (
                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" loading="lazy" className="h-5 w-5" alt="Google" />
              )}
              Conta Google
            </button>

            {isInIframe && (
              <button 
                onClick={() => window.open(window.location.href, '_blank')}
                className="w-full bg-slate-700 hover:bg-slate-600 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-3 active:scale-95"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
                Abrir num novo separador
              </button>
            )}
          </div>

          <p className="text-center text-sm text-slate-400">
            {isLogin ? 'Não tem uma conta?' : 'Já tem uma conta?'}
            <button 
              onClick={() => {
                setIsLogin(!isLogin);
                setFieldErrors({});
                setError(null);
              }}
              className="ml-2 text-indigo-400 font-bold hover:text-indigo-300 transition-colors"
            >
              {isLogin ? 'Registe-se' : 'Inicie sessão'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginModal;
