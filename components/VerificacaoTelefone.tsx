import React, { useState } from 'react';
import { Phone, MessageCircle, CheckCircle2, Loader2, ExternalLink, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface VerificacaoTelefoneProps {
  phone: string;
  onVerified: () => void;
  onPhoneChange: (phone: string) => void;
}

export const VerificacaoTelefone: React.FC<VerificacaoTelefoneProps> = ({ 
  phone, 
  onVerified,
  onPhoneChange 
}) => {
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [whatsappLink, setWhatsappLink] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<'input' | 'verify'>('input');
  const [countryCode, setCountryCode] = useState('258');

  const countries = [
    { code: '258', name: 'Moçambique', flag: '🇲🇿' },
    { code: '244', name: 'Angola', flag: '🇦🇴' },
    { code: '351', name: 'Portugal', flag: '🇵🇹' },
    { code: '55', name: 'Brasil', flag: '🇧🇷' },
    { code: '27', name: 'África do Sul', flag: '🇿🇦' },
    { code: '1', name: 'EUA/Canadá', flag: '🇺🇸' },
    { code: '44', name: 'Reino Unido', flag: '🇬🇧' },
  ];

  const handlePhoneInputChange = (value: string) => {
    // Remove non-digits
    const cleanValue = value.replace(/\D/g, '');
    onPhoneChange(cleanValue);
  };

  const fullPhone = `${countryCode}${phone}`;

  const handleSendCode = async () => {
    if (!phone || phone.length < 7) {
      setError('Por favor, introduza um número de telemóvel válido.');
      return;
    }

    setIsSending(true);
    setError(null);

    try {
      const response = await fetch('/api/verificar/enviar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ telefone: fullPhone })
      });

      const data = await response.json();

      if (data.sucesso) {
        setWhatsappLink(data.link_whatsapp);
        setStep('verify');
      } else {
        setError(data.mensagem || 'Erro ao enviar o código.');
      }
    } catch (err) {
      setError('Erro de ligação ao servidor.');
    } finally {
      setIsSending(false);
    }
  };

  const handleOpenWhatsapp = () => {
    if (whatsappLink) {
      window.open(whatsappLink, '_blank');
    }
  };

  const handleVerifyCode = async () => {
    const code = otpCode.join('');
    if (code.length < 6) {
      setError('Por favor, introduza o código de 6 dígitos.');
      return;
    }

    setIsVerifying(true);
    setError(null);

    try {
      const response = await fetch('/api/verificar/confirmar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ telefone: fullPhone, codigo: code })
      });

      const data = await response.json();

      if (data.sucesso) {
        onVerified();
      } else {
        setError(data.mensagem || 'Código inválido.');
      }
    } catch (err) {
      setError('Erro de ligação ao servidor.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (value.length > 1) value = value[0];
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otpCode];
    newOtp[index] = value;
    setOtpCode(newOtp);

    // Auto-focus next input
    if (value && index < 5) {
      const nextInput = document.getElementById(`otp-${index + 1}`);
      nextInput?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otpCode[index] && index > 0) {
      const prevInput = document.getElementById(`otp-${index - 1}`);
      prevInput?.focus();
    }
  };

  return (
    <div className="space-y-6">
      <AnimatePresence mode="wait">
        {step === 'input' ? (
          <motion.div
            key="input-step"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="space-y-4"
          >
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Número de Telemóvel (WhatsApp)
              </label>
              <div className="flex gap-2">
                <div className="relative w-32 shrink-0">
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="w-full pl-3 pr-8 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all appearance-none bg-white text-sm"
                  >
                    {countries.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} +{c.code}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
                <div className="relative flex-1">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => handlePhoneInputChange(e.target.value)}
                    placeholder="Ex: 841234567"
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                  />
                </div>
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Selecione o país e introduza o número sem o código internacional.
              </p>
            </div>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 p-2 rounded-md border border-red-100">
                {error}
              </p>
            )}

            <button
              onClick={handleSendCode}
              disabled={isSending}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isSending ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <MessageCircle className="w-5 h-5" />
                  Receber Código
                </>
              )}
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="verify-step"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <div className="bg-blue-50 border border-blue-100 p-4 rounded-lg">
              <p className="text-sm text-blue-800 mb-3">
                Clique no botão abaixo para abrir o WhatsApp e receber o seu código.
              </p>
              <button
                onClick={handleOpenWhatsapp}
                className="w-full bg-green-600 hover:bg-green-700 text-white font-medium py-2 rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <ExternalLink className="w-5 h-5" />
                Abrir WhatsApp
              </button>
            </div>

            <div className="space-y-4">
              <label className="block text-sm font-medium text-gray-700 text-center">
                Introduza o código de 6 dígitos
              </label>
              <div className="flex justify-between gap-2">
                {otpCode.map((digit, index) => (
                  <input
                    key={index}
                    id={`otp-${index}`}
                    type="text"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(index, e)}
                    className="w-12 h-12 text-center text-xl font-bold border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none transition-all"
                  />
                ))}
              </div>
            </div>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 p-2 rounded-md border border-red-100">
                {error}
              </p>
            )}

            <div className="flex flex-col gap-3">
              <button
                onClick={handleVerifyCode}
                disabled={isVerifying}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isVerifying ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5" />
                    Confirmar Código
                  </>
                )}
              </button>
              <button
                onClick={() => setStep('input')}
                className="text-sm text-gray-500 hover:text-gray-700 font-medium"
              >
                Alterar número de telemóvel
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
