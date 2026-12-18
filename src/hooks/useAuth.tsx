import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as fbSignOut, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider, testConnection } from '../lib/firebase';

export const BOOTSTRAP_ADMIN_EMAIL = 'amirsteinbeckdon@gmail.com';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  checkingAccess: boolean;
  isAdmin: boolean;
  isAllowlisted: boolean;
  signingIn: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  recheckAccess: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isAllowlisted, setIsAllowlisted] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const verifyAllowlist = useCallback(async (u: User | null) => {
    if (!u || !u.email) {
      setIsAdmin(false);
      setIsAllowlisted(false);
      setCheckingAccess(false);
      return;
    }

    const emailKey = u.email.trim().toLowerCase();
    const admin = emailKey === BOOTSTRAP_ADMIN_EMAIL && u.emailVerified;
    setIsAdmin(admin);

    if (admin) {
      setIsAllowlisted(true);
      setCheckingAccess(false);
      return;
    }

    if (!u.emailVerified) {
      setIsAllowlisted(false);
      setCheckingAccess(false);
      return;
    }

    setCheckingAccess(true);
    try {
      const snap = await getDoc(doc(db, 'allowlist', emailKey));
      setIsAllowlisted(snap.exists());
    } catch (err) {
      console.error('Allowlist check failed:', err);
      setIsAllowlisted(false);
    } finally {
      setCheckingAccess(false);
    }
  }, []);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      void verifyAllowlist(u);
    });
    return unsub;
  }, [verifyAllowlist]);

  const recheckAccess = useCallback(async () => {
    await verifyAllowlist(user);
  }, [user, verifyAllowlist]);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user') && !msg.includes('cancelled-popup-request')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await fbSignOut(auth);
      setIsAdmin(false);
      setIsAllowlisted(false);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        checkingAccess,
        isAdmin,
        isAllowlisted,
        signingIn,
        authError,
        signInWithGoogle,
        signOut,
        recheckAccess,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
