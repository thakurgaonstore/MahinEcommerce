import React, { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { resolveStoreTenant, isCustomDomain } from './utils/domainResolver';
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
                <Route path="/" element={isClientStoreDomain ? <StorefrontHome shopConfig={shopConfig} /> : <LandingPage />} />
                <Route path="/product/:slug" element={<ProductDetail shopConfig={shopConfig} />} />
                <Route path="/checkout" element={<CheckoutPage shopConfig={shopConfig} />} />
                <Route path="/track-order" element={<TrackOrderPage shopConfig={shopConfig} />} />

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

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </CartProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
