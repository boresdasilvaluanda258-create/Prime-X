import { 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs, 
  doc, 
  updateDoc, 
  deleteDoc,
  onSnapshot,
  orderBy,
  serverTimestamp,
  limit
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { ProductComment } from '../types';

const COMMENTS_COLLECTION = 'comments';

export const addComment = async (comment: Omit<ProductComment, 'id'>) => {
  try {
    const docRef = await addDoc(collection(db, COMMENTS_COLLECTION), {
      ...comment,
      createdAt: new Date().toISOString()
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COMMENTS_COLLECTION);
  }
};

export const subscribeToProductComments = (productId: string, callback: (comments: ProductComment[]) => void) => {
  const q = query(
    collection(db, COMMENTS_COLLECTION),
    where('productId', '==', productId),
    where('status', '==', 'approved'),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const comments = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as ProductComment));
    callback(comments);
  }, (error) => {
    if (error.message.includes('Missing or insufficient permissions')) return;
    handleFirestoreError(error, OperationType.LIST, COMMENTS_COLLECTION);
  });
};

export const subscribeToVendorComments = (vendorId: string, callback: (comments: ProductComment[]) => void) => {
  const q = query(
    collection(db, COMMENTS_COLLECTION),
    where('vendorId', '==', vendorId),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const comments = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as ProductComment));
    callback(comments);
  }, (error) => {
    if (error.message.includes('Missing or insufficient permissions')) return;
    handleFirestoreError(error, OperationType.LIST, COMMENTS_COLLECTION);
  });
};

export const subscribeToAllComments = (callback: (comments: ProductComment[]) => void) => {
  const q = query(
    collection(db, COMMENTS_COLLECTION),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(q, (snapshot) => {
    const comments = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as ProductComment));
    callback(comments);
  }, (error) => {
    if (error.message.includes('Missing or insufficient permissions')) return;
    handleFirestoreError(error, OperationType.LIST, COMMENTS_COLLECTION);
  });
};

export const updateCommentStatus = async (commentId: string, status: 'approved' | 'rejected' | 'flagged') => {
  try {
    const commentRef = doc(db, COMMENTS_COLLECTION, commentId);
    await updateDoc(commentRef, { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, COMMENTS_COLLECTION);
  }
};

export const deleteComment = async (commentId: string) => {
  try {
    await deleteDoc(doc(db, COMMENTS_COLLECTION, commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, COMMENTS_COLLECTION);
  }
};

export const addReply = async (commentId: string, reply: { userId: string, userName: string, content: string }) => {
  try {
    const commentRef = doc(db, COMMENTS_COLLECTION, commentId);
    // In a real app, we'd use arrayUnion, but for simplicity let's fetch and update or just use a subcollection
    // For now, let's just append to the replies array if it exists
    const { getDoc } = await import('firebase/firestore');
    const snap = await getDoc(commentRef);
    if (snap.exists()) {
      const data = snap.data() as ProductComment;
      const replies = data.replies || [];
      replies.push({
        id: Math.random().toString(36).substr(2, 9),
        ...reply,
        createdAt: new Date().toISOString()
      });
      await updateDoc(commentRef, { replies });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, COMMENTS_COLLECTION);
  }
};
