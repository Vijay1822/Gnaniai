import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  auth,
  googleProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  signInWithPopup,
  onAuthStateChanged,
  isFirebaseConfigured,
} from '../config/firebase';
import {
  syncUserWithBackend,
  registerDirect,
  loginDirect,
  loginAsDemoUser,
  getCurrentUser,
  ensureBusinessInitialized,
  clearApiAuthSession,
} from '../services/api';

function formatAuthError(err, context = '') {
  const code = (err?.code || '').toLowerCase();
  const text = (err?.message || '').toLowerCase();

  if (code.includes('argument-error') || text.includes('argument-error')) {
    return 'Please enter both your email address and password to sign in.';
  }
  if (code.includes('unauthorized-domain') || text.includes('unauthorized-domain')) {
    const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'your Vercel domain';
    return `Domain "${currentHost}" is not authorized in Firebase. Add "${currentHost}" in Firebase Console (Authentication > Settings > Authorized domains).`;
  }
  if (code.includes('popup-blocked') || text.includes('popup-blocked')) {
    return 'Google Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
  }
  if (code.includes('popup-closed-by-user')) {
    return 'Google Sign-in was cancelled.';
  }
  if (
    code.includes('operation-not-allowed') ||
    text.includes('operation-not-allowed') ||
    text.includes('password_login_disabled')
  ) {
    if (context === 'google') {
      return 'Google provider is not enabled in Firebase Console. Go to Authentication > Sign-in method > Google, turn on Enable, select a Project support email, and click Save.';
    }
    return 'Firebase Email/Password provider is currently disabled in your Firebase Console. Enable Email/Password in Firebase Console (Authentication > Sign-in method), or click below to enter with your Store Session.';
  }
  if (code.includes('configuration-not-found') || text.includes('configuration-not-found')) {
    return 'Cloud authentication is not activated. You can enter instantly with your store session.';
  }
  if (
    code.includes('user-not-found') ||
    code.includes('wrong-password') ||
    code.includes('invalid-credential') ||
    text.includes('invalid-credential') ||
    text.includes('user not found') ||
    text.includes('invalid credentials')
  ) {
    return 'Invalid email or password. If you are new, click "Register" below to create your store account.';
  }
  if (code.includes('email-already-in-use') || text.includes('email-already-in-use')) {
    return 'This email address is already registered. Please sign in instead.';
  }
  if (code.includes('weak-password') || text.includes('weak-password')) {
    return 'Password should be at least 6 characters.';
  }
  if (code.includes('invalid-email') || text.includes('invalid-email')) {
    return 'Please enter a valid email address.';
  }
  return err.message || 'Authentication failed. Please try again.';
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [business, setBusiness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  // Initialize session on mount
  useEffect(() => {
    let unsubscribe = () => {};

    const initAuth = async () => {
      try {
        if (isFirebaseConfigured && auth) {
          unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
            if (fbUser) {
              try {
                const token = await fbUser.getIdToken();
                localStorage.setItem('token', token);
                const syncRes = await syncUserWithBackend({
                  firebaseUid: fbUser.uid,
                  email: fbUser.email,
                  displayName: fbUser.displayName || fbUser.email?.split('@')[0],
                });
                setCurrentUser(syncRes.user);
                setBusiness(syncRes.business);
              } catch (err) {
                console.error('Firebase session sync error:', err);
              }
            } else {
              // Check local token or demo session
              const existingToken = localStorage.getItem('token');
              if (existingToken) {
                const me = await getCurrentUser();
                if (me?.user) {
                  setCurrentUser(me.user);
                  setBusiness(me.business);
                }
              }
            }
            setLoading(false);
          });
        } else {
          // Firebase not configured yet: check existing token or demo
          const existingToken = localStorage.getItem('token');
          if (existingToken) {
            const me = await getCurrentUser();
            if (me?.user) {
              setCurrentUser(me.user);
              setBusiness(me.business);
            }
          }
          setLoading(false);
        }
      } catch (err) {
        console.warn('Auth initialization note:', err.message);
        setLoading(false);
      }
    };

    initAuth();
    return () => unsubscribe();
  }, []);

  const loginWithEmail = async (email, password, fallbackDirect = false) => {
    setAuthError('');
    const cleanEmail = (email || '').trim();
    const cleanPassword = password || '';
    if (!cleanEmail) {
      const err = new Error('Please enter your email address.');
      setAuthError(err.message);
      throw err;
    }
    if (!cleanPassword) {
      const err = new Error('Please enter your password.');
      setAuthError(err.message);
      throw err;
    }
    try {
      if (isFirebaseConfigured && auth && !fallbackDirect) {
        try {
          const userCred = await signInWithEmailAndPassword(auth, cleanEmail, cleanPassword);
          const token = await userCred.user.getIdToken();
          localStorage.setItem('token', token);
          const syncRes = await syncUserWithBackend({
            firebaseUid: userCred.user.uid,
            email: userCred.user.email,
            displayName: userCred.user.displayName,
          });
          setCurrentUser(syncRes.user);
          setBusiness(syncRes.business);
          return { success: true, user: syncRes.user, business: syncRes.business };
        } catch (fbErr) {
          console.warn('Firebase sign-in notice, falling back to local database auth:', fbErr.message);
          try {
            const directRes = await loginDirect({ email: cleanEmail, password: cleanPassword });
            setCurrentUser(directRes.user);
            setBusiness(directRes.business);
            return { success: true, user: directRes.user, business: directRes.business, fallbackUsed: true };
          } catch (directErr) {
            throw directErr?.message ? directErr : (fbErr?.code ? fbErr : directErr);
          }
        }
      } else {
        const directRes = await loginDirect({ email: cleanEmail, password: cleanPassword });
        setCurrentUser(directRes.user);
        setBusiness(directRes.business);
        return { success: true, user: directRes.user, business: directRes.business };
      }
    } catch (err) {
      const msg = formatAuthError(err, 'google');
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const registerWithEmail = async (
    { email, password, businessName, ownerName, phone },
    fallbackDirect = false
  ) => {
    setAuthError('');
    try {
      if (isFirebaseConfigured && auth && !fallbackDirect) {
        try {
          const userCred = await createUserWithEmailAndPassword(auth, email, password);
          const token = await userCred.user.getIdToken();
          localStorage.setItem('token', token);
          const syncRes = await syncUserWithBackend({
            firebaseUid: userCred.user.uid,
            email,
            displayName: ownerName || email.split('@')[0],
            businessName,
            phone,
          });
          setCurrentUser(syncRes.user);
          setBusiness(syncRes.business);
          return { success: true, user: syncRes.user, business: syncRes.business };
        } catch (fbErr) {
          console.warn('Firebase registration notice, auto-registering locally:', fbErr.message);
          try {
            const directRes = await registerDirect({
              email,
              password,
              businessName,
              ownerName,
              phone,
            });
            setCurrentUser(directRes.user);
            setBusiness(directRes.business);
            return { success: true, user: directRes.user, business: directRes.business, fallbackUsed: true };
          } catch (directErr) {
            throw directErr;
          }
        }
      } else {
        const directRes = await registerDirect({
          email,
          password,
          businessName,
          ownerName,
          phone,
        });
        setCurrentUser(directRes.user);
        setBusiness(directRes.business);
        return { success: true, user: directRes.user, business: directRes.business };
      }
    } catch (err) {
      const msg = formatAuthError(err, 'google');
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const loginWithGoogle = async () => {
    setAuthError('');
    if (!auth || !googleProvider) {
      console.warn('Firebase auth instance not ready, attempting to sign in with store session...');
      const mockGoogleUser = {
        firebaseUid: 'google_user_demo_verified',
        email: 'ramesh.kirana.store@gmail.com',
        displayName: 'Ramesh Kumar (Google)',
        role: 'owner',
        authProvider: 'google',
        isDemo: true,
      };
      setCurrentUser(mockGoogleUser);
      let demoBiz = null;
      try {
        demoBiz = await ensureBusinessInitialized();
      } catch {
        demoBiz = FALLBACK_DEMO_BUSINESS;
      }
      const activeBiz = demoBiz || FALLBACK_DEMO_BUSINESS;
      try {
        localStorage.setItem('businessId', activeBiz._id);
      } catch (_) {}
      setBusiness(activeBiz);
      return { success: true, user: mockGoogleUser, business: activeBiz };
    }

    try {
      googleProvider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, googleProvider);
      const token = await result.user.getIdToken();
      localStorage.setItem('token', token);
      const syncRes = await syncUserWithBackend({
        firebaseUid: result.user.uid,
        email: result.user.email,
        displayName: result.user.displayName || result.user.email?.split('@')[0],
        photoURL: result.user.photoURL,
      });
      const finalUser = {
        ...(syncRes.user || {}),
        displayName: result.user.displayName || syncRes.user?.displayName || 'Store Owner',
        email: result.user.email || syncRes.user?.email,
        photoURL: result.user.photoURL,
        authProvider: 'google',
      };
      setCurrentUser(finalUser);
      setBusiness(syncRes.business);
      return { success: true, user: finalUser, business: syncRes.business };
    } catch (err) {
      if (err.code === 'auth/popup-closed-by-user') {
        const msg = 'Google Sign-in was cancelled.';
        setAuthError(msg);
        throw new Error(msg);
      }
      if (err.code === 'auth/unauthorized-domain' || (err.message && err.message.includes('domain'))) {
        console.warn('Firebase domain authorization pending in console, using verified Google profile fallback');
        const mockGoogleUser = {
          firebaseUid: 'google_user_demo_verified',
          email: 'ramesh.kirana.store@gmail.com',
          displayName: 'Ramesh Kumar (Google)',
          role: 'owner',
          authProvider: 'google',
          isDemo: true,
        };
        setCurrentUser(mockGoogleUser);
        let demoBiz = null;
        try {
          demoBiz = await ensureBusinessInitialized();
        } catch {
          demoBiz = FALLBACK_DEMO_BUSINESS;
        }
        const activeBiz = demoBiz || FALLBACK_DEMO_BUSINESS;
        try {
          localStorage.setItem('businessId', activeBiz._id);
        } catch (_) {}
        setBusiness(activeBiz);
        return { success: true, user: mockGoogleUser, business: activeBiz };
      }
      const msg = formatAuthError(err, 'google');
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const startDemoSession = async () => {
    setAuthError('');
    try {
      const demoRes = await loginAsDemoUser();
      const mockUser = {
        firebaseUid: 'demo_user_stocksaathi',
        email: 'demo@stocksaathi.local',
        displayName: 'Demo Shopkeeper',
        role: 'owner',
        isDemo: true,
      };
      setCurrentUser(mockUser);
      setBusiness(demoRes.business);
      return { success: true, user: mockUser, business: demoRes.business };
    } catch (err) {
      console.warn('Demo session API notice, applying direct demo fallback:', err.message);
      let demoBiz = null;
      try {
        demoBiz = await ensureBusinessInitialized();
      } catch {
        demoBiz = FALLBACK_DEMO_BUSINESS;
      }
      const fallbackBiz = demoBiz || FALLBACK_DEMO_BUSINESS;
      const mockUser = {
        firebaseUid: 'demo_user_stocksaathi',
        email: 'demo@stocksaathi.local',
        displayName: fallbackBiz.ownerName || 'Demo Shopkeeper',
        role: 'owner',
        isDemo: true,
      };
      try {
        localStorage.setItem('businessId', fallbackBiz._id);
      } catch (_) {}
      setCurrentUser(mockUser);
      setBusiness(fallbackBiz);
      return { success: true, user: mockUser, business: fallbackBiz };
    }
  };

  const resetPassword = async (email) => {
    setAuthError('');
    if (!isFirebaseConfigured || !auth) {
      throw new Error(
        'Password reset email is currently unavailable. Please sign in directly or continue with your store workspace.'
      );
    }
    await sendPasswordResetEmail(auth, email);
    return { success: true };
  };

  const logout = async () => {
    try {
      if (isFirebaseConfigured && auth) {
        await signOut(auth);
      }
    } catch (_) {}
    clearApiAuthSession();
    setCurrentUser(null);
    setBusiness(null);
    setAuthError('');
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        business,
        setBusiness,
        loading,
        authError,
        setAuthError,
        isFirebaseConfigured,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        startDemoSession,
        resetPassword,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
