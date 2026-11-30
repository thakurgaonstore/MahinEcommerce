import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import { collection, onSnapshot, query, where, doc, getDoc } from 'firebase/firestore';
import { db, defaultDb } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { runScheduledBackupIfDue } from '../utils/backupManager';
import {
  MdDashboard,
  MdInventory,
  MdShoppingBag,
  MdLocalShipping,
  MdPayment,
  MdNotificationsActive,
  MdPublic,
  MdSettings,
  MdLogout,
  MdMenu,
  MdClose,
  MdStorefront,
  MdAdminPanelSettings
} from 'react-icons/md';

const AdminLayout = () => {
  const { userProfile, logout, stopImpersonation } = useAuth();
  const navigate = useNavigate();
  const shopId = userProfile?.shopId || 'main-shop';

  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingOrdersCount, setPendingOrdersCount] = useState(0);

  useEffect(() => {
    if (!shopId) return;
    const q = query(collection(db, 'shops', shopId, 'orders'), where('status', '==', 'Pending'));
    const unsub = onSnapshot(q, (snap) => {
      setPendingOrdersCount(snap.size);
    }, () => {});
    getDoc(doc(defaultDb, 'shops', shopId)).then((s) => {
      if (s.exists()) runScheduledBackupIfDue({ id: s.id, ...s.data() }).catch(() => {});
    }).catch(() => {});
    return () => unsub();
  }, [shopId]);

  const navItems = [
    { name: 'ড্যাশবোর্ড', path: '/admin', icon: <MdDashboard /> },
    { name: 'অর্ডার ও ইনভয়েস', path: '/admin/orders', icon: <MdShoppingBag />, badge: pendingOrdersCount > 0 ? pendingOrdersCount : null },
    { name: 'পণ্য ও ক্যাটাগরি', path: '/admin/products', icon: <MdInventory /> },
    { name: 'শিপিং ও কুরিয়ার API', path: '/admin/shipping', icon: <MdLocalShipping /> },
    { name: 'পেমেন্ট গেটওয়ে', path: '/admin/payments', icon: <MdPayment /> },
    { name: 'বাল্ক SMS ও নোটিফিকেশন', path: '/admin/notifications', icon: <MdNotificationsActive /> },
    { name: 'সুপার SEO সেটিংস', path: '/admin/seo', icon: <MdPublic /> },
    { name: 'স্টোর সেটিংস', path: '/admin/settings', icon: <MdSettings /> }
  ];

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f8fafc' }}>
      {mobileOpen && (
        <div onClick={() => setMobileOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 40 }} />
      )}

      {/* Sidebar */}
      <aside style={{
        width: '250px',
        background: '#0f172a',
        color: '#e2e8f0',
        display: 'flex',
        flexDirection: 'column',
        position: 'fixed',
        top: 0,
        bottom: 0,
        left: mobileOpen ? 0 : undefined,
        zIndex: 45,
        transform: typeof window !== 'undefined' && window.innerWidth < 768 && !mobileOpen ? 'translateX(-100%)' : 'none',
        transition: 'transform 0.2s'
      }}>
        <div style={{ padding: '18px 16px', borderBottom: '1px solid #1e293b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontWeight: '900', fontSize: '16px', color: '#ffffff' }}>{userProfile?.shopName || 'Mahin Ecom'}</div>
            <div style={{ fontSize: '11px', color: '#94a3b8' }}>Client Admin (EcomERP)</div>
          </div>
          <button onClick={() => setMobileOpen(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', display: mobileOpen ? 'block' : 'none' }}>
            <MdClose size={20} />
          </button>
        </div>

        <nav style={{ flex: 1, padding: '12px 10px', display: 'flex', flexDirection: 'column', gap: '4px', overflowY: 'auto' }}>
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/admin'}
              onClick={() => setMobileOpen(false)}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '10px 12px',
                borderRadius: '10px',
                fontSize: '13px',
                fontWeight: isActive ? '800' : '600',
                background: isActive ? '#2563eb' : 'transparent',
                color: isActive ? '#ffffff' : '#cbd5e1'
              })}
            >
              <span style={{ fontSize: '18px', display: 'flex' }}>{item.icon}</span>
              <span style={{ flex: 1 }}>{item.name}</span>
              {item.badge && (
                <span style={{ background: '#ef4444', color: '#fff', borderRadius: '999px', padding: '1px 7px', fontSize: '11px', fontWeight: '800' }}>
                  {item.badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div style={{ padding: '12px', borderTop: '1px solid #1e293b', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {userProfile?.isImpersonating && (
            <button
              onClick={() => { stopImpersonation(); navigate('/super-admin'); }}
              style={{ padding: '9px', borderRadius: '8px', border: 'none', background: '#dc2626', color: '#fff', fontWeight: '700', fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
            >
              <MdAdminPanelSettings size={16} /> সুপার এডমিনে ফিরুন
            </button>
          )}
          <Link to="/" style={{ padding: '9px', borderRadius: '8px', background: '#1e293b', color: '#e2e8f0', fontWeight: '700', fontSize: '12px', textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
            <MdStorefront size={16} /> লাইভ স্টোর দেখুন
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <div style={{ flex: 1, marginLeft: typeof window !== 'undefined' && window.innerWidth >= 768 ? '250px' : 0, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <header style={{ background: '#ffffff', borderBottom: '1px solid #e2e8f0', padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button onClick={() => setMobileOpen(true)} style={{ background: '#f1f5f9', border: 'none', borderRadius: '8px', padding: '7px 9px', cursor: 'pointer', display: typeof window !== 'undefined' && window.innerWidth < 768 ? 'flex' : 'none' }}>
            <MdMenu size={20} />
          </button>
          <div style={{ fontSize: '13px', fontWeight: '700', color: '#475569' }}>
            স্টোর আইডি: <span style={{ color: '#0f172a' }}>{shopId}</span>
          </div>
          <button
            onClick={() => logout().then(() => navigate('/ecomerp'))}
            style={{ padding: '7px 14px', borderRadius: '8px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontWeight: '700', fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}
          >
            <MdLogout size={16} /> লগআউট
          </button>
        </header>

        <main style={{ padding: '20px', flex: 1 }}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
