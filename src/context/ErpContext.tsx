import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider, BOOTSTRAPPED_ADMIN_EMAIL } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import type {
  Customer,
  DispatchRecord,
  ErpModuleKey,
  InventoryItem,
  Product,
  ProductionJob,
  PurchaseOrder,
  SalesOrder,
  Supplier,
  UserProfile,
} from '../types/erp';

const DEFAULT_STAFF_PERMISSIONS: ErpModuleKey[] = [
  'dashboard',
  'customers_sales',
  'suppliers_purchase',
  'inventory',
  'production',
  'dispatch',
];

const ALL_ADMIN_PERMISSIONS: ErpModuleKey[] = [
  'dashboard',
  'customers_sales',
  'suppliers_purchase',
  'inventory',
  'production',
  'dispatch',
];

interface ErpContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  authError: string | null;
  isSigningIn: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  hasAccess: (mod: ErpModuleKey) => boolean;
  isAdmin: boolean;
  dataLoading: boolean;
  isSeeded: boolean;
  customers: Customer[];
  suppliers: Supplier[];
  products: Product[];
  inventory: InventoryItem[];
  salesOrders: SalesOrder[];
  purchaseOrders: PurchaseOrder[];
  productionJobs: ProductionJob[];
  dispatches: DispatchRecord[];
  usersList: UserProfile[];
}

const ErpContext = createContext<ErpContextValue | null>(null);

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [dataLoading, setDataLoading] = useState(true);
  const [isSeeded, setIsSeeded] = useState(true);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [productionJobs, setProductionJobs] = useState<ProductionJob[]>([]);
  const [dispatches, setDispatches] = useState<DispatchRecord[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);

  // 1. Auth State & Profile Bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);

      if (!user) {
        setUserProfile(null);
        setCustomers([]);
        setSuppliers([]);
        setProducts([]);
        setInventory([]);
        setSalesOrders([]);
        setPurchaseOrders([]);
        setProductionJobs([]);
        setDispatches([]);
        setUsersList([]);
        setDataLoading(false);
        setAuthReady(true);
        return;
      }

      if (!user.emailVerified) {
        setAuthError('Your Google account email is not verified. Please use a verified account.');
        setUserProfile(null);
        setAuthReady(true);
        return;
      }

      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        const isBootAdmin =
          user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

        if (!snap.exists()) {
          const initialProfile = {
            uid: user.uid,
            name: (user.displayName || user.email?.split('@')[0] || 'Trues Steels User').slice(0, 100),
            email: (user.email || '').slice(0, 160),
            role: isBootAdmin ? 'admin' : 'staff',
            active: true,
            department: isBootAdmin ? 'Management' : 'Operations',
            permissions: isBootAdmin ? ALL_ADMIN_PERMISSIONS : DEFAULT_STAFF_PERMISSIONS,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, initialProfile);
        }
        setAuthReady(true);
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Unable to initialize user profile in Firestore.'
        );
        setAuthReady(true);
      }
    });

    return unsub;
  }, []);

  // 2. Live listener on current user's profile
  useEffect(() => {
    if (!authReady || !firebaseUser || !firebaseUser.emailVerified) return;
    const userPath = `users/${firebaseUser.uid}`;
    const unsub = onSnapshot(
      doc(db, 'users', firebaseUser.uid),
      (snap) => {
        if (snap.exists()) {
          setUserProfile({ id: snap.id, ...(snap.data() as Omit<UserProfile, 'id'>) });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, userPath);
      }
    );
    return unsub;
  }, [authReady, firebaseUser?.uid]);

  const isAdmin =
    Boolean(userProfile?.active) &&
    (userProfile?.role === 'admin' ||
      firebaseUser?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase());

  const hasAccess = useCallback(
    (mod: ErpModuleKey) => {
      if (!userProfile || !userProfile.active) return false;
      if (isAdmin) return true;
      return userProfile.permissions.includes(mod);
    },
    [userProfile, isAdmin]
  );

  // 3. Subscribe to permitted Firestore collections
  useEffect(() => {
    if (!authReady || !firebaseUser || !userProfile || !userProfile.active) {
      return;
    }

    setDataLoading(true);
    const unsubs: (() => void)[] = [];

    // Seed meta check
    unsubs.push(
      onSnapshot(
        doc(db, 'system_meta', 'seed_status'),
        (snap) => {
          setIsSeeded(snap.exists() && snap.data()?.seeded === true);
        },
        (error) => {
          handleFirestoreError(error, OperationType.GET, 'system_meta/seed_status');
        }
      )
    );

    // Master catalog & inventory (readable by all active staff/admin)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'products'), orderBy('createdAt', 'desc'), limit(200)),
        (snap) => {
          setProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'products')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'inventory'), orderBy('createdAt', 'desc'), limit(200)),
        (snap) => {
          setInventory(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InventoryItem, 'id'>) }))
          );
          setDataLoading(false);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'inventory')
      )
    );

    if (hasAccess('customers_sales')) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'customers'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => {
            setCustomers(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, 'id'>) }))
            );
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'customers')
        )
      );
    } else {
      setCustomers([]);
    }

    if (
      hasAccess('customers_sales') ||
      hasAccess('production') ||
      hasAccess('dispatch') ||
      hasAccess('dashboard')
    ) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'sales_orders'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => {
            setSalesOrders(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SalesOrder, 'id'>) }))
            );
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'sales_orders')
        )
      );
    } else {
      setSalesOrders([]);
    }

    if (hasAccess('suppliers_purchase')) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'suppliers'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => {
            setSuppliers(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Supplier, 'id'>) }))
            );
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'suppliers')
        )
      );
    } else {
      setSuppliers([]);
    }

    if (hasAccess('suppliers_purchase') || hasAccess('dashboard')) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'purchase_orders'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => {
            setPurchaseOrders(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PurchaseOrder, 'id'>) }))
            );
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'purchase_orders')
        )
      );
    } else {
      setPurchaseOrders([]);
    }

    if (hasAccess('production') || hasAccess('dispatch') || hasAccess('dashboard')) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'production_jobs'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => {
            setProductionJobs(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProductionJob, 'id'>) }))
            );
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'production_jobs')
        )
      );
    } else {
      setProductionJobs([]);
    }

    if (hasAccess('dispatch') || hasAccess('dashboard')) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'dispatches'), orderBy('createdAt', 'desc'), limit(200)),
          (snap) => {
            setDispatches(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DispatchRecord, 'id'>) }))
            );
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'dispatches')
        )
      );
    } else {
      setDispatches([]);
    }

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => {
            setUsersList(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserProfile, 'id'>) }))
            );
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'users')
        )
      );
    } else {
      setUsersList([]);
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, firebaseUser?.uid, userProfile?.active, userProfile?.role, JSON.stringify(userProfile?.permissions), isAdmin, hasAccess]);

  const signInWithGoogle = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled or failed.';
      setAuthError(msg);
    } finally {
      setIsSigningIn(false);
    }
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
  };

  return (
    <ErpContext.Provider
      value={{
        authReady,
        firebaseUser,
        userProfile,
        authError,
        isSigningIn,
        signInWithGoogle,
        signOut,
        hasAccess,
        isAdmin,
        dataLoading,
        isSeeded,
        customers,
        suppliers,
        products,
        inventory,
        salesOrders,
        purchaseOrders,
        productionJobs,
        dispatches,
        usersList,
      }}
    >
      {children}
    </ErpContext.Provider>
  );
}

export function useErp() {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used within ErpProvider');
  return ctx;
}
