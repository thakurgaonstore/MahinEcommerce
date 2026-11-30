import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, doc, setDoc, serverTimestamp, getDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { defaultDb } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-hot-toast';
import { MdAdd, MdStorefront, MdLogout, MdCloud, MdSms, MdLogin } from 'react-icons/md';

const SuperAdminDashboard = () => {
  const { logout, impersonateShop } = useAuth();
  const navigate = useNavigate();

  const [shops, setShops] = useState([]);
  const [shopIdInput, setShopIdInput] = useState('');
  const [shopNameInput, setShopNameInput] = useState('');
  const [customDomain, setCustomDomain] = useState('');
  const [dbMode, setDbMode] = useState('shared');
  const [fbConfigJson, setFbConfigJson] = useState('');

  // Platform Cloudinary & SMS defaults
  const [cloudName, setCloudName] = useState('');
  const [uploadPreset, setUploadPreset] = useState('');
  const [smsApiUrl, setSmsApiUrl] = useState('');
  const [smsApiKey, setSmsApiKey] = useState('');
  const [smsSenderId, setSmsSenderId] = useState('');

  // Platform Landing Card Info
  const [landingPhone, setLandingPhone] = useState('+880 1700-000000');
  const [landingEmail, setLandingEmail] = useState('mahin.webservice@gmail.com');
  const [landingDetailsUrl, setLandingDetailsUrl] = useState('https://mahinpos.pages.dev');

  useEffect(() => {
    const unsub = onSnapshot(collection(defaultDb, 'shops'), (snap) => {
      setShops(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    getDoc(doc(defaultDb, 'platform', 'cloudinary')).then((s) => {
      if (s.exists()) {
        setCloudName(s.data().cloudName || '');
        setUploadPreset(s.data().uploadPreset || '');
      }
    }).catch(() => {});
    getDoc(doc(defaultDb, 'platform', 'sms_gateway')).then((s) => {
      if (s.exists()) {
        setSmsApiUrl(s.data().apiUrl || '');
        setSmsApiKey(s.data().apiKey || '');
        setSmsSenderId(s.data().senderId || '');
      }
    }).catch(() => {});
    getDoc(doc(defaultDb, 'platform', 'landing')).then((s) => {
      if (s.exists()) {
        if (s.data().phone) setLandingPhone(s.data().phone);
        if (s.data().email) setLandingEmail(s.data().email);
        if (s.data().detailsUrl) setLandingDetailsUrl(s.data().detailsUrl);
      }
    }).catch(() => {});
    return () => unsub();
  }, []);

  const handleSaveShop = async (e) => {
    e.preventDefault();
    const cleanId = shopIdInput.trim().toLowerCase().replace(/\s+/g, '-');
    if (!cleanId || !shopNameInput.trim()) return;

    let dedicatedFirebaseConfig = null;
    if (dbMode === 'dedicated' && fbConfigJson.trim()) {
      try {
        dedicatedFirebaseConfig = JSON.parse(fbConfigJson);
      } catch {
        toast.error('Dedicated Firebase Config JSON সঠিক নয়');
        return;
      }
    }

    try {
      await setDoc(doc(defaultDb, 'shops', cleanId), {
        shopName: shopNameInput.trim(),
        customDomain: customDomain.trim().toLowerCase(),
        dbMode,
        dedicatedFirebaseConfig,
        updatedAt: serverTimestamp()
      }, { merge: true });
      toast.success('ক্লায়েন্ট স্টোর সংরক্ষিত হয়েছে!');
      setShopIdInput('');
      setShopNameInput('');
      setCustomDomain('');
      setFbConfigJson('');
    } catch {
      toast.error('স্টোর সেভ করতে সমস্যা হয়েছে');
    }
  };

  const handleSavePlatformDefaults = async (e) => {
    e.preventDefault();
    try {
      await setDoc(doc(defaultDb, 'platform', 'cloudinary'), { cloudName: cloudName.trim(), uploadPreset: uploadPreset.trim() }, { merge: true });
      await setDoc(doc(defaultDb, 'platform', 'sms_gateway'), { apiUrl: smsApiUrl.trim(), apiKey: smsApiKey.trim(), senderId: smsSenderId.trim() }, { merge: true });
      await setDoc(doc(defaultDb, 'platform', 'landing'), {
        phone: landingPhone.trim(),
        email: landingEmail.trim(),
        detailsUrl: landingDetailsUrl.trim()
      }, { merge: true });
      toast.success('প্ল্যাটফর্ম Cloudinary, SMS ও ল্যান্ডিং কার্ড সেটিংস সেভ হয়েছে!');
    } catch {
      toast.error('সেভ করতে সমস্যা হয়েছে');
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', padding: '20px' }}>
      <div className="container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h1 style={{ margin: 0, fontSize: '24px', fontWeight: '900' }}>⚡ Mahin Ecommerce — সুপার এডমিন (MahinERP)</h1>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>প্রতি ক্লায়েন্টের জন্য আলাদা Firebase প্রজেক্ট ও কাস্টম ডোমেইন ম্যানেজমেন্ট</p>
          </div>
          <button onClick={() => logout().then(() => navigate('/mahinerp'))} style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <MdLogout /> লগআউট
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px', marginBottom: '22px' }}>
          {/* Add/Edit Client Store */}
          <form onSubmit={handleSaveShop} style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px' }}><MdAdd color="#2563eb" /> নতুন ক্লায়েন্ট স্টোর / হাইব্রিড Firebase</h3>
            <input type="text" required value={shopIdInput} onChange={(e) => setShopIdInput(e.target.value)} placeholder="Shop ID (যেমন: client-fashion)" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            <input type="text" required value={shopNameInput} onChange={(e) => setShopNameInput(e.target.value)} placeholder="দোকানের নাম" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            <input type="text" value={customDomain} onChange={(e) => setCustomDomain(e.target.value)} placeholder="Custom Domain (যেমন: myshop.com)" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            <select value={dbMode} onChange={(e) => setDbMode(e.target.value)} style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: '700' }}>
              <option value="shared">Shared Database (ডিফল্ট)</option>
              <option value="dedicated">Dedicated Firebase Project (ক্লায়েন্টের নিজস্ব DB)</option>
            </select>
            {dbMode === 'dedicated' && (
              <textarea rows={4} value={fbConfigJson} onChange={(e) => setFbConfigJson(e.target.value)} placeholder='{"apiKey":"...","authDomain":"...","projectId":"...","appId":"..."}' style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
            )}
            <button type="submit" style={{ padding: '10px', borderRadius: '8px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: '800', cursor: 'pointer' }}>স্টোর সেভ করুন</button>
          </form>

          {/* Platform Cloudinary & SMS Defaults */}
          <form onSubmit={handleSavePlatformDefaults} style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px' }}><MdCloud color="#059669" /> প্ল্যাটফর্ম Cloudinary ও SMS গেটওয়ে</h3>
            <input type="text" value={cloudName} onChange={(e) => setCloudName(e.target.value)} placeholder="Cloudinary Cloud Name" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            <input type="text" value={uploadPreset} onChange={(e) => setUploadPreset(e.target.value)} placeholder="Cloudinary Unsigned Upload Preset" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            <div style={{ fontSize: '12px', fontWeight: '700', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}><MdSms color="#2563eb" /> Bulk SMS Gateway</div>
            <input type="text" value={smsApiUrl} onChange={(e) => setSmsApiUrl(e.target.value)} placeholder="API URL ({apiKey}, {senderId}, {phone}, {message})" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
            <input type="text" value={smsApiKey} onChange={(e) => setSmsApiKey(e.target.value)} placeholder="SMS API Key" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            <input type="text" value={smsSenderId} onChange={(e) => setSmsSenderId(e.target.value)} placeholder="Sender ID" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            <div style={{ fontSize: '12px', fontWeight: '700', marginTop: '6px' }}>ল্যান্ডিং কার্ড যোগাযোগ ও বিস্তারিত লিংক</div>
            <input type="text" value={landingPhone} onChange={(e) => setLandingPhone(e.target.value)} placeholder="মোবাইল নম্বর" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
            <input type="email" value={landingEmail} onChange={(e) => setLandingEmail(e.target.value)} placeholder="ইমেইল" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
            <input type="url" value={landingDetailsUrl} onChange={(e) => setLandingDetailsUrl(e.target.value)} placeholder="বিস্তারিত জানার লিংক (https://...)" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
            <button type="submit" style={{ padding: '10px', borderRadius: '8px', border: 'none', background: '#059669', color: '#fff', fontWeight: '800', cursor: 'pointer' }}>ডিফল্ট সেটিংস সেভ করুন</button>
          </form>
        </div>

        {/* Client Stores List */}
        <div style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px' }}><MdStorefront color="#2563eb" /> নিবন্ধিত ক্লায়েন্ট স্টোর ({shops.length})</h3>
          <div className="table-responsive">
            <table className="ecom-table" style={{ fontSize: '13px' }}>
              <thead>
                <tr>
                  <th>Shop ID</th>
                  <th>দোকানের নাম</th>
                  <th>Custom Domain</th>
                  <th>Database Mode</th>
                  <th>অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {shops.map((s) => (
                  <tr key={s.id}>
                    <td><b>{s.id}</b></td>
                    <td>{s.shopName || '—'}</td>
                    <td>{s.customDomain || '—'}</td>
                    <td><span style={{ padding: '2px 8px', borderRadius: '6px', background: s.dbMode === 'dedicated' ? '#ecfdf5' : '#f1f5f9', color: s.dbMode === 'dedicated' ? '#047857' : '#475569', fontSize: '11px', fontWeight: '700' }}>{s.dbMode || 'shared'}</span></td>
                    <td>
                      <button onClick={() => { impersonateShop(s); navigate('/admin'); }} style={{ padding: '6px 12px', borderRadius: '8px', border: 'none', background: '#2563eb', color: '#fff', fontSize: '12px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <MdLogin /> এডমিনে প্রবেশ
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SuperAdminDashboard;
