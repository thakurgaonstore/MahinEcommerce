import { initializeApp, getApps } from 'firebase/app';
import { getAuth, setPersistence, browserLocalPersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const primaryFirebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBenUrN2cI2nd7vCG6NR2Gob7UamZwtwSc",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "mahinecommerce.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "mahinecommerce",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "mahinecommerce.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "591767060062",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:591767060062:web:91aa0994ed34f7185ebecf",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-XN5CQ07SN7"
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
