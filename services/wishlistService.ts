import { 
  collection, 
  addDoc, 
  deleteDoc, 
  doc, 
  query, 
  where, 
  onSnapshot,
  getDocs,
  serverTimestamp
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { WishlistItem, Product } from '../types';

const WISHLIST_COLLECTION = 'wishlist';

export const addToWishlist = async (product: Product) => {
  if (!auth.currentUser) throw new Error('User must be authenticated to add to wishlist');

  try {
    const wishlistItem = {
      userId: auth.currentUser.uid,
      productId: product.id,
      productTitle: product.title,
      productImage: product.image,
      productPrice: product.price,
      addedAt: new Date().toISOString()
    };

    await addDoc(collection(db, WISHLIST_COLLECTION), wishlistItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, WISHLIST_COLLECTION);
  }
};

export const removeFromWishlist = async (wishlistId: string) => {
  try {
    await deleteDoc(doc(db, WISHLIST_COLLECTION, wishlistId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, WISHLIST_COLLECTION);
  }
};

export const removeFromWishlistByProductId = async (productId: string) => {
  if (!auth.currentUser) return;

  try {
    const q = query(
      collection(db, WISHLIST_COLLECTION), 
      where('userId', '==', auth.currentUser.uid),
      where('productId', '==', productId)
    );
    const snapshot = await getDocs(q);
    
    const deletePromises = snapshot.docs.map(doc => deleteDoc(doc.ref));
    await Promise.all(deletePromises);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, WISHLIST_COLLECTION);
  }
};

export const subscribeToWishlist = (userId: string, callback: (items: WishlistItem[]) => void) => {
  const q = query(
    collection(db, WISHLIST_COLLECTION), 
    where('userId', '==', userId)
  );

  return onSnapshot(q, (snapshot) => {
    const items = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as WishlistItem));
    callback(items);
  }, (error) => {
    if (error.message.includes('Missing or insufficient permissions')) return;
    handleFirestoreError(error, OperationType.LIST, WISHLIST_COLLECTION);
  });
};
