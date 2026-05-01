import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ShieldAlert, Mail, Phone, Lock, Clock } from 'lucide-react';
import { MarketplaceSettings } from '../types';

interface MaintenancePageProps {
  settings: MarketplaceSettings | null;
  onAdminLogin: () => void;
}

const MaintenancePage: React.FC<MaintenancePageProps> = ({ settings, onAdminLogin }) => {
  const [timeLeft, setTimeLeft] = useState<{ days: number, hours: number, minutes: number, seconds: number } | null>(null);

  useEffect(() => {
    if (!settings?.maintenanceCountdown) return;

    const targetDate = new Date(settings.maintenanceCountdown).getTime();

    const timer = setInterval(() => {
      const now = new Date().getTime();
      const distance = targetDate - now;

      if (distance < 0) {
        clearInterval(timer);
        setTimeLeft(null);
        return;
      }

      setTimeLeft({
        days: Math.floor(distance / (1000 * 60 * 60 * 24)),
        hours: Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((distance % (1000 * 60)) / 1000)
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [settings?.maintenanceCountdown]);

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background Decorative Elements */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-600/10 rounded-full blur-[120px]" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-2xl w-full text-center relative z-10"
      >
        {/* Logo */}
        <div className="mb-12 flex justify-center">
          {settings?.logoUrl ? (
            <img src={settings.logoUrl} loading="lazy" alt="Prime X" className="h-16 object-contain" referrerPolicy="no-referrer" />
          ) : (
            <div className="flex items-center gap-2">
              <div className="w-12 h-12 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
                <span className="text-white font-black text-2xl italic">X</span>
              </div>
              <span className="text-2xl font-black text-white tracking-tighter">PRIME X</span>
            </div>
          )}
        </div>

        {/* Icon */}
        <div className="mb-8 inline-flex p-4 bg-indigo-500/10 rounded-full border border-indigo-500/20">
          <ShieldAlert className="w-12 h-12 text-indigo-400 animate-pulse" />
        </div>

        {/* Content */}
        <h1 className="text-4xl md:text-5xl font-black text-white mb-6 tracking-tight">
          Estamos em manutenção 🚧
        </h1>
        <p className="text-slate-400 text-lg mb-12 leading-relaxed">
          {settings?.maintenanceMessage || "Estamos a melhorar a plataforma para oferecer a melhor experiência possível. Voltaremos em breve."}
        </p>

        {/* Countdown */}
        {timeLeft && (
          <div className="grid grid-cols-4 gap-4 mb-12">
            {[
              { label: 'Dias', value: timeLeft.days },
              { label: 'Horas', value: timeLeft.hours },
              { label: 'Minutos', value: timeLeft.minutes },
              { label: 'Segundos', value: timeLeft.seconds }
            ].map((item, idx) => (
              <div key={idx} className="bg-slate-900/50 border border-slate-800 rounded-2xl p-4 backdrop-blur-sm">
                <div className="text-3xl font-black text-white mb-1">{item.value.toString().padStart(2, '0')}</div>
                <div className="text-[10px] uppercase tracking-widest text-slate-500 font-bold">{item.label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
          <button 
            onClick={onAdminLogin}
            className="flex items-center justify-center gap-2 px-8 py-4 bg-white text-slate-950 font-bold rounded-2xl hover:bg-slate-100 transition-all shadow-xl shadow-white/5"
          >
            <Lock className="w-5 h-5" />
            Entrar como Administrador
          </button>
          <a 
            href={`https://wa.me/${settings?.footerLinks?.contactPhone?.replace(/\D/g, '') || '258840000000'}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 px-8 py-4 bg-slate-900 text-white font-bold rounded-2xl border border-slate-800 hover:bg-slate-800 transition-all"
          >
            Suporte via WhatsApp
          </a>
        </div>

        {/* Contact Footer */}
        <div className="flex flex-col md:flex-row items-center justify-center gap-8 text-slate-500 text-sm border-t border-slate-900 pt-8">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4" />
            <span>{settings?.footerLinks?.contactEmail || 'suporte@primex.com'}</span>
          </div>
          <div className="flex items-center gap-2">
            <Phone className="w-4 h-4" />
            <span>{settings?.footerLinks?.contactPhone || '+258 84 000 0000'}</span>
          </div>
        </div>
      </motion.div>

      {/* Footer Copyright */}
      <div className="absolute bottom-8 text-slate-600 text-xs font-medium">
        &copy; {new Date().getFullYear()} Prime X Marketplace. Todos os direitos reservados.
      </div>
    </div>
  );
};

export default MaintenancePage;
