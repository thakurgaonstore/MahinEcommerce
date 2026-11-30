import React, { useState, useEffect } from 'react';
import { collection, doc, getDoc, setDoc, onSnapshot, query, orderBy, limit, serverTimestamp } from 'firebase/firestore';
import { db, defaultDb } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import { sendStoreSMS, SMS_PROVIDERS } from '../../utils/smsHelper';
import { toast } from 'react-hot-toast';
import { MdNotificationsActive, MdSend, MdSave, MdSms } from 'react-icons/md';

const NotificationSettings = () => {
  const { userProfile } = useAuth();
  const shopId = userProfile?.shopId || 'main-shop';

  const [smsBalance, setSmsBalance] = useState(0);
  const [orderSmsEnabled, setOrderSmsEnabled] = useState(false);
  const [orderSmsTemplate, setOrderSmsTemplate] = useState('ধন্যবাদ {customerName}! আপনার অর্ডার #{orderNo} (মোট {grandTotal}৳) গ্রহণ করা হয়েছে। - {shopName}');
  const [smsProvider, setSmsProvider] = useState('bulksmsbd');
  const [smsApiUrl, setSmsApiUrl] = useState('');
  const [smsApiKey, setSmsApiKey] = useState('');
  const [smsSenderId, setSmsSenderId] = useState('');

  const [customers, setCustomers] = useState([]);
  const [selectedPhones, setSelectedPhones] = useState([]);
  const [bulkMessage, setBulkMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!shopId) return;
    const unsubShop = onSnapshot(doc(defaultDb, 'shops', shopId), (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setSmsBalance(Number(d.smsBalance) || 0);
        if (d.smsSettings) {
          setOrderSmsEnabled(Boolean(d.smsSettings.orderSmsEnabled));
          if (d.smsSettings.orderSmsTemplate) setOrderSmsTemplate(d.smsSettings.orderSmsTemplate);
        }
        if (d.smsGateway) {
          setSmsProvider(d.smsGateway.provider || 'bulksmsbd');
          setSmsApiUrl(d.smsGateway.apiUrl || '');
          setSmsApiKey(d.smsGateway.apiKey || '');
          setSmsSenderId(d.smsGateway.senderId || '');
        }
      }
    }, () => {});

    const unsubOrders = onSnapshot(query(collection(db, 'shops', shopId, 'orders'), orderBy('createdAt', 'desc'), limit(150)), (snap) => {
      const map = new Map();
      snap.forEach((d) => {
        const o = d.data();
        if (o.customerPhone && !map.has(o.customerPhone)) {
          map.set(o.customerPhone, { phone: o.customerPhone, name: o.customerName || 'Customer' });
        }
      });
      setCustomers(Array.from(map.values()));
    });
    return () => { unsubShop(); unsubOrders(); };
  }, [shopId]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await setDoc(doc(defaultDb, 'shops', shopId), {
        smsSettings: { orderSmsEnabled, orderSmsTemplate },
        smsGateway: {
          provider: smsProvider,
          apiUrl: smsApiUrl.trim(),
          apiKey: smsApiKey.trim(),
          senderId: smsSenderId.trim()
        },
        updatedAt: serverTimestamp()
      }, { merge: true });
      toast.success('SMS গেটওয়ে ও নোটিফিকেশন সেটিংস সেভ হয়েছে!');
    } catch {
      toast.error('সেভ করতে সমস্যা হয়েছে');
    } finally {
      setSaving(false);
    }
  };

  const togglePhone = (phone) => {
    setSelectedPhones((prev) => prev.includes(phone) ? prev.filter((p) => p !== phone) : [...prev, phone]);
  };

  const handleSendBulkSMS = async () => {
    if (!bulkMessage.trim()) return toast.error('মেসেজ লিখুন');
    const targets = selectedPhones.length > 0 ? selectedPhones : customers.map((c) => c.phone);
    if (targets.length === 0) return toast.error('কোনো কাস্টমারের নম্বর পাওয়া যায়নি');
    if (!window.confirm(`মোট ${targets.length} জন কাস্টমারকে SMS পাঠাতে চান?`)) return;

    setSending(true);
    let sentCount = 0;
    try {
      for (const p of targets) {
        const res = await sendStoreSMS(shopId, p, bulkMessage.trim(), 'Bulk Promo SMS');
        if (res.ok) sentCount++;
        else if (res.reason) {
          toast.error(res.reason);
          break;
        }
      }
      if (sentCount > 0) {
        toast.success(`${sentCount} জনকে বাল্ক SMS পাঠানো হয়েছে!`);
        setBulkMessage('');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: '900', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
          <MdNotificationsActive color="#2563eb" /> বাল্ক SMS ও অর্ডার নোটিফিকেশন
        </h1>
        <div style={{ background: smsApiKey.trim() ? '#ecfdf5' : '#eff6ff', border: '1px solid #bfdbfe', padding: '8px 14px', borderRadius: '10px', fontSize: '13px', fontWeight: '800', color: smsApiKey.trim() ? '#047857' : '#1d4ed8' }}>
          {smsApiKey.trim() ? '✓ নিজস্ব Bulk SMS API সক্রিয়' : `প্ল্যাটফর্ম SMS ব্যালেন্স: ${smsBalance} টি`}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px' }}>
        {/* Order Confirmation SMS + Client Own 3 BD Providers */}
        <form onSubmit={handleSaveSettings} style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800' }}>অটো অর্ডার SMS ও নিজস্ব SMS API</h3>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '700', fontSize: '14px' }}>
            <input type="checkbox" checked={orderSmsEnabled} onChange={(e) => setOrderSmsEnabled(e.target.checked)} /> অর্ডার করার সাথে সাথে কাস্টমারকে অটো SMS পাঠান
          </label>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>SMS টেমপ্লেট ({'{customerName}'}, {'{orderNo}'}, {'{grandTotal}'}, {'{shopName}'})</label>
            <textarea rows={2} value={orderSmsTemplate} onChange={(e) => setOrderSmsTemplate(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }} />
          </div>

          <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ fontSize: '12px', fontWeight: '800', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <MdSms color="#2563eb" /> নিজস্ব Bulk SMS API (ঐচ্ছিক — খালি রাখলে প্ল্যাটফর্ম ব্যালেন্স থেকে কাটবে)
            </div>
            <select value={smsProvider} onChange={(e) => setSmsProvider(e.target.value)} style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontWeight: '700', fontSize: '12px' }}>
              {Object.values(SMS_PROVIDERS).map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            {smsProvider === 'custom' && (
              <input type="text" value={smsApiUrl} onChange={(e) => setSmsApiUrl(e.target.value)} placeholder="API URL ({apiKey}, {senderId}, {phone}, {message})" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
            )}
            <input type="text" value={smsApiKey} onChange={(e) => setSmsApiKey(e.target.value)} placeholder="আপনার SMS API Key (খালি রাখলে প্ল্যাটফর্ম ব্যালেন্স)" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
            <input type="text" value={smsSenderId} onChange={(e) => setSmsSenderId(e.target.value)} placeholder="Sender ID" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
          </div>

          <button type="submit" disabled={saving} style={{ padding: '10px', borderRadius: '8px', border: 'none', background: '#059669', color: '#fff', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
            <MdSave /> {saving ? 'সেভ হচ্ছে...' : 'সেটিংস সেভ করুন'}
          </button>
        </form>

        {/* Bulk SMS Sender */}
        <div style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800' }}>বাল্ক প্রমোশনাল SMS পাঠান ({customers.length} কাস্টমার)</h3>
          <textarea rows={3} value={bulkMessage} onChange={(e) => setBulkMessage(e.target.value)} placeholder="অফার বা প্রমোশনাল মেসেজ লিখুন..." style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }} />

          <div style={{ maxHeight: '180px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px' }}>
            {customers.map((c) => (
              <label key={c.phone} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 0', fontSize: '12px', cursor: 'pointer' }}>
                <input type="checkbox" checked={selectedPhones.includes(c.phone)} onChange={() => togglePhone(c.phone)} />
                <b>{c.name}</b> <span style={{ color: '#64748b' }}>({c.phone})</span>
              </label>
            ))}
            {customers.length === 0 && <div style={{ fontSize: '12px', color: '#94a3b8', textAlign: 'center', padding: '12px' }}>এখনো কোনো কাস্টমার নেই</div>}
          </div>

          <button onClick={handleSendBulkSMS} disabled={sending} style={{ padding: '10px', borderRadius: '8px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
            <MdSend /> {sending ? 'পাঠানো হচ্ছে...' : selectedPhones.length > 0 ? `সিলেক্টেড ${selectedPhones.length} জনকে পাঠান` : `সকল (${customers.length}) কাস্টমারকে পাঠান`}
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotificationSettings;
