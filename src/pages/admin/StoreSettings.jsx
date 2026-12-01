import React, { useState, useEffect } from 'react';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db, defaultDb } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import { uploadToCloudinary } from '../../utils/cloudinaryHelper';
import { toast } from 'react-hot-toast';
import { MdSettings, MdSave } from 'react-icons/md';

const StoreSettings = () => {
  const { userProfile, changeOwnPassword } = useAuth();
  const shopId = userProfile?.shopId || 'main-shop';

  const [newPassword, setNewPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  const [shopName, setShopName] = useState('');
  const [tagline, setTagline] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [heroTitle, setHeroTitle] = useState('');
  const [heroSubtitle, setHeroSubtitle] = useState('');
  const [cloudinaryCloudName, setCloudinaryCloudName] = useState('');
  const [cloudinaryUploadPreset, setCloudinaryUploadPreset] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!shopId) return;
    getDoc(doc(db, 'shops', shopId)).then((snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setShopName(d.shopName || '');
        setTagline(d.tagline || '');
        setPhone(d.phone || '');
        setAddress(d.address || '');
        setLogoUrl(d.logoUrl || '');
        setBannerUrl(d.bannerUrl || '');
        setHeroTitle(d.heroTitle || '');
        setHeroSubtitle(d.heroSubtitle || '');
        setCloudinaryCloudName(d.cloudinaryCloudName || '');
        setCloudinaryUploadPreset(d.cloudinaryUploadPreset || '');
      }
    }).catch(() => {});
  }, [shopId]);

  const handleUpload = async (e, setter) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadToCloudinary(file, { cloudinaryCloudName, cloudinaryUploadPreset });
      setter(url);
      toast.success('ছবি আপলোড হয়েছে!');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await setDoc(doc(db, 'shops', shopId), {
        shopName, tagline, phone, address, logoUrl, bannerUrl, heroTitle, heroSubtitle,
        cloudinaryCloudName: cloudinaryCloudName.trim(),
        cloudinaryUploadPreset: cloudinaryUploadPreset.trim(),
        updatedAt: serverTimestamp()
      }, { merge: true });
      toast.success('স্টোর সেটিংস সেভ হয়েছে!');
    } catch {
      toast.error('সেভ করতে সমস্যা হয়েছে');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
    <form onSubmit={handleSave} style={{ maxWidth: '720px' }}>
      <h1 style={{ fontSize: '24px', fontWeight: '900', margin: '0 0 16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <MdSettings color="#2563eb" /> স্টোর ও Cloudinary সেটিংস
      </h1>

      <div style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>স্টোরের নাম</label>
            <input type="text" value={shopName} onChange={(e) => setShopName(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>ট্যাগলাইন</label>
            <input type="text" value={tagline} onChange={(e) => setTagline(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>হটলাইন / মোবাইল</label>
            <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>দোকানের ঠিকানা</label>
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>স্টোর লোগো</label>
            <input type="file" accept="image/*" onChange={(e) => handleUpload(e, setLogoUrl)} />
            {logoUrl && <img src={logoUrl} alt="Logo" style={{ height: '48px', marginTop: '6px', borderRadius: '6px' }} />}
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>হিরো ব্যানার</label>
            <input type="file" accept="image/*" onChange={(e) => handleUpload(e, setBannerUrl)} />
            {bannerUrl && <img src={bannerUrl} alt="Banner" style={{ height: '48px', marginTop: '6px', borderRadius: '6px' }} />}
          </div>
        </div>

        <input type="text" value={heroTitle} onChange={(e) => setHeroTitle(e.target.value)} placeholder="হোমপেজ হিরো শিরোনাম" style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
        <input type="text" value={heroSubtitle} onChange={(e) => setHeroSubtitle(e.target.value)} placeholder="হোমপেজ হিরো সাব-টাইটেল" style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />

        <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', fontWeight: '800', marginBottom: '8px' }}>Cloudinary ইমেজ আপলোড কনফিগ (ঐচ্ছিক — খালি রাখলে প্ল্যাটফর্ম ডিফল্ট ব্যবহার হবে)</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <input type="text" value={cloudinaryCloudName} onChange={(e) => setCloudinaryCloudName(e.target.value)} placeholder="Cloud Name" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
            <input type="text" value={cloudinaryUploadPreset} onChange={(e) => setCloudinaryUploadPreset(e.target.value)} placeholder="Unsigned Upload Preset" style={{ padding: '8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
          </div>
        </div>

        <button type="submit" disabled={saving} style={{ padding: '11px', borderRadius: '10px', border: 'none', background: '#059669', color: '#fff', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
          <MdSave /> {saving ? 'সেভ হচ্ছে...' : 'স্টোর সেটিংস সেভ করুন'}
        </button>
      </div>
    </form>

      <div style={{ maxWidth: '720px', marginTop: '18px', background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
        <h3 style={{ margin: '0 0 10px', fontSize: '16px', fontWeight: '800' }}>🔐 এডমিন পাসওয়ার্ড পরিবর্তন</h3>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="নতুন পাসওয়ার্ড লিখুন (কমপক্ষে ৬ অক্ষর)"
            style={{ flex: '1 1 220px', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
          />
          <button
            type="button"
            disabled={changingPass}
            onClick={async () => {
              if (newPassword.trim().length < 6) return toast.error('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে');
              setChangingPass(true);
              try {
                await updateDoc(doc(defaultDb, 'shops', shopId), { adminPassword: newPassword.trim(), updatedAt: serverTimestamp() });
                try { await changeOwnPassword(newPassword.trim()); } catch {}
                toast.success('পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!');
                setNewPassword('');
              } catch {
                toast.error('পাসওয়ার্ড পরিবর্তন করতে সমস্যা হয়েছে');
              } finally {
                setChangingPass(false);
              }
            }}
            style={{ padding: '9px 18px', borderRadius: '8px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: '800', cursor: 'pointer' }}
          >
            {changingPass ? 'পরিবর্তন হচ্ছে...' : 'পাসওয়ার্ড পরিবর্তন করুন'}
          </button>
        </div>
      </div>
    </>
  );
};

export default StoreSettings;
