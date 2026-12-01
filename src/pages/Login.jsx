import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { defaultDb } from '../firebase/config';
import { useAuth, SUPER_ADMIN_EMAILS, CLIENT_SESSION_KEY } from '../context/AuthContext';
import { toast } from 'react-hot-toast';
import { MdLock, MdEmail, MdStorefront, MdAdminPanelSettings, MdBadge } from 'react-icons/md';

const Login = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { login, register, logout, resetPassword, loadProfile, currentUser, userProfile } = useAuth();

  const isSuperAdminRoute = location.pathname === '/mahinerp';
  const isClientAdminRoute = location.pathname === '/ecomerp';

  const [shopIdInput, setShopIdInput] = useState('');
  const [identifier, setIdentifier] = useState(''); // Email (Super Admin) or Email/Mobile (Client)
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    if (currentUser && userProfile) {
      if (isSuperAdminRoute && userProfile.role === 'super_admin') {
        navigate('/super-admin', { replace: true });
      } else if (isClientAdminRoute && userProfile.role !== 'super_admin') {
        navigate('/admin', { replace: true });
      }
    }
  }, [currentUser, userProfile, isSuperAdminRoute, isClientAdminRoute, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isSuperAdminRoute && !isClientAdminRoute) {
      toast.error('অবৈধ লগইন লিংক!');
      return;
    }

    setLoading(true);
    try {
      // 1. SUPER ADMIN LOGIN (/mahinerp)
      if (isSuperAdminRoute) {
        const cred = await login(identifier.trim(), password);
        const emailLower = (cred.user?.email || '').toLowerCase();
        if (!SUPER_ADMIN_EMAILS.includes(emailLower)) {
          await logout();
          toast.error('এই লিংক (/mahinerp) শুধুমাত্র সুপার এডমিনের জন্য!');
          return;
        }
        toast.success('সুপার এডমিন লগইন সফল হয়েছে!');
        navigate('/super-admin', { replace: true });
        return;
      }

      // 2. CLIENT ADMIN LOGIN (/ecomerp) — Shop ID + Email/Mobile + Password
      const cleanShopId = shopIdInput.trim().toLowerCase();
      const cleanIdent = identifier.trim();
      if (!cleanShopId || !cleanIdent || !password) {
        toast.error('শপ আইডি, ইমেইল/মোবাইল এবং পাসওয়ার্ড দিন');
        return;
      }

      if (SUPER_ADMIN_EMAILS.includes(cleanIdent.toLowerCase())) {
        toast.error('সুপার এডমিন লগইনের জন্য /mahinerp ব্যবহার করুন!');
        return;
      }

      const shopSnap = await getDoc(doc(defaultDb, 'shops', cleanShopId));
      if (!shopSnap.exists()) {
        toast.error(`শপ আইডি "${cleanShopId}" পাওয়া যায়নি!`);
        return;
      }

      const shopData = shopSnap.data();
      if (shopData.status === 'suspended') {
        toast.error('আপনার স্টোরটি সাময়িকভাবে স্থগিত (Suspended) করা হয়েছে।');
        return;
      }

      // Match email or mobile against shop record
      const isEmailMatch = shopData.adminEmail && shopData.adminEmail.toLowerCase() === cleanIdent.toLowerCase();
      const isPhoneMatch = shopData.adminPhone && shopData.adminPhone.replace(/\s+/g, '') === cleanIdent.replace(/\s+/g, '');

      // Try direct Shop ID + Email/Mobile + Password verification (Email/Password Auth only — no Anonymous Auth needed)
      if ((isEmailMatch || isPhoneMatch) && shopData.adminPassword && shopData.adminPassword === password) {
        localStorage.setItem(CLIENT_SESSION_KEY, JSON.stringify({
          shopId: cleanShopId,
          email: shopData.adminEmail || '',
          phone: shopData.adminPhone || ''
        }));

        const primaryEmail = shopData.adminEmail || `${cleanShopId}@mahinecommerce.local`;
        const fallbackAuthEmail = `${cleanShopId}.client@mahinecommerce.local`;

        let signedInUser = null;
        try {
          const cred = await login(primaryEmail, password);
          signedInUser = cred.user;
        } catch {
          try {
            const cred = await register(primaryEmail, password);
            signedInUser = cred.user;
          } catch {
            try {
              const cred = await login(fallbackAuthEmail, password);
              signedInUser = cred.user;
            } catch {
              const cred = await register(fallbackAuthEmail, password);
              signedInUser = cred.user;
            }
          }
        }

        if (signedInUser) {
          await loadProfile(signedInUser);
          toast.success('লগইন সফল হয়েছে!');
          navigate('/admin', { replace: true });
          return;
        }
      }

      // Fallback: standard Firebase Email/Password login if user entered email
      if (cleanIdent.includes('@')) {
        const cred = await login(cleanIdent, password);
        localStorage.setItem(CLIENT_SESSION_KEY, JSON.stringify({
          shopId: cleanShopId,
          email: cleanIdent
        }));
        await loadProfile(cred.user);
        toast.success('লগইন সফল হয়েছে!');
        navigate('/admin', { replace: true });
        return;
      }

      toast.error('শপ আইডি, ইমেইল/মোবাইল বা পাসওয়ার্ড সঠিক নয়');
    } catch (err) {
      console.error('Login error:', err);
      toast.error('শপ আইডি, ইমেইল/মোবাইল বা পাসওয়ার্ড সঠিক নয়');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    const cleanEmail = identifier.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      toast.error('রিসেট লিংক পেতে প্রথমে আপনার ইমেইল লিখুন');
      return;
    }
    setResetting(true);
    try {
      await resetPassword(cleanEmail);
      toast.success('পাসওয়ার্ড রিসেট লিংক ইমেইলে পাঠানো হয়েছে! Inbox বা Spam চেক করুন।', { duration: 6000 });
    } catch (err) {
      toast.error('রিসেট লিংক পাঠাতে সমস্যা হয়েছে: ' + (err.message || ''));
    } finally {
      setResetting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', background: isSuperAdminRoute ? 'linear-gradient(135deg, #0f172a 0%, #312e81 100%)' : 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)' }}>
      <div style={{ width: '100%', maxWidth: '420px', background: '#ffffff', borderRadius: '20px', padding: '28px', boxShadow: '0 20px 45px rgba(15,23,42,0.14)', border: '1px solid #e2e8f0' }}>
        <div style={{ textAlign: 'center', marginBottom: '22px' }}>
          <div style={{ width: '54px', height: '54px', margin: '0 auto 10px', borderRadius: '14px', background: isSuperAdminRoute ? '#4f46e5' : '#2563eb', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {isSuperAdminRoute ? <MdAdminPanelSettings size={30} /> : <MdStorefront size={28} />}
          </div>
          <h1 style={{ margin: 0, fontSize: '22px', fontWeight: '900', color: '#0f172a' }}>
            {isSuperAdminRoute ? 'সুপার এডমিন লগইন (MahinERP)' : 'ক্লায়েন্ট এডমিন লগইন (EcomERP)'}
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
            {isSuperAdminRoute ? 'সকল ক্লায়েন্ট স্টোর ও হাইব্রিড ফায়ারবেস নিয়ন্ত্রণ করুন' : 'শপ আইডি, ইমেইল/মোবাইল ও পাসওয়ার্ড দিয়ে প্রবেশ করুন'}
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {isClientAdminRoute && (
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px', color: '#334155' }}>শপ আইডি (Shop ID) *</label>
              <div style={{ position: 'relative' }}>
                <MdBadge size={18} style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  type="text"
                  required
                  value={shopIdInput}
                  onChange={(e) => setShopIdInput(e.target.value)}
                  placeholder="যেমন: mahinshop"
                  style={{ width: '100%', padding: '10px 12px 10px 36px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '14px' }}
                />
              </div>
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px', color: '#334155' }}>
              {isSuperAdminRoute ? 'সুপার এডমিন ইমেইল' : 'ইমেইল বা মোবাইল নম্বর *'}
            </label>
            <div style={{ position: 'relative' }}>
              <MdEmail size={18} style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type={isSuperAdminRoute ? 'email' : 'text'}
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={isSuperAdminRoute ? 'admin@example.com' : 'email@example.com বা 01XXXXXXXXX'}
                style={{ width: '100%', padding: '10px 12px 10px 36px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '14px' }}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px', color: '#334155' }}>পাসওয়ার্ড *</label>
            <div style={{ position: 'relative' }}>
              <MdLock size={18} style={{ position: 'absolute', left: '11px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                style={{ width: '100%', padding: '10px 12px 10px 36px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '14px' }}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{ width: '100%', padding: '12px', borderRadius: '10px', border: 'none', background: isSuperAdminRoute ? '#4f46e5' : '#2563eb', color: '#fff', fontWeight: '800', fontSize: '15px', cursor: 'pointer', marginTop: '4px' }}
          >
            {loading ? 'লগইন হচ্ছে...' : 'লগইন করুন'}
          </button>

          <button
            type="button"
            onClick={handleResetPassword}
            disabled={resetting}
            style={{ background: 'none', border: 'none', color: '#4f46e5', fontSize: '12.5px', fontWeight: '700', cursor: 'pointer', padding: '4px 0', textAlign: 'center' }}
          >
            {resetting ? 'লিংক পাঠানো হচ্ছে...' : 'পাসওয়ার্ড ভুলে গেছেন? ইমেইলে রিসেট লিংক পাঠান'}
          </button>
        </form>

        <div style={{ textAlign: 'center', marginTop: '16px', fontSize: '12px' }}>
          <Link to="/" style={{ color: '#2563eb', fontWeight: '700' }}>← হোমপেজে ফিরে যান</Link>
        </div>
      </div>
    </div>
  );
};

export default Login;
