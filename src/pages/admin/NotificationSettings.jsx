import React, { useState, useEffect } from 'react';
import { collection, doc, getDoc, setDoc, onSnapshot, query, orderBy, limit, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import { sendStoreSMS } from '../../utils/smsHelper';
import { toast } from 'react-hot-toast';
import { MdNotificationsActive, MdSend, MdSave } from 'react-icons/md';

const NotificationSettings = () => {
  const { userProfile } = useAuth();
  const shopId = userProfile?.shopId || 'main-shop';

  const [orderSmsEnabled, setOrderSmsEnabled] = useState(false);
  const [orderSmsTemplate, setOrderSmsTemplate] = useState('ধন্যবাদ {customerName}! আপনার অর্ডার #{orderNo} (মোট {grandTotal}৳) গ্রহণ করা হয়েছে। - {shopName}');
  const [customers, setCustomers] = useState([]);
  const [selectedPhones, setSelectedPhones] = useState([]);
  const [bulkMessage, setBulkMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!shopId) return;
    getDoc(doc(db, 'shops', shopId)).then((snap) => {
      if (snap.exists() && snap.data().smsSettings) {
        const s = snap.data().smsSettings;
        setOrderSmsEnabled(Boolean(s.orderSmsEnabled));
        if (s.orderSmsTemplate) setOrderSmsTemplate(s.orderSmsTemplate);
      }
    }).catch(() => {});

    const unsub = onSnapshot(query(collection(db, 'shops', shopId, 'orders'), orderBy('createdAt', 'desc'), limit(150)), (snap) => {
      const map = new Map();
      snap.forEach((d) => {
        const o = d.data();
        if (o.customerPhone && !map.has(o.customerPhone)) {
          map.set(o.customerPhone, { phone: o.customerPhone, name: o.customerName || 'Customer' });
        }
      });
      setCustomers(Array.from(map.values()));
    });
    return () => unsub();
  }, [shopId]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await setDoc(doc(db, 'shops', shopId), {
        smsSettings: { orderSmsEnabled, orderSmsTemplate },
        updatedAt: serverTimestamp()
      }, { merge: true });
      toast.success('অর্ডার SMS সেটিংস সেভ হয়েছে!');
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
    try {
      for (const p of targets) {
        await sendStoreSMS(shopId, p, bulkMessage.trim(), 'Bulk Promo SMS');
      }
      toast.success(`${targets.length} জনকে বাল্ক SMS পাঠানো হয়েছে!`);
      setBulkMessage('');
    } catch {
      toast.error('বাল্ক SMS পাঠাতে সমস্যা হয়েছে');
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <h1 style={{ fontSize: '24px', fontWeight: '900', margin: '0 0 18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <MdNotificationsActive color="#2563eb" /> বাল্ক SMS ও অর্ডার নোটিফিকেশন
      </h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '18px' }}>
        {/* Order Confirmation SMS */}
        <form onSubmit={handleSaveSettings} style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800' }}>অটো অর্ডার কনফার্মেশন SMS</h3>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '700', fontSize: '14px' }}>
            <input type="checkbox" checked={orderSmsEnabled} onChange={(e) => setOrderSmsEnabled(e.target.checked)} /> অর্ডার করার সাথে সাথে কাস্টমারকে অটো SMS পাঠান
          </label>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>SMS টেমপ্লেট (Variables: {'{customerName}'}, {'{orderNo}'}, {'{grandTotal}'}, {'{shopName}'})</label>
            <textarea rows={3} value={orderSmsTemplate} onChange={(e) => setOrderSmsTemplate(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }} />
          </div>
          <button type="submit" disabled={saving} style={{ padding: '10px', borderRadius: '8px', border: 'none', background: '#059669', color: '#fff', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
            <MdSave /> {saving ? 'সেভ হচ্ছে...' : 'সেটিংস সেভ করুন'}
          </button>
        </form>

        {/* Bulk SMS Sender */}
        <div style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800' }}>বাল্ক প্রমোশনাল SMS পাঠান ({customers.length} কাস্টমার)</h3>
          <textarea rows={3} value={bulkMessage} onChange={(e) => setBulkMessage(e.target.value)} placeholder="অফার বা প্রমোশনাল মেসেজ লিখুন..." style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }} />

          <div style={{ maxHeight: '160px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px' }}>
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
