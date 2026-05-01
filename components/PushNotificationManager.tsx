import React, { useEffect, useState } from 'react';
import { getToken, onMessage } from 'firebase/messaging';
import { messaging, db, auth } from '../firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { Bell, BellOff, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export const PushNotificationManager: React.FC = () => {
  const [permission, setPermission] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const [showPrompt, setShowPrompt] = useState(false);
  const [isSupported, setIsSupported] = useState(false);

  useEffect(() => {
    // Check if messaging is supported in this browser
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator && messaging) {
      setIsSupported(true);
      
      // If permission is already granted, just refresh the token
      if (Notification.permission === 'granted') {
        requestAndSaveToken();
      } else if (Notification.permission === 'default') {
        // Show custom prompt after 5 seconds if not yet asked
        const timer = setTimeout(() => {
          setShowPrompt(true);
        }, 5000);
        return () => clearTimeout(timer);
      }
    }
  }, []);

  // Listen for foreground messages
  useEffect(() => {
    if (messaging) {
      const unsubscribe = onMessage(messaging, (payload) => {
        console.log('[PushNotificationManager] Foreground message received:', payload);
        // We can show a custom toast here if we want
        if (payload.notification) {
          // Standard browser notification if permission is granted
          new Notification(payload.notification.title || 'Prime X', {
            body: payload.notification.body,
            icon: '/logo.png'
          });
        }
      });
      return () => unsubscribe();
    }
  }, []);

  const requestAndSaveToken = async () => {
    if (!messaging || !auth.currentUser) return;

    try {
      const token = await getToken(messaging, {
        vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY
      });

      if (token) {
        console.log('[PushNotificationManager] FCM Token:', token);
        // Save token to user profile
        const userRef = doc(db, 'users', auth.currentUser.uid);
        await updateDoc(userRef, { fcmToken: token });
      } else {
        console.warn('[PushNotificationManager] No registration token available.');
      }
    } catch (error) {
      console.error('[PushNotificationManager] Error getting token:', error);
    }
  };

  const handleRequestPermission = async () => {
    if (!isSupported) return;

    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      setShowPrompt(false);

      if (result === 'granted') {
        await requestAndSaveToken();
      }
    } catch (error) {
      console.error('[PushNotificationManager] Error requesting permission:', error);
    }
  };

  if (!isSupported || permission === 'denied') return null;

  return (
    <AnimatePresence>
      {showPrompt && (
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 50 }}
          className="fixed bottom-6 right-6 z-50 max-w-sm w-full bg-white dark:bg-gray-800 rounded-xl shadow-2xl border border-blue-100 dark:border-gray-700 p-5 overflow-hidden"
        >
          <div className="flex items-start gap-4">
            <div className="p-3 bg-blue-50 dark:bg-blue-900/30 rounded-full">
              <Bell className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-gray-900 dark:text-white text-lg leading-tight">
                Fique por dentro!
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Ative as notificações para receber alertas de vendas, pagamentos e novidades em tempo real.
              </p>
              <div className="flex gap-3 mt-4">
                <button
                  onClick={handleRequestPermission}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors text-sm"
                >
                  Ativar Agora
                </button>
                <button
                  onClick={() => setShowPrompt(false)}
                  className="px-4 py-2 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-sm transition-colors"
                >
                  Depois
                </button>
              </div>
            </div>
            <button 
              onClick={() => setShowPrompt(false)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="absolute bottom-0 left-0 h-1 bg-blue-600 w-full animate-progress" />
        </motion.div>
      )}
    </AnimatePresence>
  );
};
