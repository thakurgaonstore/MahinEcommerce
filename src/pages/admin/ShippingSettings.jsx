import React, { useState, useEffect } from 'react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import { BANGLADESH_DISTRICTS } from '../../data/bangladeshDistricts';
import { toast } from 'react-hot-toast';
import { MdLocalShipping, MdSave, MdSearch } from 'react-icons/md';

const ShippingSettings = () => {
  const { userProfile } = useAuth();
  const shopId = userProfile?.shopId || 'main-shop';

  const [defaultCharge, setDefaultCharge] = useState('120');
  const [freeShippingAbove, setFreeShippingAbove] = useState('0');
  const [districtCharges, setDistrictCharges] = useState({});
  const [districtSearch, setDistrictSearch] = useState('');

  // Courier API Credentials
  const [steadfast, setSteadfast] = useState({ enabled: false, apiKey: '', secretKey: '' });
  const [pathao, setPathao] = useState({ enabled: false, clientId: '', clientSecret: '', storeId: '' });
  const [redx, setRedx] = useState({ enabled: false, token: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!shopId) return;
    getDoc(doc(db, 'shops', shopId, 'settings', 'shipping')).then((snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setDefaultCharge(String(d.defaultCharge ?? 120));
        setFreeShippingAbove(String(d.freeShippingAbove ?? 0));
        setDistrictCharges(d.districtCharges || {});
      }
    }).catch(() => {});

    getDoc(doc(db, 'shops', shopId, 'private_secrets', 'shipping')).then((snap) => {
      if (snap.exists()) {
        const d = snap.data();
        if (d.steadfast) setSteadfast(d.steadfast);
        if (d.pathao) setPathao(d.pathao);
        if (d.redx) setRedx(d.redx);
      }
    }).catch(() => {});
  }, [shopId]);

  const handleDistrictChargeChange = (distName, val) => {
    setDistrictCharges((prev) => {
      const next = { ...prev };
      if (val === '') delete next[distName];
      else next[distName] = Number(val);
      return next;
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await setDoc(doc(db, 'shops', shopId, 'settings', 'shipping'), {
        defaultCharge: Number(defaultCharge) || 0,
        freeShippingAbove: Number(freeShippingAbove) || 0,
        districtCharges,
        updatedAt: serverTimestamp()
      }, { merge: true });

      await setDoc(doc(db, 'shops', shopId, 'private_secrets', 'shipping'), {
        steadfast,
        pathao,
        redx,
        updatedAt: serverTimestamp()
      }, { merge: true });
      toast.success('৬৪ জেলা শিপিং চার্জ ও কুরিয়ার API সেভ হয়েছে!');
    } catch {
      toast.error('সেভ করতে সমস্যা হয়েছে');
    } finally {
      setSaving(false);
    }
  };

  const filteredDistricts = BANGLADESH_DISTRICTS.filter((d) => {
    if (!districtSearch.trim()) return true;
    const q = districtSearch.toLowerCase();
    return d.nameEn.toLowerCase().includes(q) || d.nameBn.includes(districtSearch);
  });

  return (
    <form onSubmit={handleSave}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: '900', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <MdLocalShipping color="#2563eb" /> ৬৪ জেলা শিপিং চার্জ ও কুরিয়ার API
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>যেকোনো জেলার আলাদা ডেলিভারি চার্জ সেট করুন; বাকি সব জেলায় ডিফল্ট চার্জ প্রযোজ্য হবে</p>
        </div>
        <button type="submit" disabled={saving} style={{ padding: '10px 20px', borderRadius: '10px', border: 'none', background: '#059669', color: '#fff', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <MdSave size={18} /> {saving ? 'সেভ হচ্ছে...' : 'সব সেভ করুন'}
        </button>
      </div>

      {/* Default Shipping & Free Shipping */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px', marginBottom: '20px', background: '#fff', padding: '18px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>ডিফল্ট শিপিং চার্জ (সারাদেশ - ৳)</label>
          <input type="number" value={defaultCharge} onChange={(e) => setDefaultCharge(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1.5px solid #2563eb', fontWeight: '800', fontSize: '15px' }} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>ফ্রি ডেলিভারি (সর্বনিম্ন অর্ডার ৳, 0 = বন্ধ)</label>
          <input type="number" value={freeShippingAbove} onChange={(e) => setFreeShippingAbove(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: '700', fontSize: '15px' }} />
        </div>
      </div>

      {/* Courier API Integrations */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        <div style={{ background: '#fff', padding: '16px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '800', marginBottom: '10px' }}>
            <input type="checkbox" checked={steadfast.enabled} onChange={(e) => setSteadfast({ ...steadfast, enabled: e.target.checked })} /> Steadfast Courier API
          </label>
          <input type="text" value={steadfast.apiKey} onChange={(e) => setSteadfast({ ...steadfast, apiKey: e.target.value })} placeholder="API Key" style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '6px', fontSize: '12px' }} />
          <input type="text" value={steadfast.secretKey} onChange={(e) => setSteadfast({ ...steadfast, secretKey: e.target.value })} placeholder="Secret Key" style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
        </div>

        <div style={{ background: '#fff', padding: '16px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '800', marginBottom: '10px' }}>
            <input type="checkbox" checked={pathao.enabled} onChange={(e) => setPathao({ ...pathao, enabled: e.target.checked })} /> Pathao Courier API
          </label>
          <input type="text" value={pathao.clientId} onChange={(e) => setPathao({ ...pathao, clientId: e.target.value })} placeholder="Client ID" style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '6px', fontSize: '12px' }} />
          <input type="text" value={pathao.clientSecret} onChange={(e) => setPathao({ ...pathao, clientSecret: e.target.value })} placeholder="Client Secret" style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '6px', fontSize: '12px' }} />
          <input type="text" value={pathao.storeId} onChange={(e) => setPathao({ ...pathao, storeId: e.target.value })} placeholder="Store ID" style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
        </div>

        <div style={{ background: '#fff', padding: '16px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '800', marginBottom: '10px' }}>
            <input type="checkbox" checked={redx.enabled} onChange={(e) => setRedx({ ...redx, enabled: e.target.checked })} /> RedX Courier API
          </label>
          <input type="text" value={redx.token} onChange={(e) => setRedx({ ...redx, token: e.target.value })} placeholder="API Access Token" style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
        </div>
      </div>

      {/* 64 Districts Custom Shipping Charge Grid */}
      <div style={{ background: '#fff', padding: '18px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800' }}>বাংলাদেশের ৬৪ জেলার আলাদা শিপিং চার্জ (খালি রাখলে ডিফল্ট {defaultCharge}৳)</h3>
          <div style={{ position: 'relative', minWidth: '220px' }}>
            <MdSearch size={17} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input type="text" value={districtSearch} onChange={(e) => setDistrictSearch(e.target.value)} placeholder="জেলা খুঁজুন..." style={{ width: '100%', padding: '7px 10px 7px 32px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', gap: '10px', maxHeight: '420px', overflowY: 'auto' }}>
          {filteredDistricts.map((d) => (
            <div key={d.nameEn} style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #e2e8f0', background: districtCharges[d.nameEn] !== undefined ? '#eff6ff' : '#f8fafc' }}>
              <div style={{ fontSize: '12px', fontWeight: '700', color: '#0f172a', marginBottom: '4px' }}>{d.nameBn} ({d.nameEn})</div>
              <input
                type="number"
                value={districtCharges[d.nameEn] ?? ''}
                onChange={(e) => handleDistrictChargeChange(d.nameEn, e.target.value)}
                placeholder={`ডিফল্ট ${defaultCharge}`}
                style={{ width: '100%', padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px' }}
              />
            </div>
          ))}
        </div>
      </div>
    </form>
  );
};

export default ShippingSettings;
