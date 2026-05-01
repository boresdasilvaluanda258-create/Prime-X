import { collection, addDoc, query, where, orderBy, onSnapshot, doc, updateDoc, Timestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { Notification } from '../types';

export const createNotification = async (notification: Omit<Notification, 'id' | 'createdAt' | 'isRead'>) => {
  try {
    const docRef = await addDoc(collection(db, 'notifications'), {
      ...notification,
      isRead: false,
      createdAt: new Date().toISOString()
    });
    return docRef.id;
  } catch (error) {
    console.error('Error creating notification:', error);
    return null;
  }
};

export const listenToNotifications = (userId: string, callback: (notifications: Notification[]) => void) => {
  const q = query(
    collection(db, 'notifications'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const notifications = snapshot.docs.map(doc => ({
      ...doc.data(),
      id: doc.id
    } as Notification));
    callback(notifications);
  }, (error) => {
    if (error.message.includes('Missing or insufficient permissions')) return;
    console.error('Error listening to notifications:', error);
  });
};

export const listenToAdminNotifications = (callback: (notifications: Notification[]) => void) => {
  // Admin notifications are those where userId is 'admin' or 'super_admin' or just all if we want
  // For simplicity, let's say all notifications are visible to super admin
  const q = query(
    collection(db, 'notifications'),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const notifications = snapshot.docs.map(doc => ({
      ...doc.data(),
      id: doc.id
    } as Notification));
    callback(notifications);
  }, (error) => {
    if (error.message.includes('Missing or insufficient permissions')) return;
    console.error('Error listening to admin notifications:', error);
  });
};

export const markAsRead = async (notificationId: string) => {
  try {
    const docRef = doc(db, 'notifications', notificationId);
    await updateDoc(docRef, { isRead: true });
  } catch (error) {
    console.error('Error marking notification as read:', error);
  }
};

export const deleteNotification = async (notificationId: string) => {
  try {
    const { deleteDoc } = await import('firebase/firestore');
    await deleteDoc(doc(db, 'notifications', notificationId));
  } catch (error) {
    console.error('Error deleting notification:', error);
  }
};
