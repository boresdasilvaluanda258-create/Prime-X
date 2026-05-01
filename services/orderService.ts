import { 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs, 
  doc, 
  updateDoc, 
  onSnapshot,
  orderBy,
  serverTimestamp,
  increment
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Order, Sale, PaymentStatus, OrderStatus } from '../types';

const ORDERS_COLLECTION = 'orders';
const SALES_COLLECTION = 'sales';
const USERS_COLLECTION = 'users';
const PAYMENTS_COLLECTION = 'payments';

export const createOrder = async (order: Omit<Order, 'id'>) => {
  try {
    const docRef = await addDoc(collection(db, ORDERS_COLLECTION), {
      ...order,
      createdAt: new Date().toISOString()
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, ORDERS_COLLECTION);
  }
};

export const processAffiliateCommission = async (order: Order) => {
  if (!order.affiliateId) return;

  try {
    // 1. Calculate commissions for each item
    for (const item of order.items) {
      const affiliateRate = item.affiliateCommissionRate || 10;
      const commissionAmount = (item.price * item.quantity * affiliateRate) / 100;

      // 2. Create a Sale record for the affiliate
      await addDoc(collection(db, SALES_COLLECTION), {
        orderId: order.id,
        productId: item.id,
        productName: item.title,
        amount: item.price * item.quantity,
        affiliateCommission: commissionAmount,
        affiliateId: order.affiliateId,
        vendorId: item.vendorId,
        date: new Date().toISOString(),
        status: 'completed'
      });

      // 3. Update affiliate balance
      const affiliateRef = doc(db, USERS_COLLECTION, order.affiliateId);
      await updateDoc(affiliateRef, {
        balance: increment(commissionAmount)
      });
    }
  } catch (error) {
    console.error("Error processing affiliate commission:", error);
  }
};

export const subscribeToUserOrders = (userId: string, callback: (orders: Order[]) => void) => {
  const q = query(
    collection(db, ORDERS_COLLECTION),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const orders = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as Order));
    callback(orders);
  }, (error) => {
    if (error.message.includes('Missing or insufficient permissions')) return;
    handleFirestoreError(error, OperationType.LIST, ORDERS_COLLECTION);
  });
};

export const subscribeToAffiliateSales = (affiliateId: string, callback: (sales: any[]) => void) => {
  const q = query(
    collection(db, SALES_COLLECTION),
    where('affiliateId', '==', affiliateId),
    orderBy('date', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const sales = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    callback(sales);
  }, (error) => {
    if (error.message.includes('Missing or insufficient permissions')) return;
    handleFirestoreError(error, OperationType.LIST, SALES_COLLECTION);
  });
};

export const subscribeToPendingPayments = (callback: (payments: any[]) => void) => {
  const q = query(
    collection(db, PAYMENTS_COLLECTION),
    where('status', 'in', [PaymentStatus.MANUAL_REVIEW, PaymentStatus.WAITING_VERIFICATION, PaymentStatus.AUTO_APPROVED]),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const payments = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    callback(payments);
  }, (error) => {
    if (error.message.includes('Missing or insufficient permissions')) return;
    handleFirestoreError(error, OperationType.LIST, PAYMENTS_COLLECTION);
  });
};

export const subscribeToAllOrders = (callback: (orders: Order[]) => void) => {
  const q = query(
    collection(db, ORDERS_COLLECTION),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const orders = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as Order));
    callback(orders);
  }, (error) => {
    if (error.message.includes('Missing or insufficient permissions')) return;
    handleFirestoreError(error, OperationType.LIST, ORDERS_COLLECTION);
  });
};

export const updatePaymentStatus = async (paymentId: string, orderId: string, status: PaymentStatus) => {
  try {
    // 1. Update Payment Record
    const paymentRef = doc(db, PAYMENTS_COLLECTION, paymentId);
    await updateDoc(paymentRef, { 
      status,
      verifiedAt: new Date().toISOString()
    });

    // 2. Update Order Record
    const orderRef = doc(db, ORDERS_COLLECTION, orderId);
    const orderStatus = status === PaymentStatus.PAID ? OrderStatus.PAID : 
                       status === PaymentStatus.REJECTED ? OrderStatus.CANCELLED : 
                       OrderStatus.PENDING;
    
    await updateDoc(orderRef, { 
      status: orderStatus
    });

    // 3. If paid, process commissions
    if (status === PaymentStatus.PAID) {
      const { getDoc } = await import('firebase/firestore');
      const orderSnap = await getDoc(orderRef);
      if (orderSnap.exists()) {
        const orderData = { id: orderSnap.id, ...orderSnap.data() } as Order;
        await processAffiliateCommission(orderData);
        
        // Trigger notification for payment approved
        try {
          // Fetch user info for notification
          const userDoc = await getDoc(doc(db, USERS_COLLECTION, orderData.userId));
          const userData = userDoc.exists() ? userDoc.data() : {};

          await fetch('/api/notificar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              event: 'PAGAMENTO_APROVADO',
              data: {
                userId: orderData.userId,
                userName: orderData.userName,
                userEmail: userData.email,
                userPhone: userData.phone,
                amount: orderData.total,
                orderId: orderData.id,
                productName: orderData.items[0].title + (orderData.items.length > 1 ? ` (+${orderData.items.length - 1})` : '')
              }
            })
          });
        } catch (e) {
          console.error('Error triggering approved notification:', e);
        }
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, PAYMENTS_COLLECTION);
  }
};
