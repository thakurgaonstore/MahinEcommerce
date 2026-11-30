import { initializeApp, getApps } from 'firebase/app';
import { getAuth, setPersistence, browserLocalPersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const primaryFirebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyB5TBdxMgsn76o1zFA790LmZ8TQ7dqRzOM",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "mahinpos.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "mahinpos",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "mahinpos.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "1072661644155",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:1072661644155:web:a496b06626950d268033de"
};

export const defaultApp = initializeApp(primaryFirebaseConfig);
export const defaultAuth = getAuth(defaultApp);

setPersistence(defaultAuth, browserLocalPersistence).catch((err) => {
  console.warn("Failed to set browserLocalPersistence:", err);
});

export const defaultDb = getFirestore(defaultApp);

let activeDb = defaultDb;
let activeAuth = defaultAuth;
let activeTenantId = 'shared';

const tenantInstancesCache = new Map();

export const getDedicatedTenantFirebase = (tenantConfig, tenantId) => {
  if (!tenantConfig || !tenantConfig.projectId) {
    return { app: defaultApp, db: defaultDb, auth: defaultAuth };
  }
  const appName = `tenant_${tenantId || tenantConfig.projectId}`;
  if (tenantInstancesCache.has(appName)) {
    return tenantInstancesCache.get(appName);
  }
  const existingApp = getApps().find((a) => a.name === appName);
  const app = existingApp || initializeApp(tenantConfig, appName);
  const dbInstance = getFirestore(app);
  const authInstance = getAuth(app);
  const bundle = { app, db: dbInstance, auth: authInstance };
  tenantInstancesCache.set(appName, bundle);
  return bundle;
};

export const switchActiveTenantDb = (customDb, customAuth, tenantId = 'dedicated') => {
  activeDb = customDb || defaultDb;
  activeAuth = customAuth || defaultAuth;
  activeTenantId = tenantId;
};

export const resetActiveTenantDb = () => {
  activeDb = defaultDb;
  activeAuth = defaultAuth;
  activeTenantId = 'shared';
};

export const getActiveDb = () => activeDb;
export const getActiveAuth = () => activeAuth;
export const getActiveTenantId = () => activeTenantId;

export const db = new Proxy(defaultDb, {
  get(target, prop) {
    const current = activeDb || target;
    const val = Reflect.get(current, prop, current);
    return typeof val === 'function' ? val.bind(current) : val;
  }
});

export const auth = new Proxy(defaultAuth, {
  get(target, prop) {
    const current = activeAuth || target;
    const val = Reflect.get(current, prop, current);
    return typeof val === 'function' ? val.bind(current) : val;
  }
});

export default defaultApp;
