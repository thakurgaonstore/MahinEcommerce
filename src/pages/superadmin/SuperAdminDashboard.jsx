import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, doc, setDoc, updateDoc, increment, serverTimestamp, getDoc } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import { defaultDb, primaryFirebaseConfig } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import { SMS_PROVIDERS } from '../../utils/smsHelper';
import { uploadBackupToPlatformCloudinary, downloadShopBackupJson, runScheduledBackupIfDue } from '../../utils/backupManager';
import { formatDateTime } from '../../utils/formatters';
import { toast } from 'react-hot-toast';
import {
  MdAdd,
  MdStorefront,
  MdLogout,
  MdCloud,
  MdSms,
  MdLogin,
  MdBackup,
  MdDownload,
  MdPersonAdd
} from 'react-icons/md';

const SuperAdminDashboard = () => {
  const { logout, impersonateShop } = useAuth();
  const navigate = useNavigate();

  const [shops, setShops] = useState([]);
  const [shopIdInput, setShopIdInput] = useState('');
  const [shopNameInput, setShopNameInput] = useState('');
  const [customDomain, setCustomDomain] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [initialSmsBalance, setInitialSmsBalance] = useState('100');
  const [backupSchedule, setBackupSchedule] = useState('weekly');
  const [dbMode, setDbMode] = useState('shared');
  const [fbConfigJson, setFbConfigJson] = useState('');
  const [creatingShop, setCreatingShop] = useState(false);

  // Platform Cloudinary & SMS defaults
  const [cloudName, setCloudName] = useState('');
  const [uploadPreset, setUploadPreset] = useState('');
  const [smsProvider, setSmsProvider] = useState('bulksmsbd');
  const [smsApiUrl, setSmsApiUrl] = useState('');
  const [smsApiKey, setSmsApiKey] = useState('');
  const [smsSenderId, setSmsSenderId] = useState('');

  // Platform Landing Card Info
  const [landingPhone, setLandingPhone] = useState('+880 1700-000000');
  const [landingEmail, setLandingEmail] = useState('mahin.webservice@gmail.com');
  const [landingDetailsUrl, setLandingDetailsUrl] = useState('https://mahinpos.pages.dev');

  const [backingUpId, setBackingUpId] = useState(null);

  useEffect(() => {
    const unsub = onSnapshot(collection(defaultDb, 'shops'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setShops(list);
      // Silently run due scheduled backups
      list.forEach((s) => {
        runScheduledBackupIfDue(s).catch(() => {});
      });
    });

    getDoc(doc(defaultDb, 'platform', 'cloudinary')).then((s) => {
      if (s.exists()) {
        setCloudName(s.data().cloudName || '');
        setUploadPreset(s.data().uploadPreset || '');
      }
    }).catch(() => {});

    getDoc(doc(defaultDb, 'platform', 'sms_gateway')).then((s) => {
      if (s.exists()) {
        setSmsProvider(s.data().provider || 'bulksmsbd');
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

  const createClientAuthAccount = async (email, password, shopId, shopName) => {
    const appName = 'secondary_auth_creator';
    const existing = getApps().find((a) => a.name === appName);
    const secApp = existing || initializeApp(primaryFirebaseConfig, appName);
    const secAuth = getAuth(secApp);

    const cred = await createUserWithEmailAndPassword(secAuth, email, password);
    await setDoc(doc(defaultDb, 'users', cred.user.uid), {
      email,
      shopId,
      shopName,
      role: 'shop_admin',
      createdAt: serverTimestamp()
    });
    await signOut(secAuth);
  };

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

    setCreatingShop(true);
    try {
      if (adminEmail.trim() && adminPassword.trim()) {
        if (adminPassword.trim().length < 6) {
          toast.error('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে');
          setCreatingShop(false);
          return;
        }
        await createClientAuthAccount(adminEmail.trim(), adminPassword.trim(), cleanId, shopNameInput.trim());
      }

      const payload = {
        shopName: shopNameInput.trim(),
        customDomain: customDomain.trim().toLowerCase(),
        dbMode,
        dedicatedFirebaseConfig,
        backupSchedule,
        smsBalance: Number(initialSmsBalance) || 0,
        updatedAt: serverTimestamp()
      };
      if (adminEmail.trim()) payload.adminEmail = adminEmail.trim();

      await setDoc(doc(defaultDb, 'shops', cleanId), payload, { merge: true });
      toast.success(`ক্লায়েন্ট স্টোর "${cleanId}" ও লগইন অ্যাকাউন্ট সংরক্ষিত হয়েছে!`);
      setShopIdInput('');
      setShopNameInput('');
      setCustomDomain('');
      setAdminEmail('');
      setAdminPassword('');
      setFbConfigJson('');
    } catch (err) {
      console.error('Save shop error:', err);
      toast.error(err.message || 'স্টোর সেভ করতে সমস্যা হয়েছে');
    } finally {
      setCreatingShop(false);
    }
  };

  const handleAdjustSms = async (shopId, delta) => {
    try {
      await updateDoc(doc(defaultDb, 'shops', shopId), {
        smsBalance: increment(delta)
      });
      toast.success(`SMS ব্যালেন্স ${delta > 0 ? '+' + delta : delta} আপডেট হয়েছে`);
    } catch {
      toast.error('SMS আপডেট করতে সমস্যা হয়েছে');
    }
  };

  const handleChangeBackupSchedule = async (shopId, schedule) => {
    try {
      await updateDoc(doc(defaultDb, 'shops', shopId), { backupSchedule: schedule });
      toast.success(`ব্যাকআপ শিডিউল "${schedule}" করা হয়েছে`);
    } catch {
      toast.error('শিডিউল আপডেট ব্যর্থ হয়েছে');
    }
  };

  const handleCloudinaryBackup = async (shop) => {
    setBackingUpId(shop.id);
    try {
      const res = await uploadBackupToPlatformCloudinary(shop);
      toast.success(`ব্যাকআপ (${res.fileName}) Cloudinary-তে সেভ হয়েছে!`);
    } catch (err) {
      toast.error(err.message || 'ব্যাকআপ ব্যর্থ হয়েছে');
    } finally {
      setBackingUpId(null);
    }
  };

  const handleLocalJsonBackup = async (shop) => {
    try {
      const fileName = await downloadShopBackupJson(shop);
      toast.success(`${fileName} ডাউনলোড হয়েছে!`);
    } catch {
      toast.error('ডাউনলোড ব্যর্থ হয়েছে');
    }
  };

  const handleSavePlatformDefaults = async (e) => {
    e.preventDefault();
    try {
      await setDoc(doc(defaultDb, 'platform', 'cloudinary'), {
        cloudName: cloudName.trim(),
        uploadPreset: uploadPreset.trim()
      }, { merge: true });

      await setDoc(doc(defaultDb, 'platform', 'sms_gateway'), {
        provider: smsProvider,
        apiUrl: smsApiUrl.trim(),
        apiKey: smsApiKey.trim(),
        senderId: smsSenderId.trim()
      }, { merge: true });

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
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>ক্লায়েন্ট লগইন তৈরি, হাইব্রিড ফায়ারবেস, SMS বরাদ্দ এবং Cloudinary অটো-ব্যাকআপ</p>
          </div>
          <button onClick={() => logout().then(() => navigate('/mahinerp'))} style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}>
            <MdLogout /> লগআউট
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px', marginBottom: '22px' }}>
          {/* Add/Edit Client Store + Login Credentials */}
          <form onSubmit={handleSaveShop} style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <MdAdd color="#2563eb" /> নতুন ক্লায়েন্ট স্টোর ও লগইন তৈরি
            </h3>
            <input type="text" required value={shopIdInput} onChange={(e) => setShopIdInput(e.target.value)} placeholder="Shop ID (যেমন: client-fashion)" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            <input type="text" required value={shopNameInput} onChange={(e) => setShopNameInput(e.target.value)} placeholder="দোকানের নাম" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            <input type="text" value={customDomain} onChange={(e) => setCustomDomain(e.target.value)} placeholder="Custom Domain (যেমন: myshop.com)" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />

            <div style={{ background: '#eff6ff', padding: '10px', borderRadius: '10px', border: '1px solid #bfdbfe', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '12px', fontWeight: '800', color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <MdPersonAdd size={16} /> ক্লায়েন্ট এডমিন লগইন (/ecomerp)
              </div>
              <input type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="Client Admin Email" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }} />
              <input type="password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} placeholder="Client Admin Password (min 6 chars)" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <label style={{ fontSize: '11px', fontWeight: '700', color: '#475569' }}>প্রাথমিক SMS বরাদ্দ</label>
                <input type="number" value={initialSmsBalance} onChange={(e) => setInitialSmsBalance(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              </div>
              <div>
                <label style={{ fontSize: '11px', fontWeight: '700', color: '#475569' }}>অটো ব্যাকআপ শিডিউল</label>
                <select value={backupSchedule} onChange={(e) => setBackupSchedule(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: '700' }}>
                  <option value="off">বন্ধ (Off)</option>
                  <option value="daily">প্রতিদিন (Daily)</option>
                  <option value="weekly">সাপ্তাহিক (Weekly)</option>
                </select>
              </div>
            </div>

            <select value={dbMode} onChange={(e) => setDbMode(e.target.value)} style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: '700' }}>
              <option value="shared">Shared Database (ডিফল্ট)</option>
              <option value="dedicated">Dedicated Firebase Project (ক্লায়েন্টের নিজস্ব DB)</option>
            </select>
            {dbMode === 'dedicated' && (
              <textarea rows={3} value={fbConfigJson} onChange={(e) => setFbConfigJson(e.target.value)} placeholder='{"apiKey":"...","authDomain":"...","projectId":"...","appId":"..."}' style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
            )}
            <button type="submit" disabled={creatingShop} style={{ padding: '11px', borderRadius: '8px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: '800', cursor: 'pointer' }}>
              {creatingShop ? 'সেভ হচ্ছে...' : 'স্টোর ও লগইন সেভ করুন'}
            </button>
          </form>

          {/* Platform Cloudinary, 3 BD SMS Providers & Landing Card Defaults */}
          <form onSubmit={handleSavePlatformDefaults} style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <MdCloud color="#059669" /> প্ল্যাটফর্ম Cloudinary ও SMS গেটওয়ে
            </h3>
            <input type="text" value={cloudName} onChange={(e) => setCloudName(e.target.value)} placeholder="Cloudinary Cloud Name" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            <input type="text" value={uploadPreset} onChange={(e) => setUploadPreset(e.target.value)} placeholder="Cloudinary Unsigned Upload Preset" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />

            <div style={{ fontSize: '12px', fontWeight: '800', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px', color: '#2563eb' }}>
              <MdSms /> বাংলাদেশের ৩টি Bulk SMS প্রোভাইডার
            </div>
            <select value={smsProvider} onChange={(e) => setSmsProvider(e.target.value)} style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: '700', fontSize: '13px' }}>
              {Object.values(SMS_PROVIDERS).map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            {smsProvider === 'custom' && (
              <input type="text" value={smsApiUrl} onChange={(e) => setSmsApiUrl(e.target.value)} placeholder="Custom API URL ({apiKey}, {senderId}, {phone}, {message})" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <input type="text" value={smsApiKey} onChange={(e) => setSmsApiKey(e.target.value)} placeholder="SMS API Key" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
              <input type="text" value={smsSenderId} onChange={(e) => setSmsSenderId(e.target.value)} placeholder="Sender ID" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
            </div>

            <div style={{ fontSize: '12px', fontWeight: '700', marginTop: '4px' }}>ল্যান্ডিং কার্ড যোগাযোগ ও বিস্তারিত লিংক</div>
            <input type="text" value={landingPhone} onChange={(e) => setLandingPhone(e.target.value)} placeholder="মোবাইল নম্বর" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
            <input type="email" value={landingEmail} onChange={(e) => setLandingEmail(e.target.value)} placeholder="ইমেইল" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
            <input type="url" value={landingDetailsUrl} onChange={(e) => setLandingDetailsUrl(e.target.value)} placeholder="বিস্তারিত জানার লিংক (https://...)" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
            <button type="submit" style={{ padding: '10px', borderRadius: '8px', border: 'none', background: '#059669', color: '#fff', fontWeight: '800', cursor: 'pointer' }}>
              ডিফল্ট সেটিংস সেভ করুন
            </button>
          </form>
        </div>

        {/* Client Stores List with SMS Allocation & Cloudinary Backup */}
        <div style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <MdStorefront color="#2563eb" /> নিবন্ধিত ক্লায়েন্ট স্টোর ({shops.length})
          </h3>
          <div className="table-responsive">
            <table className="ecom-table" style={{ fontSize: '13px' }}>
              <thead>
                <tr>
                  <th>Shop ID ও লগইন ইমেইল</th>
                  <th>ডোমেইন ও DB</th>
                  <th>SMS বরাদ্দ (কমান / বাড়ান)</th>
                  <th>Cloudinary ব্যাকআপ (.json)</th>
                  <th>অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {shops.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <b>{s.id}</b> — {s.shopName || '—'}
                      <div style={{ fontSize: '11px', color: '#64748b' }}>লগইন: {s.adminEmail || '—'}</div>
                    </td>
                    <td>
                      <div>{s.customDomain || '—'}</div>
                      <span style={{ padding: '2px 7px', borderRadius: '6px', background: s.dbMode === 'dedicated' ? '#ecfdf5' : '#f1f5f9', color: s.dbMode === 'dedicated' ? '#047857' : '#475569', fontSize: '11px', fontWeight: '700' }}>
                        {s.dbMode || 'shared'}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: '800', fontSize: '14px', color: '#0f172a', marginBottom: '4px' }}>
                        {Number(s.smsBalance) || 0} SMS
                        {s.smsGateway?.apiKey && <span style={{ marginLeft: '6px', fontSize: '10px', color: '#059669' }}>(নিজস্ব API)</span>}
                      </div>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button onClick={() => handleAdjustSms(s.id, 100)} style={{ padding: '2px 7px', borderRadius: '5px', border: '1px solid #a7f3d0', background: '#ecfdf5', color: '#047857', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>+100</button>
                        <button onClick={() => handleAdjustSms(s.id, 500)} style={{ padding: '2px 7px', borderRadius: '5px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1d4ed8', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>+500</button>
                        <button onClick={() => handleAdjustSms(s.id, -100)} style={{ padding: '2px 7px', borderRadius: '5px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}>-100</button>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '5px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '4px' }}>
                        <select value={s.backupSchedule || 'off'} onChange={(e) => handleChangeBackupSchedule(s.id, e.target.value)} style={{ padding: '3px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '11px', fontWeight: '700' }}>
                          <option value="off">Off</option>
                          <option value="daily">Daily</option>
                          <option value="weekly">Weekly</option>
                        </select>
                        <button onClick={() => handleCloudinaryBackup(s)} disabled={backingUpId === s.id} style={{ padding: '4px 8px', borderRadius: '6px', border: 'none', background: '#059669', color: '#fff', fontSize: '11px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <MdBackup size={13} /> {backingUpId === s.id ? '...' : 'Cloud'}
                        </button>
                        <button onClick={() => handleLocalJsonBackup(s)} title="JSON ডাউনলোড" style={{ padding: '4px 7px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '11px', cursor: 'pointer' }}>
                          <MdDownload size={13} />
                        </button>
                      </div>
                      {s.lastBackupAt && (
                        <div style={{ fontSize: '10px', color: '#64748b' }}>
                          শেষ: {formatDateTime(s.lastBackupAt)}
                          {s.lastBackupUrl && (
                            <> • <a href={s.lastBackupUrl} target="_blank" rel="noreferrer" style={{ color: '#2563eb', fontWeight: '700' }}>লিংক</a></>
                          )}
                        </div>
                      )}
                    </td>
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
