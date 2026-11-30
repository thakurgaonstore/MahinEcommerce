import React, { useState, useEffect } from 'react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import { uploadToCloudinary } from '../../utils/cloudinaryHelper';
import { toast } from 'react-hot-toast';
import { MdPayment, MdSave } from 'react-icons/md';

const PaymentSettings = () => {
  const { userProfile } = useAuth();
  const shopId = userProfile?.shopId || 'main-shop';

  const [shopConfig, setShopConfig] = useState(null);
  const [cod, setCod] = useState({ enabled: true });
  const [bkash, setBkash] = useState({ enabled: true, number: '', appKey: '', appSecret: '', username: '', password: '', sandbox: true });
  const [shurjopay, setShurjopay] = useState({ enabled: false, username: '', password: '', prefix: '', sandbox: true });
  const [sslcommerz, setSslcommerz] = useState({ enabled: false, storeId: '', storePass: '', sandbox: true });
  const [banglaqr, setBanglaqr] = useState({ enabled: false, qrUrl: '', merchantInfo: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!shopId) return;
    getDoc(doc(db, 'shops', shopId)).then((s) => { if (s.exists()) setShopConfig(s.data()); }).catch(() => {});
    getDoc(doc(db, 'shops', shopId, 'settings', 'payments')).then((snap) => {
      if (snap.exists()) {
        const d = snap.data();
        if (d.cod) setCod(d.cod);
        if (d.bkash) setBkash((p) => ({ ...p, ...d.bkash }));
        if (d.shurjopay) setShurjopay((p) => ({ ...p, ...d.shurjopay }));
        if (d.sslcommerz) setSslcommerz((p) => ({ ...p, ...d.sslcommerz }));
        if (d.banglaqr) setBanglaqr((p) => ({ ...p, ...d.banglaqr }));
      }
    }).catch(() => {});

    getDoc(doc(db, 'shops', shopId, 'private_secrets', 'payments')).then((snap) => {
      if (snap.exists()) {
        const d = snap.data();
        if (d.bkash) setBkash((p) => ({ ...p, ...d.bkash }));
        if (d.shurjopay) setShurjopay((p) => ({ ...p, ...d.shurjopay }));
        if (d.sslcommerz) setSslcommerz((p) => ({ ...p, ...d.sslcommerz }));
      }
    }).catch(() => {});
  }, [shopId]);

  const handleQrUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadToCloudinary(file, shopConfig);
      setBanglaqr((p) => ({ ...p, qrUrl: url }));
      toast.success('BanglaQR ছবি আপলোড হয়েছে!');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await setDoc(doc(db, 'shops', shopId, 'settings', 'payments'), {
        cod,
        bkash: { enabled: bkash.enabled, number: bkash.number },
        shurjopay: { enabled: shurjopay.enabled },
        sslcommerz: { enabled: sslcommerz.enabled },
        banglaqr,
        updatedAt: serverTimestamp()
      }, { merge: true });

      await setDoc(doc(db, 'shops', shopId, 'private_secrets', 'payments'), {
        bkash,
        shurjopay,
        sslcommerz,
        updatedAt: serverTimestamp()
      }, { merge: true });
      toast.success('পেমেন্ট গেটওয়ে সেটিংস সেভ হয়েছে!');
    } catch {
      toast.error('সেভ করতে সমস্যা হয়েছে');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: '900', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <MdPayment color="#059669" /> পেমেন্ট সিস্টেম (bKash / ShurjoPay / SSLCommerz / BanglaQR)
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>সক্রিয় করা পেমেন্ট মাধ্যমগুলো চেকআউট পেজে দেখাবে</p>
        </div>
        <button type="submit" disabled={saving} style={{ padding: '10px 20px', borderRadius: '10px', border: 'none', background: '#059669', color: '#fff', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <MdSave size={18} /> {saving ? 'সেভ হচ্ছে...' : 'সব সেভ করুন'}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
        <div style={{ background: '#fff', padding: '18px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '800', fontSize: '15px' }}>
            <input type="checkbox" checked={cod.enabled} onChange={(e) => setCod({ enabled: e.target.checked })} /> ক্যাশ অন ডেলিভারি (COD)
          </label>
          <p style={{ fontSize: '12px', color: '#64748b', marginTop: '6px' }}>পণ্য হাতে পেয়ে টাকা পরিশোধ করার অপশন চালু/বন্ধ করুন।</p>
        </div>

        <div style={{ background: '#fff', padding: '18px', borderRadius: '14px', border: '1px solid #fecdd3' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '800', fontSize: '15px', color: '#be123c', marginBottom: '10px' }}>
            <input type="checkbox" checked={bkash.enabled} onChange={(e) => setBkash({ ...bkash, enabled: e.target.checked })} /> বিকাশ (bKash Merchant / PGW)
          </label>
          <input type="text" value={bkash.number} onChange={(e) => setBkash({ ...bkash, number: e.target.value })} placeholder="bKash Merchant / Personal Number" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '6px', fontSize: '12px' }} />
          <input type="text" value={bkash.appKey} onChange={(e) => setBkash({ ...bkash, appKey: e.target.value })} placeholder="App Key (API)" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '6px', fontSize: '12px' }} />
          <input type="password" value={bkash.appSecret} onChange={(e) => setBkash({ ...bkash, appSecret: e.target.value })} placeholder="App Secret (API)" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
        </div>

        <div style={{ background: '#fff', padding: '18px', borderRadius: '14px', border: '1px solid #bfdbfe' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '800', fontSize: '15px', color: '#1d4ed8', marginBottom: '10px' }}>
            <input type="checkbox" checked={shurjopay.enabled} onChange={(e) => setShurjopay({ ...shurjopay, enabled: e.target.checked })} /> সূর্যপে (ShurjoPay)
          </label>
          <input type="text" value={shurjopay.username} onChange={(e) => setShurjopay({ ...shurjopay, username: e.target.value })} placeholder="Merchant Username" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '6px', fontSize: '12px' }} />
          <input type="password" value={shurjopay.password} onChange={(e) => setShurjopay({ ...shurjopay, password: e.target.value })} placeholder="Merchant Password" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '6px', fontSize: '12px' }} />
          <input type="text" value={shurjopay.prefix} onChange={(e) => setShurjopay({ ...shurjopay, prefix: e.target.value })} placeholder="Order Prefix (e.g. MAHIN)" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
        </div>

        <div style={{ background: '#fff', padding: '18px', borderRadius: '14px', border: '1px solid #a7f3d0' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '800', fontSize: '15px', color: '#047857', marginBottom: '10px' }}>
            <input type="checkbox" checked={sslcommerz.enabled} onChange={(e) => setSslcommerz({ ...sslcommerz, enabled: e.target.checked })} /> SSLCommerz
          </label>
          <input type="text" value={sslcommerz.storeId} onChange={(e) => setSslcommerz({ ...sslcommerz, storeId: e.target.value })} placeholder="Store ID" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '6px', fontSize: '12px' }} />
          <input type="password" value={sslcommerz.storePass} onChange={(e) => setSslcommerz({ ...sslcommerz, storePass: e.target.value })} placeholder="Store Password" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
        </div>

        <div style={{ background: '#fff', padding: '18px', borderRadius: '14px', border: '1px solid #ddd6fe' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '800', fontSize: '15px', color: '#6d28d9', marginBottom: '10px' }}>
            <input type="checkbox" checked={banglaqr.enabled} onChange={(e) => setBanglaqr({ ...banglaqr, enabled: e.target.checked })} /> BanglaQR
          </label>
          <input type="file" accept="image/*" onChange={handleQrUpload} style={{ marginBottom: '8px', fontSize: '12px' }} />
          {banglaqr.qrUrl && <img src={banglaqr.qrUrl} alt="BanglaQR" style={{ height: '90px', borderRadius: '8px', display: 'block', marginBottom: '8px' }} />}
          <input type="text" value={banglaqr.merchantInfo} onChange={(e) => setBanglaqr({ ...banglaqr, merchantInfo: e.target.value })} placeholder="Merchant Name / Account Note" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
        </div>
      </div>
    </form>
  );
};

export default PaymentSettings;
