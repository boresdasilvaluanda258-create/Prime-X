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
  Timestamp
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AffiliateRequest } from '../types';

const COLLECTION_NAME = 'affiliate_requests';

export const submitAffiliateRequest = async (request: Omit<AffiliateRequest, 'id' | 'createdAt' | 'status'>) => {
  try {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      ...request,
      status: 'pending',
      createdAt: new Date().toISOString()
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTION_NAME);
  }
};

export const updateAffiliateRequestStatus = async (requestId: string, status: 'approved' | 'rejected', rejectionReason?: string) => {
  try {
    const docRef = doc(db, COLLECTION_NAME, requestId);
    await updateDoc(docRef, {
      status,
      processedAt: new Date().toISOString(),
      ...(rejectionReason && { rejectionReason })
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${requestId}`);
  }
};

export const subscribeToVendorAffiliateRequests = (vendorId: string, callback: (requests: AffiliateRequest[]) => void) => {
  const q = query(
    collection(db, COLLECTION_NAME),
    where('vendorId', '==', vendorId),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const requests = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as AffiliateRequest));
    callback(requests);
  }, (error) => {
    if (error.message.includes('Missing or insufficient permissions')) return;
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  });
};

export const subscribeToUserAffiliateRequests = (userId: string, callback: (requests: AffiliateRequest[]) => void) => {
  const q = query(
    collection(db, COLLECTION_NAME),
    where('requesterId', '==', userId),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const requests = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as AffiliateRequest));
    callback(requests);
  }, (error) => {
    if (error.message.includes('Missing or insufficient permissions')) return;
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  });
};

export const subscribeToAllAffiliateRequests = (callback: (requests: AffiliateRequest[]) => void) => {
  const q = query(
    collection(db, COLLECTION_NAME),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const requests = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as AffiliateRequest));
    callback(requests);
  }, (error) => {
    if (error.message.includes('Missing or insufficient permissions')) return;
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  });
};

export const checkExistingRequest = async (userId: string, productId: string) => {
  try {
    const q = query(
      collection(db, COLLECTION_NAME),
      where('requesterId', '==', userId),
      where('productId', '==', productId)
    );
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      return {
        id: snapshot.docs[0].id,
        ...snapshot.docs[0].data()
      } as AffiliateRequest;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, COLLECTION_NAME);
  }
};
