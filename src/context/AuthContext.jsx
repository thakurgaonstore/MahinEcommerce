import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { defaultAuth, defaultDb, getDedicatedTenantFirebase, switchActiveTenantDb, resetActiveTenantDb } from '../firebase/config';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const SUPER_ADMIN_EMAILS = [
  'mahin.webservice@gmail.com',
  'admin@mahinpos.com',
  'admin@mahinerp.com'
];

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = async (user) => {
    if (!user) {
      setUserProfile(null);
      resetActiveTenantDb();
      return null;
    }

    const emailLower = (user.email || '').toLowerCase();
    if (SUPER_ADMIN_EMAILS.includes(emailLower)) {
      const prof = {
        uid: user.uid,
        email: user.email,
        name: 'Super Admin',
        role: 'super_admin',
        shopId: 'main-shop'
      };
      setUserProfile(prof);
      return prof;
    }

    try {
      const userSnap = await getDoc(doc(defaultDb, 'users', user.uid));
      if (userSnap.exists()) {
        const data = userSnap.data();
        const shopId = data.shopId || 'main-shop';
        const shopSnap = await getDoc(doc(defaultDb, 'shops', shopId)).catch(() => null);
        if (shopSnap && shopSnap.exists()) {
          const sData = shopSnap.data();
          if (sData.dbMode === 'dedicated' && sData.dedicatedFirebaseConfig?.projectId) {
            const bundle = getDedicatedTenantFirebase(sData.dedicatedFirebaseConfig, shopId);
            switchActiveTenantDb(bundle.db, bundle.auth, shopId);
          }
        }
        const prof = { uid: user.uid, email: user.email, ...data, shopId };
        setUserProfile(prof);
        return prof;
      }
    } catch (e) {
      console.warn('Profile load warning:', e);
    }

    const fallback = {
      uid: user.uid,
      email: user.email,
      name: user.displayName || 'Shop Admin',
      role: 'shop_admin',
      shopId: 'main-shop'
    };
    setUserProfile(fallback);
    return fallback;
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(defaultAuth, async (user) => {
      setCurrentUser(user);
      await loadProfile(user);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const login = (email, password) => signInWithEmailAndPassword(defaultAuth, email, password);
  const register = (email, password) => createUserWithEmailAndPassword(defaultAuth, email, password);
  const resetPassword = (email) => sendPasswordResetEmail(defaultAuth, email);

  const impersonateShop = (shop) => {
    if (!shop?.id && !shop?.shopId) return;
    const sId = shop.id || shop.shopId;
    if (shop.dbMode === 'dedicated' && shop.dedicatedFirebaseConfig?.projectId) {
      const bundle = getDedicatedTenantFirebase(shop.dedicatedFirebaseConfig, sId);
      switchActiveTenantDb(bundle.db, bundle.auth, sId);
    }
    setUserProfile((prev) => ({
      ...(prev || {}),
      role: 'shop_admin',
      isImpersonating: true,
      shopId: sId,
      shopName: shop.shopName || shop.name || 'Client Store'
    }));
  };

  const stopImpersonation = () => {
    resetActiveTenantDb();
    if (currentUser) {
      loadProfile(currentUser);
    }
  };

  const logout = async () => {
    resetActiveTenantDb();
    await signOut(defaultAuth);
    setUserProfile(null);
  };

  return (
    <AuthContext.Provider value={{
      currentUser,
      userProfile,
      loading,
      login,
      register,
      resetPassword,
      logout,
      impersonateShop,
      stopImpersonation
    }}>
      {children}
    </AuthContext.Provider>
  );
};
