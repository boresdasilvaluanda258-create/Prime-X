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
  limit
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AdminTask, User, UserStatus, KYCStatus } from '../types';

const TASKS_COLLECTION = 'tasks';
const USERS_COLLECTION = 'users';

export const createAdminTask = async (task: Omit<AdminTask, 'id' | 'createdAt'>) => {
  try {
    const docRef = await addDoc(collection(db, TASKS_COLLECTION), {
      ...task,
      createdAt: new Date().toISOString()
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, TASKS_COLLECTION);
  }
};

export const updateAdminTaskStatus = async (taskId: string, status: AdminTask['status']) => {
  try {
    const docRef = doc(db, TASKS_COLLECTION, taskId);
    await updateDoc(docRef, { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${TASKS_COLLECTION}/${taskId}`);
  }
};

export const subscribeToAdminTasks = (callback: (tasks: AdminTask[]) => void) => {
  const q = query(
    collection(db, TASKS_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(50)
  );

  return onSnapshot(q, (snapshot) => {
    const tasks = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as AdminTask));
    callback(tasks);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, TASKS_COLLECTION);
  });
};

export const updateUserKYCStatus = async (userId: string, status: KYCStatus) => {
  try {
    const docRef = doc(db, USERS_COLLECTION, userId);
    await updateDoc(docRef, { 
      kycStatus: status,
      status: status === KYCStatus.APPROVED ? UserStatus.ACTIVE : UserStatus.SUSPENDED
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${USERS_COLLECTION}/${userId}`);
  }
};

export const getUserById = async (userId: string): Promise<User | null> => {
  try {
    const { getDoc } = await import('firebase/firestore');
    const docRef = doc(db, USERS_COLLECTION, userId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as User;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${USERS_COLLECTION}/${userId}`);
    return null;
  }
};
