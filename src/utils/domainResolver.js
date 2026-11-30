import { collection, query, where, getDocs, limit, doc, getDoc } from 'firebase/firestore';
import { defaultDb, getDedicatedTenantFirebase, switchActiveTenantDb } from '../firebase/config';

const PLATFORM_HOSTNAMES = [
  'localhost',
  '127.0.0.1',
  'mahinecommerce.pages.dev',
  'mahinecommerce.web.app',
  'mahinecommerce.thakurgaonstore.workers.dev'
];

export const isCustomDomain = () => {
  const urlParams = new URLSearchParams(window.location.search);
  const testDomain = urlParams.get('custom_domain') || urlParams.get('shop');
  if (testDomain) return testDomain.toLowerCase().trim();

  const hostname = window.location.hostname.toLowerCase();
  if (
    PLATFORM_HOSTNAMES.includes(hostname) ||
    hostname.endsWith('.pages.dev') ||
    hostname.endsWith('.workers.dev') ||
    hostname.endsWith('.web.app') ||
    hostname.endsWith('.firebaseapp.com') ||
    hostname.includes('localhost')
  ) {
    return null;
  }
  return hostname;
};

export const applyTenantEnvironment = (shopData) => {
  if (!shopData) return;
  if (shopData.dbMode === 'dedicated' && shopData.dedicatedFirebaseConfig?.projectId) {
    const bundle = getDedicatedTenantFirebase(shopData.dedicatedFirebaseConfig, shopData.shopId);
    switchActiveTenantDb(bundle.db, bundle.auth, shopData.shopId);
  }
};

export const resolveStoreTenant = async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const shopParam = urlParams.get('shop');
  if (shopParam) {
    try {
      const snap = await getDoc(doc(defaultDb, 'shops', shopParam));
      if (snap.exists()) {
        const data = { shopId: snap.id, ...snap.data() };
        applyTenantEnvironment(data);
        return data;
      }
    } catch (e) {
      console.warn('Shop param lookup warning:', e);
    }
  }

  const domain = isCustomDomain();
  if (!domain) {
    // Fallback to default 'main-shop' on platform host if available
    try {
      const snap = await getDoc(doc(defaultDb, 'shops', 'main-shop'));
      if (snap.exists()) {
        const data = { shopId: snap.id, ...snap.data() };
        applyTenantEnvironment(data);
        return data;
      }
    } catch (e) {}
    return { shopId: 'main-shop', shopName: 'Mahin Store' };
  }

  const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase().trim();
  const domainNoWww = cleanDomain.replace(/^www\./, '');
  const domainVariants = [...new Set([cleanDomain, domainNoWww, 'www.' + domainNoWww])];

  const cacheKey = `ecom_domain_${cleanDomain}`;
  const cached = localStorage.getItem(cacheKey);
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      if (parsed?.shopId && Date.now() - (parsed.cachedAt || 0) < 30 * 60 * 1000) {
        applyTenantEnvironment(parsed);
        return parsed;
      }
    } catch (e) {}
  }

  try {
    const q = query(collection(defaultDb, 'shops'), where('customDomain', 'in', domainVariants), limit(1));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const d = snap.docs[0];
      const data = { shopId: d.id, ...d.data(), cachedAt: Date.now() };
      localStorage.setItem(cacheKey, JSON.stringify(data));
      applyTenantEnvironment(data);
      return data;
    }
  } catch (e) {
    console.warn('Custom domain resolution warning:', e);
  }

  return { shopId: 'main-shop', shopName: 'Mahin Store' };
};
