import React, { useState, useEffect } from 'react';
import {
  collection,
  onSnapshot,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  increment,
  serverTimestamp,
  getDoc
} from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
import { defaultAuth, defaultDb, primaryFirebaseConfig } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import { SMS_PROVIDERS, sendStoreSMS } from '../../utils/smsHelper';
import { uploadToCloudinary } from '../../utils/cloudinaryHelper';
import { uploadBackupToPlatformCloudinary, downloadShopBackupJson, runScheduledBackupIfDue } from '../../utils/backupManager';
import { formatDateTime } from '../../utils/formatters';
import { toast } from 'react-hot-toast';
import {
  MdDashboard,
  MdStorefront,
  MdFlashOn,
  MdCloudUpload,
  MdSms,
  MdPersonAdd,
  MdSettings,
  MdLogout,
  MdLogin,
  MdEdit,
  MdDelete,
  MdPauseCircle,
  MdPlayCircle,
  MdDownload,
  MdBackup,
  MdLockReset,
  MdCheckCircle,
  MdCancel,
  MdMenu,
  MdClose
} from 'react-icons/md';

const SuperAdminDashboard = () => {
  const { logout, impersonateShop, currentUser, changeOwnPassword } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'clients' | 'hybrid' | 'backup' | 'sms' | 'onboard' | 'global'
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [shops, setShops] = useState([]);
  const [backingUpId, setBackingUpId] = useState(null);

  // Onboard New Store Form
  const [shopIdInput, setShopIdInput] = useState('');
  const [shopNameInput, setShopNameInput] = useState('');
  const [customDomain, setCustomDomain] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [expiryDate, setExpiryDate] = useState('2027-12-31');
  const [initialSmsBalance, setInitialSmsBalance] = useState('100');
  const [backupSchedule, setBackupSchedule] = useState('weekly');
  const [dbMode, setDbMode] = useState('shared');
  const [fbConfigJson, setFbConfigJson] = useState('');
  const [creatingShop, setCreatingShop] = useState(false);

  // Edit Store Modal
  const [editingShop, setEditingShop] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);

  // Platform Cloudinary & SMS Defaults
  const [cloudName, setCloudName] = useState('');
  const [uploadPreset, setUploadPreset] = useState('');
  const [backupFreq, setBackupFreq] = useState('weekly');
  const [backupDay, setBackupDay] = useState('5'); // 5 = Friday
  const [backupTime, setBackupTime] = useState('00:00');
  const [smsProvider, setSmsProvider] = useState('bulksmsbd');
  const [smsApiUrl, setSmsApiUrl] = useState('');
  const [smsApiKey, setSmsApiKey] = useState('');
  const [smsSenderId, setSmsSenderId] = useState('');
  const [testSmsPhone, setTestSmsPhone] = useState('');
  const [testSmsMsg, setTestSmsMsg] = useState('Mahin Ecommerce Master SMS Gateway Test OK!');

  // Global Settings: Landing Card + Client Footer Credit
  const [landingTitle, setLandingTitle] = useState('Mahin Ecommerce');
  const [landingSubtitle, setLandingSubtitle] = useState('ক্লাউড মাল্টি-টেন্যান্ট ই-কমার্স প্ল্যাটফর্ম');
  const [landingDesc, setLandingDesc] = useState('নিজস্ব ডোমেইন, ডেডিকেটেড ফায়ারবেস, ৬৪ জেলা শিপিং ও অটো পেমেন্ট গেটওয়ে সহ আধুনিক ই-কমার্স সলিউশন।');
  const [landingPhone, setLandingPhone] = useState('+880 1811-544992');
  const [landingWhatsapp, setLandingWhatsapp] = useState('8801811544992');
  const [landingEmail, setLandingEmail] = useState('shopthakurgaon@gmail.com');
  const [landingAddress, setLandingAddress] = useState('ঠাকুরগাঁও সদর, বাংলাদেশ');
  const [landingDetailsLabel, setLandingDetailsLabel] = useState('বিস্তারিত জানতে ও ডেমো দেখতে ক্লিক করুন');
  const [landingDetailsUrl, setLandingDetailsUrl] = useState('https://mahinecommerce.pages.dev');
  const [landingLogoUrl, setLandingLogoUrl] = useState('');
  const [landingFaviconUrl, setLandingFaviconUrl] = useState('');
  const [footerCreditText, setFooterCreditText] = useState('Powered by Mahin Ecommerce');
  const [footerCreditUrl, setFooterCreditUrl] = useState('https://mahinecommerce.pages.dev');
  const [newSuperPass, setNewSuperPass] = useState('');
  const [changingSuperPass, setChangingSuperPass] = useState(false);

  useEffect(() => {
    let globalSched = { frequency: 'weekly', dayOfWeek: 5, time: '00:00' };
    getDoc(doc(defaultDb, 'platform', 'backup_schedule')).then((s) => {
      if (s.exists()) {
        const d = s.data();
        globalSched = d;
        if (d.frequency) setBackupFreq(d.frequency);
        if (d.dayOfWeek !== undefined) setBackupDay(String(d.dayOfWeek));
        if (d.time) setBackupTime(d.time);
      }
    }).catch(() => {});

    const unsub = onSnapshot(collection(defaultDb, 'shops'), (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setShops(list);
      list.forEach((s) => runScheduledBackupIfDue(s, globalSched).catch(() => {}));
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
        const d = s.data();
        if (d.title) setLandingTitle(d.title);
        if (d.subtitle) setLandingSubtitle(d.subtitle);
        if (d.description) setLandingDesc(d.description);
        if (d.phone) setLandingPhone(d.phone);
        if (d.whatsapp !== undefined) setLandingWhatsapp(d.whatsapp);
        if (d.email) setLandingEmail(d.email);
        if (d.address !== undefined) setLandingAddress(d.address);
        if (d.detailsLabel) setLandingDetailsLabel(d.detailsLabel);
        if (d.detailsUrl) setLandingDetailsUrl(d.detailsUrl);
        if (d.logoUrl) setLandingLogoUrl(d.logoUrl);
        if (d.faviconUrl) setLandingFaviconUrl(d.faviconUrl);
        if (d.footerCreditText !== undefined) setFooterCreditText(d.footerCreditText);
        if (d.footerCreditUrl !== undefined) setFooterCreditUrl(d.footerCreditUrl);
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

  const handleOnboardShop = async (e) => {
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
        status: 'active',
        expiryDate: expiryDate || '2027-12-31',
        dbMode,
        dedicatedFirebaseConfig,
        backupSchedule,
        smsBalance: Number(initialSmsBalance) || 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      if (adminEmail.trim()) payload.adminEmail = adminEmail.trim();
      if (adminPhone.trim()) payload.adminPhone = adminPhone.trim();
      if (adminPassword.trim()) payload.adminPassword = adminPassword.trim();

      await setDoc(doc(defaultDb, 'shops', cleanId), payload, { merge: true });
      toast.success(`ক্লায়েন্ট "${cleanId}" সফলভাবে যুক্ত হয়েছে!`);
      setShopIdInput('');
      setShopNameInput('');
      setCustomDomain('');
      setAdminEmail('');
      setAdminPhone('');
      setAdminPassword('');
      setFbConfigJson('');
      setActiveTab('clients');
    } catch (err) {
      toast.error(err.message || 'স্টোর সেভ করতে সমস্যা হয়েছে');
    } finally {
      setCreatingShop(false);
    }
  };

  const openEditModal = (s) => {
    setEditingShop(s);
    setEditForm({
      shopName: s.shopName || '',
      customDomain: s.customDomain || '',
      adminEmail: s.adminEmail || '',
      adminPhone: s.adminPhone || '',
      adminPassword: s.adminPassword || '',
      expiryDate: s.expiryDate || '2027-12-31',
      status: s.status || 'active',
      smsBalance: String(Number(s.smsBalance) || 0),
      backupSchedule: s.backupSchedule || 'off',
      dbMode: s.dbMode || 'shared',
      fbConfigJson: s.dedicatedFirebaseConfig ? JSON.stringify(s.dedicatedFirebaseConfig, null, 2) : ''
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingShop) return;
    let dedicatedFirebaseConfig = null;
    if (editForm.dbMode === 'dedicated' && editForm.fbConfigJson.trim()) {
      try {
        dedicatedFirebaseConfig = JSON.parse(editForm.fbConfigJson);
      } catch {
        toast.error('Dedicated Firebase Config JSON সঠিক নয়');
        return;
      }
    }
    setSavingEdit(true);
    try {
      const updatePayload = {
        shopName: editForm.shopName.trim(),
        customDomain: editForm.customDomain.trim().toLowerCase(),
        adminEmail: editForm.adminEmail.trim(),
        adminPhone: editForm.adminPhone.trim(),
        expiryDate: editForm.expiryDate,
        status: editForm.status,
        smsBalance: Math.max(0, Number(editForm.smsBalance) || 0),
        backupSchedule: editForm.backupSchedule,
        dbMode: editForm.dbMode,
        dedicatedFirebaseConfig,
        updatedAt: serverTimestamp()
      };
      if (editForm.adminPassword && editForm.adminPassword.trim().length >= 6) {
        updatePayload.adminPassword = editForm.adminPassword.trim();
      }
      await updateDoc(doc(defaultDb, 'shops', editingShop.id), updatePayload);
      toast.success('শপের তথ্য ও পাসওয়ার্ড আপডেট হয়েছে!');
      setEditingShop(null);
    } catch (err) {
      toast.error('আপডেট করতে সমস্যা হয়েছে');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteShop = async (s) => {
    if (!window.confirm(`আপনি কি নিশ্চিত "${s.shopName || s.id}" (${s.id}) ডিলিট করতে চান?`)) return;
    try {
      await deleteDoc(doc(defaultDb, 'shops', s.id));
      toast.success('শপ ডিলিট করা হয়েছে');
    } catch {
      toast.error('ডিলিট করতে সমস্যা হয়েছে');
    }
  };

  const handleToggleStatus = async (s) => {
    const nextStatus = (s.status || 'active') === 'active' ? 'suspended' : 'active';
    await updateDoc(doc(defaultDb, 'shops', s.id), { status: nextStatus });
    toast.success(nextStatus === 'active' ? 'শপ Active করা হয়েছে' : 'শপ Suspended করা হয়েছে');
  };

  const handleDirectClientPasswordSet = async (s) => {
    const newPass = window.prompt(`${s.shopName || s.id}-এর নতুন পাসওয়ার্ড দিন (কমপক্ষে ৬ অক্ষর):`, '');
    if (newPass === null) return;
    if (newPass.trim().length < 6) {
      toast.error('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে');
      return;
    }
    try {
      await updateDoc(doc(defaultDb, 'shops', s.id), {
        adminPassword: newPass.trim(),
        updatedAt: serverTimestamp()
      });
      toast.success(`${s.shopName || s.id}-এর নতুন পাসওয়ার্ড সেট করা হয়েছে!`);
    } catch {
      toast.error('পাসওয়ার্ড পরিবর্তন করতে সমস্যা হয়েছে');
    }
  };

  const handleChangeSuperAdminPassword = async (e) => {
    e.preventDefault();
    if (newSuperPass.trim().length < 6) {
      toast.error('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে');
      return;
    }
    setChangingSuperPass(true);
    try {
      await changeOwnPassword(newSuperPass.trim());
      toast.success('সুপার এডমিন পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!');
      setNewSuperPass('');
    } catch (err) {
      toast.error(err.message || 'পাসওয়ার্ড পরিবর্তন করতে পুনরায় লগইন করে চেষ্টা করুন');
    } finally {
      setChangingSuperPass(false);
    }
  };

  const handleCustomSmsAdjust = async (s, isAdd) => {
    const label = isAdd ? 'কতগুলো SMS যোগ করতে চান?' : 'কতগুলো SMS কমাতে চান?';
    const raw = window.prompt(`${s.shopName || s.id} — ${label}`, '100');
    if (raw === null) return;
    const qty = Math.abs(parseInt(raw, 10));
    if (!qty || isNaN(qty)) return toast.error('সঠিক সংখ্যা লিখুন');
    const delta = isAdd ? qty : -qty;
    try {
      const current = Number(s.smsBalance) || 0;
      const nextVal = Math.max(0, current + delta);
      await updateDoc(doc(defaultDb, 'shops', s.id), { smsBalance: nextVal });
      toast.success(`SMS ব্যালেন্স আপডেট হয়েছে (বর্তমান: ${nextVal})`);
    } catch {
      toast.error('SMS আপডেট করতে সমস্যা হয়েছে');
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

  const handleSaveCloudinary = async (e) => {
    e.preventDefault();
    await setDoc(doc(defaultDb, 'platform', 'cloudinary'), {
      cloudName: cloudName.trim(),
      uploadPreset: uploadPreset.trim()
    }, { merge: true });
    await setDoc(doc(defaultDb, 'platform', 'backup_schedule'), {
      frequency: backupFreq,
      dayOfWeek: Number(backupDay),
      time: backupTime
    }, { merge: true });
    toast.success('Cloudinary ও অটো-ব্যাকআপ শিডিউল সেভ হয়েছে!');
  };

  const handleSaveSmsGateway = async (e) => {
    e.preventDefault();
    await setDoc(doc(defaultDb, 'platform', 'sms_gateway'), {
      provider: smsProvider,
      apiUrl: smsApiUrl.trim(),
      apiKey: smsApiKey.trim(),
      senderId: smsSenderId.trim()
    }, { merge: true });
    toast.success('মাস্টার SMS গেটওয়ে সেভ হয়েছে!');
  };

  const handleTestMasterSms = async () => {
    if (!testSmsPhone.trim()) return toast.error('টেস্ট মোবাইল নম্বর দিন');
    const res = await sendStoreSMS('main-shop', testSmsPhone.trim(), testSmsMsg, 'Master Test');
    if (res.ok) toast.success('টেস্ট SMS পাঠানো হয়েছে!');
    else toast.error(res.reason || 'টেস্ট SMS ব্যর্থ হয়েছে');
  };

  const handleSaveGlobalSettings = async (e) => {
    e.preventDefault();
    await setDoc(doc(defaultDb, 'platform', 'landing'), {
      title: landingTitle.trim(),
      subtitle: landingSubtitle.trim(),
      description: landingDesc.trim(),
      phone: landingPhone.trim(),
      whatsapp: landingWhatsapp.trim(),
      email: landingEmail.trim(),
      address: landingAddress.trim(),
      detailsLabel: landingDetailsLabel.trim(),
      detailsUrl: landingDetailsUrl.trim(),
      logoUrl: landingLogoUrl.trim(),
      faviconUrl: landingFaviconUrl.trim(),
      footerCreditText: footerCreditText.trim(),
      footerCreditUrl: footerCreditUrl.trim()
    }, { merge: true });
    toast.success('গ্লোবাল ল্যান্ডিং ও ফুটার ক্রেডিট সেটিংস সেভ হয়েছে!');
  };

  const activeCount = shops.filter((s) => (s.status || 'active') === 'active').length;
  const suspendedCount = shops.length - activeCount;
  const totalSmsPool = shops.reduce((sum, s) => sum + (Number(s.smsBalance) || 0), 0);

  const navItems = [
    { id: 'overview', label: 'Overview', icon: <MdDashboard size={18} /> },
    { id: 'clients', label: 'Store Clients', icon: <MdStorefront size={18} /> },
    { id: 'hybrid', label: 'Hybrid Cloud & DB', icon: <MdFlashOn size={18} /> },
    { id: 'backup', label: 'Cloudinary Backup', icon: <MdCloudUpload size={18} /> },
    { id: 'sms', label: 'SMS & Gateway', icon: <MdSms size={18} /> },
    { id: 'onboard', label: 'Onboard New', icon: <MdPersonAdd size={18} /> },
    { id: 'global', label: 'Global Settings', icon: <MdSettings size={18} /> }
  ];

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f1f5f9' }}>
      {mobileMenuOpen && (
        <div onClick={() => setMobileMenuOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 40 }} />
      )}

      {/* MahinSaaS Dark Sidebar */}
      <aside style={{
        width: '245px',
        background: '#0b1120',
        color: '#e2e8f0',
        display: 'flex',
        flexDirection: 'column',
        position: 'fixed',
        top: 0,
        bottom: 0,
        left: 0,
        zIndex: 45,
        transform: typeof window !== 'undefined' && window.innerWidth < 768 && !mobileMenuOpen ? 'translateX(-100%)' : 'none',
        transition: 'transform 0.2s'
      }}>
        <div style={{ padding: '20px 18px', borderBottom: '1px solid #1e293b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'linear-gradient(135deg, #3b82f6, #6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '900', fontSize: '18px', color: '#fff' }}>M</div>
            <div>
              <div style={{ fontWeight: '900', fontSize: '16px', color: '#fff' }}>Mahin<span style={{ color: '#60a5fa' }}>SaaS</span></div>
              <div style={{ fontSize: '10px', color: '#94a3b8' }}>E-Commerce ERP</div>
            </div>
          </div>
          <button onClick={() => setMobileMenuOpen(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', display: mobileMenuOpen ? 'block' : 'none', cursor: 'pointer' }}>
            <MdClose size={20} />
          </button>
        </div>

        <nav style={{ flex: 1, padding: '14px 10px', display: 'flex', flexDirection: 'column', gap: '4px', overflowY: 'auto' }}>
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { setActiveTab(item.id); setMobileMenuOpen(false); }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '11px 14px',
                  borderRadius: '10px',
                  border: 'none',
                  textAlign: 'left',
                  fontSize: '13.5px',
                  fontWeight: active ? '800' : '600',
                  cursor: 'pointer',
                  background: active ? 'linear-gradient(135deg, #2563eb, #4f46e5)' : 'transparent',
                  color: active ? '#ffffff' : '#94a3b8',
                  boxShadow: active ? '0 4px 14px rgba(37, 99, 235, 0.35)' : 'none'
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Shell */}
      <div style={{ flex: 1, marginLeft: typeof window !== 'undefined' && window.innerWidth >= 768 ? '245px' : 0, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Top Header */}
        <header style={{ background: '#ffffff', borderBottom: '1px solid #e2e8f0', padding: '12px 22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button onClick={() => setMobileMenuOpen(true)} style={{ background: '#f1f5f9', border: 'none', borderRadius: '8px', padding: '7px 9px', cursor: 'pointer', display: typeof window !== 'undefined' && window.innerWidth < 768 ? 'flex' : 'none' }}>
              <MdMenu size={20} />
            </button>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: '#0f172a' }}>
              {navItems.find((n) => n.id === activeTab)?.label}
            </h2>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ textAlign: 'right', fontSize: '12px' }}>
              <div style={{ fontWeight: '800', color: '#0f172a' }}>{currentUser?.email || 'mahin.webservice@gmail.com'}</div>
              <div style={{ color: '#2563eb', fontWeight: '700' }}>⚡ Super Admin</div>
            </div>
            <button onClick={() => logout().then(() => navigate('/mahinerp'))} style={{ padding: '7px 14px', borderRadius: '8px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontWeight: '700', fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <MdLogout size={16} /> লগআউট
            </button>
          </div>
        </header>

        <main style={{ padding: '22px', flex: 1 }}>
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
                <div style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><MdStorefront size={24} /></div>
                  <div>
                    <div style={{ fontSize: '26px', fontWeight: '900' }}>{shops.length}</div>
                    <div style={{ fontSize: '11px', fontWeight: '700', color: '#64748b' }}>TOTAL STORES</div>
                  </div>
                </div>
                <div style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><MdCheckCircle size={24} /></div>
                  <div>
                    <div style={{ fontSize: '26px', fontWeight: '900', color: '#059669' }}>{activeCount}</div>
                    <div style={{ fontSize: '11px', fontWeight: '700', color: '#64748b' }}>ACTIVE CLIENTS</div>
                  </div>
                </div>
                <div style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#fef2f2', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><MdCancel size={24} /></div>
                  <div>
                    <div style={{ fontSize: '26px', fontWeight: '900', color: '#dc2626' }}>{suspendedCount}</div>
                    <div style={{ fontSize: '11px', fontWeight: '700', color: '#64748b' }}>SUSPENDED CLIENTS</div>
                  </div>
                </div>
                <div style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#fef3c7', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><MdSms size={24} /></div>
                  <div>
                    <div style={{ fontSize: '26px', fontWeight: '900' }}>{totalSmsPool}</div>
                    <div style={{ fontSize: '11px', fontWeight: '700', color: '#64748b' }}>ALLOCATED SMS POOL</div>
                  </div>
                </div>
              </div>

              {/* Quick Actions Bar */}
              <div style={{ background: '#fff', padding: '18px 20px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontWeight: '800', fontSize: '14px', marginRight: '6px' }}>⚡ কুইক অ্যাকশন:</span>
                <button onClick={() => setActiveTab('onboard')} style={{ padding: '9px 16px', borderRadius: '10px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: '700', fontSize: '13px', cursor: 'pointer' }}>+ নতুন শপ অনবোর্ড</button>
                <button onClick={() => setActiveTab('sms')} style={{ padding: '9px 16px', borderRadius: '10px', border: '1px solid #fcd34d', background: '#fffbeb', color: '#b45309', fontWeight: '700', fontSize: '13px', cursor: 'pointer' }}>এসএমএস কোটা ও গেটওয়ে</button>
                <button onClick={() => setActiveTab('backup')} style={{ padding: '9px 16px', borderRadius: '10px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1d4ed8', fontWeight: '700', fontSize: '13px', cursor: 'pointer' }}>Cloudinary অটো-ব্যাকআপ</button>
                <button onClick={() => setActiveTab('global')} style={{ padding: '9px 16px', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontWeight: '700', fontSize: '13px', cursor: 'pointer' }}>গ্লোবাল ও ফুটার সেটিংস</button>
              </div>
            </div>
          )}

          {/* TAB 2: STORE CLIENTS */}
          {activeTab === 'clients' && (
            <div style={{ background: '#fff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '18px' }}>
              <div className="table-responsive">
                <table className="ecom-table" style={{ fontSize: '13px' }}>
                  <thead>
                    <tr>
                      <th>STORE INFO</th>
                      <th>SUBSCRIPTION EXPIRY</th>
                      <th>STATUS</th>
                      <th>ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shops.map((s) => {
                      const isActive = (s.status || 'active') === 'active';
                      return (
                        <tr key={s.id}>
                          <td>
                            <div style={{ fontWeight: '900', fontSize: '15px', color: '#0f172a' }}>{s.shopName || s.id}</div>
                            <div style={{ fontSize: '12px', color: '#64748b' }}>ID: {s.id} | {s.adminEmail || 'No email'}</div>
                            {s.customDomain && <div style={{ fontSize: '12px', color: '#2563eb', fontWeight: '700' }}>🌐 {s.customDomain}</div>}
                            {s.lastBackupAt && <div style={{ fontSize: '11px', color: '#059669' }}>☁️ ব্যাকআপ: {formatDateTime(s.lastBackupAt)}</div>}
                          </td>
                          <td style={{ fontWeight: '700' }}>{s.expiryDate || '2027-12-31'}</td>
                          <td>
                            <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '11px', fontWeight: '800', background: isActive ? '#ecfdf5' : '#fef2f2', color: isActive ? '#047857' : '#dc2626' }}>
                              {isActive ? 'Active' : 'Suspended'}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              <button onClick={() => { impersonateShop(s); navigate('/admin'); }} style={{ padding: '6px 11px', borderRadius: '8px', border: 'none', background: '#2563eb', color: '#fff', fontSize: '12px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <MdLogin /> Login as Admin
                              </button>
                              <button onClick={() => handleToggleStatus(s)} title={isActive ? 'Suspend' : 'Activate'} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}>
                                {isActive ? <MdPauseCircle size={16} color="#d97706" /> : <MdPlayCircle size={16} color="#059669" />}
                              </button>
                              <button onClick={() => openEditModal(s)} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#2563eb', fontSize: '12px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <MdEdit size={15} /> Edit
                              </button>
                              <button onClick={() => handleDirectClientPasswordSet(s)} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '12px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <MdLockReset size={15} /> পাসওয়ার্ড
                              </button>
                              <button onClick={() => downloadShopBackupJson(s).then((f) => toast.success(`${f} ডাউনলোড হয়েছে`))} title="JSON ডাউনলোড" style={{ padding: '6px 9px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}>
                                <MdDownload size={15} />
                              </button>
                              <button onClick={() => handleCloudinaryBackup(s)} disabled={backingUpId === s.id} style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #a7f3d0', background: '#ecfdf5', color: '#047857', fontSize: '12px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <MdBackup size={15} /> {backingUpId === s.id ? '...' : 'Cloud'}
                              </button>
                              <button onClick={() => handleDeleteShop(s)} title="Delete Shop" style={{ padding: '6px 9px', borderRadius: '8px', border: 'none', background: '#ef4444', color: '#fff', cursor: 'pointer' }}>
                                <MdDelete size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: HYBRID CLOUD & DB */}
          {activeTab === 'hybrid' && (
            <div style={{ background: '#fff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '18px' }}>
              <h3 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: '800' }}>স্টোর ডাটাবেস ও হাইব্রিড ক্লাউড ম্যাট্রিক্স</h3>
              <div className="table-responsive">
                <table className="ecom-table" style={{ fontSize: '13px' }}>
                  <thead>
                    <tr>
                      <th>স্টোর ও ডোমেইন</th>
                      <th>ডাটাবেস মোড</th>
                      <th>হাইব্রিড অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shops.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <b>{s.shopName || s.id}</b>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>ID: {s.id} • {s.customDomain || 'Platform Hosted'}</div>
                        </td>
                        <td>
                          <span style={{ padding: '4px 10px', borderRadius: '8px', fontSize: '12px', fontWeight: '800', background: s.dbMode === 'dedicated' ? '#eff6ff' : '#ecfdf5', color: s.dbMode === 'dedicated' ? '#1d4ed8' : '#047857' }}>
                            {s.dbMode === 'dedicated' ? '⚡ Dedicated Firebase' : '● Central Shared'}
                          </span>
                        </td>
                        <td>
                          <button onClick={() => openEditModal(s)} style={{ padding: '7px 14px', borderRadius: '8px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: '700', fontSize: '12px', cursor: 'pointer' }}>
                            ডাটাবেস কনফিগার / ডেডিকেটেড করুন
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: CLOUDINARY AUTO-BACKUP */}
          {activeTab === 'backup' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div style={{ background: 'linear-gradient(135deg, #0369a1 0%, #0284c7 100%)', color: '#fff', padding: '20px', borderRadius: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                <div style={{ background: 'rgba(255,255,255,0.12)', padding: '14px', borderRadius: '12px' }}>
                  <div style={{ fontSize: '11px', opacity: 0.9 }}>Cloudinary স্টোরেজ</div>
                  <div style={{ fontSize: '18px', fontWeight: '900' }}>{cloudName ? '● সক্রিয় (২৫ GB)' : 'কনফিগার করুন'}</div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.12)', padding: '14px', borderRadius: '12px' }}>
                  <div style={{ fontSize: '11px', opacity: 0.9 }}>মোট ক্লায়েন্ট স্টোর</div>
                  <div style={{ fontSize: '18px', fontWeight: '900' }}>{shops.length} টি</div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.12)', padding: '14px', borderRadius: '12px' }}>
                  <div style={{ fontSize: '11px', opacity: 0.9 }}>ফাইল ফরম্যাট</div>
                  <div style={{ fontSize: '15px', fontWeight: '800' }}>shop-id-date.json</div>
                </div>
              </div>

              <form onSubmit={handleSaveCloudinary} style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Platform Cloudinary Cloud Name</label>
                    <input type="text" value={cloudName} onChange={(e) => setCloudName(e.target.value)} placeholder="Cloud Name" style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Unsigned Upload Preset</label>
                    <input type="text" value={uploadPreset} onChange={(e) => setUploadPreset(e.target.value)} placeholder="Upload Preset" style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                  </div>
                </div>

                {/* Auto-Backup Timing (Day of week & Time) */}
                <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #cbd5e1' }}>
                  <div style={{ fontSize: '13px', fontWeight: '800', color: '#0f172a', marginBottom: '10px' }}>⏰ স্বয়ংক্রিয় ব্যাকআপ শিডিউল ও সময় সেটিংস (Auto-Backup Timing)</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '11px', fontWeight: '700', display: 'block', marginBottom: '4px' }}>ব্যাকআপের ফ্রিকোয়েন্সি</label>
                      <select value={backupFreq} onChange={(e) => setBackupFreq(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: '700', fontSize: '12px' }}>
                        <option value="weekly">প্রতি সপ্তাহে ১ বার (Weekly)</option>
                        <option value="daily">প্রতিদিন ১ বার (Daily)</option>
                        <option value="off">বন্ধ (Off)</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: '11px', fontWeight: '700', display: 'block', marginBottom: '4px' }}>সপ্তাহের কোন দিন</label>
                      <select value={backupDay} onChange={(e) => setBackupDay(e.target.value)} disabled={backupFreq !== 'weekly'} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: '700', fontSize: '12px' }}>
                        <option value="5">শুক্রবার (Friday)</option>
                        <option value="6">শনিবার (Saturday)</option>
                        <option value="0">রবিবার (Sunday)</option>
                        <option value="1">সোমবার (Monday)</option>
                        <option value="2">মঙ্গলবার (Tuesday)</option>
                        <option value="3">বুধবার (Wednesday)</option>
                        <option value="4">বৃহস্পতিবার (Thursday)</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: '11px', fontWeight: '700', display: 'block', marginBottom: '4px' }}>ব্যাকআপের সময় (Time)</label>
                      <input type="time" value={backupTime} onChange={(e) => setBackupTime(e.target.value)} style={{ width: '100%', padding: '7px 8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: '700', fontSize: '12px' }} />
                    </div>
                  </div>
                </div>

                <div>
                  <button type="submit" style={{ padding: '10px 20px', borderRadius: '8px', border: 'none', background: '#059669', color: '#fff', fontWeight: '800', cursor: 'pointer' }}>Cloudinary ও শিডিউল সেভ করুন</button>
                </div>
              </form>

              <div style={{ background: '#fff', padding: '18px', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
                <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: '800' }}>প্রতি শপের ব্যাকআপ শিডিউল ও ম্যানুয়াল ব্যাকআপ</h3>
                <div className="table-responsive">
                  <table className="ecom-table" style={{ fontSize: '13px' }}>
                    <thead>
                      <tr><th>শপ</th><th>শিডিউল</th><th>সর্বশেষ ব্যাকআপ</th><th>অ্যাকশন</th></tr>
                    </thead>
                    <tbody>
                      {shops.map((s) => (
                        <tr key={s.id}>
                          <td><b>{s.shopName || s.id}</b> ({s.id})</td>
                          <td>
                            <select value={s.backupSchedule || 'off'} onChange={(e) => updateDoc(doc(defaultDb, 'shops', s.id), { backupSchedule: e.target.value })} style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: '700' }}>
                              <option value="off">Off</option>
                              <option value="daily">Daily</option>
                              <option value="weekly">Weekly</option>
                            </select>
                          </td>
                          <td style={{ fontSize: '12px' }}>
                            {s.lastBackupAt ? formatDateTime(s.lastBackupAt) : 'এখনো হয়নি'}
                            {s.lastBackupUrl && <> • <a href={s.lastBackupUrl} target="_blank" rel="noreferrer" style={{ color: '#2563eb', fontWeight: '700' }}>JSON লিংক</a></>}
                          </td>
                          <td>
                            <button onClick={() => handleCloudinaryBackup(s)} disabled={backingUpId === s.id} style={{ padding: '6px 12px', borderRadius: '8px', border: 'none', background: '#2563eb', color: '#fff', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}>
                              {backingUpId === s.id ? 'আপলোড হচ্ছে...' : 'এখনই ব্যাকআপ (Cloudinary)'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: SMS & GATEWAY */}
          {activeTab === 'sms' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div style={{ background: '#0f172a', color: '#e2e8f0', padding: '18px 20px', borderRadius: '16px', fontSize: '13px', lineHeight: 1.6 }}>
                <b style={{ color: '#38bdf8', fontSize: '15px' }}>📱 দ্বিমুখী সেন্ট্রাল ও নিজস্ব SMS গেটওয়ে আর্কিটেকচার</b>
                <div>১. <b>সেন্ট্রাল কোটা:</b> ক্লায়েন্ট নিজস্ব API Key না দিলে আপনার মাস্টার গেটওয়ে থেকে SMS যাবে এবং নিচের কোটা থেকে ১টি করে কমবে।</div>
                <div>২. <b>ক্লায়েন্টের নিজস্ব API:</b> ক্লায়েন্ট এডমিন প্যানেলে BulkSMSBD / GreenWeb / Elitbuzz API Key দিলে তাদের নিজস্ব অ্যাকাউন্ট থেকে SMS যাবে।</div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
                <form onSubmit={handleSaveSmsGateway} style={{ background: '#fff', padding: '18px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800' }}>⚙️ সেন্ট্রাল মাস্টার SMS গেটওয়ে (৩টি BD প্রোভাইডার)</h3>
                  <select value={smsProvider} onChange={(e) => setSmsProvider(e.target.value)} style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: '700' }}>
                    {Object.values(SMS_PROVIDERS).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  {smsProvider === 'custom' && (
                    <input type="text" value={smsApiUrl} onChange={(e) => setSmsApiUrl(e.target.value)} placeholder="Custom URL ({apiKey}, {senderId}, {phone}, {message})" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
                  )}
                  <input type="text" value={smsApiKey} onChange={(e) => setSmsApiKey(e.target.value)} placeholder="Master API Key / Token" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                  <input type="text" value={smsSenderId} onChange={(e) => setSmsSenderId(e.target.value)} placeholder="Master Sender ID" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                  <button type="submit" style={{ padding: '10px', borderRadius: '8px', border: 'none', background: '#059669', color: '#fff', fontWeight: '800', cursor: 'pointer' }}>মাস্টার গেটওয়ে সেভ করুন</button>
                </form>

                <div style={{ background: '#fff', padding: '18px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '800' }}>📲 সেন্ট্রাল মাস্টার টেস্ট SMS</h3>
                  <input type="tel" value={testSmsPhone} onChange={(e) => setTestSmsPhone(e.target.value)} placeholder="01700123456" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                  <textarea rows={2} value={testSmsMsg} onChange={(e) => setTestSmsMsg(e.target.value)} style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }} />
                  <button type="button" onClick={handleTestMasterSms} style={{ padding: '10px', borderRadius: '8px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: '800', cursor: 'pointer' }}>টেস্ট SMS পাঠান</button>
                </div>
              </div>

              <div style={{ background: '#fff', padding: '18px', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
                <h3 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: '800' }}>ক্লায়েন্ট ওয়াইজ SMS বরাদ্দ (যেকোনো পরিমাণ)</h3>
                <div className="table-responsive">
                  <table className="ecom-table" style={{ fontSize: '13px' }}>
                    <thead>
                      <tr><th>শপ নাম ও আইডি</th><th>সক্রিয় মোড</th><th>অবশিষ্ট ব্যালেন্স</th><th>SMS নিয়ন্ত্রণ (কাস্টম পরিমাণ)</th></tr>
                    </thead>
                    <tbody>
                      {shops.map((s) => (
                        <tr key={s.id}>
                          <td><b>{s.shopName || s.id}</b><div style={{ fontSize: '11px', color: '#64748b' }}>ID: {s.id}</div></td>
                          <td>
                            <span style={{ padding: '3px 9px', borderRadius: '8px', fontSize: '11px', fontWeight: '800', background: s.smsGateway?.apiKey ? '#ecfdf5' : '#eff6ff', color: s.smsGateway?.apiKey ? '#047857' : '#1d4ed8' }}>
                              {s.smsGateway?.apiKey ? `নিজস্ব API (${s.smsGateway.provider})` : 'সেন্ট্রাল কোটা (Platform)'}
                            </span>
                          </td>
                          <td style={{ fontWeight: '900', fontSize: '15px', color: '#dc2626' }}>{Number(s.smsBalance) || 0} টি</td>
                          <td>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button onClick={() => handleCustomSmsAdjust(s, true)} style={{ padding: '5px 11px', borderRadius: '6px', border: 'none', background: '#2563eb', color: '#fff', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}>⚡ রিচার্জ (+)</button>
                              <button onClick={() => handleCustomSmsAdjust(s, false)} style={{ padding: '5px 11px', borderRadius: '6px', border: 'none', background: '#d97706', color: '#fff', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}>কমান (-)</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: ONBOARD NEW */}
          {activeTab === 'onboard' && (
            <form onSubmit={handleOnboardShop} style={{ maxWidth: '640px', background: '#fff', padding: '22px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: '900' }}>➕ নতুন ক্লায়েন্ট স্টোর ও লগইন তৈরি করুন</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <input type="text" required value={shopIdInput} onChange={(e) => setShopIdInput(e.target.value)} placeholder="Shop ID (e.g. client-shop)" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                <input type="text" required value={shopNameInput} onChange={(e) => setShopNameInput(e.target.value)} placeholder="দোকানের নাম" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <input type="text" value={customDomain} onChange={(e) => setCustomDomain(e.target.value)} placeholder="Custom Domain (myshop.com)" style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', background: '#eff6ff', padding: '12px', borderRadius: '10px' }}>
                <input type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="Admin Email" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                <input type="tel" value={adminPhone} onChange={(e) => setAdminPhone(e.target.value)} placeholder="Admin Mobile (01...)" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                <input type="password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} placeholder="Password (min 6)" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700' }}>SMS বরাদ্দ</label>
                  <input type="number" value={initialSmsBalance} onChange={(e) => setInitialSmsBalance(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                </div>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700' }}>ব্যাকআপ শিডিউল</label>
                  <select value={backupSchedule} onChange={(e) => setBackupSchedule(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                    <option value="off">Off</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: '700' }}>Database Mode</label>
                  <select value={dbMode} onChange={(e) => setDbMode(e.target.value)} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                    <option value="shared">Shared</option>
                    <option value="dedicated">Dedicated</option>
                  </select>
                </div>
              </div>
              {dbMode === 'dedicated' && (
                <textarea rows={4} value={fbConfigJson} onChange={(e) => setFbConfigJson(e.target.value)} placeholder='{"apiKey":"...","authDomain":"...","projectId":"...","appId":"..."}' style={{ padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
              )}
              <button type="submit" disabled={creatingShop} style={{ padding: '12px', borderRadius: '10px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: '800', cursor: 'pointer' }}>
                {creatingShop ? 'তৈরি হচ্ছে...' : 'স্টোর ও ক্লায়েন্ট লগইন তৈরি করুন'}
              </button>
            </form>
          )}

          {/* TAB 7: GLOBAL SETTINGS */}
          {activeTab === 'global' && (
            <form onSubmit={handleSaveGlobalSettings} style={{ maxWidth: '720px', background: '#fff', padding: '22px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: '900' }}>🌐 গ্লোবাল ল্যান্ডিং পেজ ও ক্লায়েন্ট ওয়েবসাইট ফুটার ক্রেডিট</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700' }}>ল্যান্ডিং টাইটেল</label>
                  <input type="text" value={landingTitle} onChange={(e) => setLandingTitle(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700' }}>ল্যান্ডিং সাব-টাইটেল</label>
                  <input type="text" value={landingSubtitle} onChange={(e) => setLandingSubtitle(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                </div>
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: '700' }}>ল্যান্ডিং বর্ণনা</label>
                <textarea rows={2} value={landingDesc} onChange={(e) => setLandingDesc(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700' }}>মোবাইল নম্বর</label>
                  <input type="text" value={landingPhone} onChange={(e) => setLandingPhone(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700' }}>WhatsApp নম্বর (কান্ট্রি কোডসহ, e.g. 88018...)</label>
                  <input type="text" value={landingWhatsapp} onChange={(e) => setLandingWhatsapp(e.target.value)} placeholder="8801811544992" style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700' }}>ইমেইল</label>
                  <input type="email" value={landingEmail} onChange={(e) => setLandingEmail(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700' }}>ঠিকানা (Address)</label>
                  <input type="text" value={landingAddress} onChange={(e) => setLandingAddress(e.target.value)} placeholder="দোকান বা অফিসের ঠিকানা" style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700' }}>বিস্তারিত বাটন টেক্সট</label>
                  <input type="text" value={landingDetailsLabel} onChange={(e) => setLandingDetailsLabel(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700' }}>বিস্তারিত লিংক (URL)</label>
                  <input type="url" value={landingDetailsUrl} onChange={(e) => setLandingDetailsUrl(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700', display: 'block', marginBottom: '4px' }}>প্ল্যাটফর্ম লোগো (Cloudinary)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const url = await uploadToCloudinary(f, { cloudinaryCloudName: cloudName, cloudinaryUploadPreset: uploadPreset });
                        setLandingLogoUrl(url);
                        toast.success('লোগো আপলোড হয়েছে!');
                      } catch (err) { toast.error(err.message); }
                    }}
                  />
                  {landingLogoUrl && <img src={landingLogoUrl} alt="Logo" style={{ height: '44px', marginTop: '6px', borderRadius: '8px', display: 'block' }} />}
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700', display: 'block', marginBottom: '4px' }}>Favicon আইকন (Cloudinary)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        const url = await uploadToCloudinary(f, { cloudinaryCloudName: cloudName, cloudinaryUploadPreset: uploadPreset });
                        setLandingFaviconUrl(url);
                        toast.success('Favicon আপলোড হয়েছে!');
                      } catch (err) { toast.error(err.message); }
                    }}
                  />
                  {landingFaviconUrl && <img src={landingFaviconUrl} alt="Favicon" style={{ height: '32px', marginTop: '6px', borderRadius: '6px', display: 'block' }} />}
                </div>
              </div>

              <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #cbd5e1', marginTop: '6px' }}>
                <div style={{ fontSize: '13px', fontWeight: '800', marginBottom: '8px', color: '#0f172a' }}>🔗 ক্লায়েন্ট ওয়েবসাইটের ফুটার ক্রেডিট সেটিংস</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '700' }}>ফুটার ক্রেডিট টেক্সট</label>
                    <input type="text" value={footerCreditText} onChange={(e) => setFooterCreditText(e.target.value)} placeholder="Powered by Mahin Ecommerce" style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '700' }}>ফুটার ক্রেডিট লিংক</label>
                    <input type="url" value={footerCreditUrl} onChange={(e) => setFooterCreditUrl(e.target.value)} placeholder="https://..." style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                  </div>
                </div>
              </div>

              <button type="submit" style={{ padding: '12px', borderRadius: '10px', border: 'none', background: '#059669', color: '#fff', fontWeight: '800', cursor: 'pointer' }}>গ্লোবাল সেটিংস সেভ করুন</button>
            </form>
          )}

          {activeTab === 'global' && (
            <form onSubmit={handleChangeSuperAdminPassword} style={{ maxWidth: '720px', background: '#fff', padding: '22px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '18px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '900' }}>🔐 সুপার এডমিন পাসওয়ার্ড পরিবর্তন</h3>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <input
                  type="password"
                  required
                  value={newSuperPass}
                  onChange={(e) => setNewSuperPass(e.target.value)}
                  placeholder="নতুন পাসওয়ার্ড লিখুন (কমপক্ষে ৬ অক্ষর)"
                  style={{ flex: '1 1 240px', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                />
                <button type="submit" disabled={changingSuperPass} style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', background: '#4f46e5', color: '#fff', fontWeight: '800', cursor: 'pointer' }}>
                  {changingSuperPass ? 'পরিবর্তন হচ্ছে...' : 'পাসওয়ার্ড পরিবর্তন করুন'}
                </button>
              </div>
            </form>
          )}
        </main>
      </div>

      {/* EDIT STORE MODAL */}
      {editingShop && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '14px' }}>
          <form onSubmit={handleSaveEdit} style={{ background: '#fff', width: '100%', maxWidth: '520px', maxHeight: '90vh', overflowY: 'auto', borderRadius: '16px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '900' }}>শপ এডিট: {editingShop.id}</h3>
            <input type="text" required value={editForm.shopName} onChange={(e) => setEditForm({ ...editForm, shopName: e.target.value })} placeholder="দোকানের নাম" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            <input type="text" value={editForm.customDomain} onChange={(e) => setEditForm({ ...editForm, customDomain: e.target.value })} placeholder="Custom Domain" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <input type="email" value={editForm.adminEmail} onChange={(e) => setEditForm({ ...editForm, adminEmail: e.target.value })} placeholder="Admin Email" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              <input type="tel" value={editForm.adminPhone} onChange={(e) => setEditForm({ ...editForm, adminPhone: e.target.value })} placeholder="Admin Mobile" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            </div>
            <input type="text" value={editForm.adminPassword} onChange={(e) => setEditForm({ ...editForm, adminPassword: e.target.value })} placeholder="ক্লায়েন্ট পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <label style={{ fontSize: '11px', fontWeight: '700' }}>মেয়াদ (Expiry Date)</label>
                <input type="date" value={editForm.expiryDate} onChange={(e) => setEditForm({ ...editForm, expiryDate: e.target.value })} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              </div>
              <div>
                <label style={{ fontSize: '11px', fontWeight: '700' }}>স্ট্যাটাস</label>
                <select value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: '700' }}>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div>
                <label style={{ fontSize: '11px', fontWeight: '700' }}>SMS ব্যালেন্স</label>
                <input type="number" value={editForm.smsBalance} onChange={(e) => setEditForm({ ...editForm, smsBalance: e.target.value })} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              </div>
              <div>
                <label style={{ fontSize: '11px', fontWeight: '700' }}>Database Mode</label>
                <select value={editForm.dbMode} onChange={(e) => setEditForm({ ...editForm, dbMode: e.target.value })} style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: '700' }}>
                  <option value="shared">Shared</option>
                  <option value="dedicated">Dedicated</option>
                </select>
              </div>
            </div>
            {editForm.dbMode === 'dedicated' && (
              <textarea rows={4} value={editForm.fbConfigJson} onChange={(e) => setEditForm({ ...editForm, fbConfigJson: e.target.value })} placeholder='{"apiKey":"...","authDomain":"...","projectId":"...","appId":"..."}' style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
            )}
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '8px' }}>
              <button type="button" onClick={() => setEditingShop(null)} style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}>বাতিল</button>
              <button type="submit" disabled={savingEdit} style={{ padding: '8px 18px', borderRadius: '8px', border: 'none', background: '#059669', color: '#fff', fontWeight: '800', cursor: 'pointer' }}>{savingEdit ? 'সেভ হচ্ছে...' : 'আপডেট করুন'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default SuperAdminDashboard;
