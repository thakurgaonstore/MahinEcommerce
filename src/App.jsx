import React, { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { doc, getDoc } from 'firebase/firestore';
import { defaultDb } from './firebase/config';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { resolveStoreTenant, isCustomDomain, applyTenantEnvironment } from './utils/domainResolver';
import ErrorBoundary from './components/ErrorBoundary';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const StorefrontHome = lazy(() => import('./pages/store/StorefrontHome'));
const ProductDetail = lazy(() => import('./pages/store/ProductDetail'));
const CheckoutPage = lazy(() => import('./pages/store/CheckoutPage'));
const TrackOrderPage = lazy(() => import('./pages/store/TrackOrderPage'));
const Login = lazy(() => import('./pages/Login'));

const AdminLayout = lazy(() => import('./layouts/AdminLayout'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const ProductManager = lazy(() => import('./pages/admin/ProductManager'));
const OrderManager = lazy(() => import('./pages/admin/OrderManager'));
const ShippingSettings = lazy(() => import('./pages/admin/ShippingSettings'));
const PaymentSettings = lazy(() => import('./pages/admin/PaymentSettings'));
const NotificationSettings = lazy(() => import('./pages/admin/NotificationSettings'));
const SeoSettings = lazy(() => import('./pages/admin/SeoSettings'));
const StoreSettings = lazy(() => import('./pages/admin/StoreSettings'));
const SuperAdminDashboard = lazy(() => import('./pages/superadmin/SuperAdminDashboard'));

const Loader = () => (
  <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontWeight: '700' }}>
    লোড হচ্ছে...
  </div>
);

const ProtectedRoute = ({ children, requireSuperAdmin = false }) => {
  const { currentUser, userProfile, loading } = useAuth();
  if (loading) return <Loader />;
  if (!currentUser) return <Navigate to={requireSuperAdmin ? '/mahinerp' : '/ecomerp'} replace />;
  if (requireSuperAdmin && userProfile?.role !== 'super_admin') {
    return <Navigate to="/admin" replace />;
  }
  return children;
};

// Resolves /:shopId route on platform domain (domain/shopid/product/slug)
const ShopScopedRoute = ({ page, fallbackShopConfig }) => {
  const { shopId } = useParams();
  const [scopedConfig, setScopedConfig] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!shopId) {
        setScopedConfig(fallbackShopConfig);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const snap = await getDoc(doc(defaultDb, 'shops', shopId));
        if (active && snap.exists()) {
          const data = { shopId: snap.id, ...snap.data() };
          applyTenantEnvironment(data);
          setScopedConfig(data);
        } else if (active) {
          setScopedConfig({ shopId, shopName: shopId });
        }
      } catch {
        if (active) setScopedConfig({ shopId, shopName: shopId });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [shopId, fallbackShopConfig]);

  if (loading || !scopedConfig) return <Loader />;
  const basePath = `/${shopId}`;

  if (page === 'home') return <StorefrontHome shopConfig={scopedConfig} basePath={basePath} />;
  if (page === 'product') return <ProductDetail shopConfig={scopedConfig} basePath={basePath} />;
  if (page === 'checkout') return <CheckoutPage shopConfig={scopedConfig} basePath={basePath} />;
  if (page === 'track') return <TrackOrderPage shopConfig={scopedConfig} basePath={basePath} />;
  return <StorefrontHome shopConfig={scopedConfig} basePath={basePath} />;
};

export default function App() {
  const [shopConfig, setShopConfig] = useState({ shopId: 'main-shop', shopName: 'Mahin Store' });
  const isClientStoreDomain = Boolean(isCustomDomain());

  useEffect(() => {
    resolveStoreTenant().then((tenant) => {
      if (tenant) setShopConfig(tenant);
    });
  }, []);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <CartProvider>
          <BrowserRouter>
            <Toaster position="top-center" />
            <Suspense fallback={<Loader />}>
              <Routes>
                {/* Root: Client Custom Domain -> E-Commerce Storefront | Platform Domain -> Glassmorphism Info Card */}
                <Route path="/" element={isClientStoreDomain ? <StorefrontHome shopConfig={shopConfig} basePath="" /> : <LandingPage />} />
                <Route path="/product/:slug" element={<ProductDetail shopConfig={shopConfig} basePath="" />} />
                <Route path="/checkout" element={<CheckoutPage shopConfig={shopConfig} basePath="" />} />
                <Route path="/track-order" element={<TrackOrderPage shopConfig={shopConfig} basePath="" />} />

                {/* Strict Login Routes ONLY */}
                <Route path="/ecomerp" element={<Login />} />
                <Route path="/mahinerp" element={<Login />} />

                {/* Client Admin Panel */}
                <Route path="/admin" element={<ProtectedRoute><AdminLayout /></ProtectedRoute>}>
                  <Route index element={<AdminDashboard />} />
                  <Route path="orders" element={<OrderManager />} />
                  <Route path="products" element={<ProductManager />} />
                  <Route path="shipping" element={<ShippingSettings />} />
                  <Route path="payments" element={<PaymentSettings />} />
                  <Route path="notifications" element={<NotificationSettings />} />
                  <Route path="seo" element={<SeoSettings />} />
                  <Route path="settings" element={<StoreSettings />} />
                </Route>

                {/* Super Admin Panel */}
                <Route path="/super-admin" element={<ProtectedRoute requireSuperAdmin><SuperAdminDashboard /></ProtectedRoute>} />

                {/* Platform-Hosted Client Store Routes: domain/:shopId/... */}
                <Route path="/:shopId" element={<ShopScopedRoute page="home" fallbackShopConfig={shopConfig} />} />
                <Route path="/:shopId/product/:slug" element={<ShopScopedRoute page="product" fallbackShopConfig={shopConfig} />} />
                <Route path="/:shopId/checkout" element={<ShopScopedRoute page="checkout" fallbackShopConfig={shopConfig} />} />
                <Route path="/:shopId/track-order" element={<ShopScopedRoute page="track" fallbackShopConfig={shopConfig} />} />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
