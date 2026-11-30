import React, { useState, useEffect } from 'react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import { uploadToCloudinary } from '../../utils/cloudinaryHelper';
import { toast } from 'react-hot-toast';
import { MdPublic, MdSave } from 'react-icons/md';

const SeoSettings = () => {
  const { userProfile } = useAuth();
  const shopId = userProfile?.shopId || 'main-shop';

  const [shopConfig, setShopConfig] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [keywords, setKeywords] = useState('');
  const [ogImage, setOgImage] = useState('');
  const [gaId, setGaId] = useState('');
  const [fbPixelId, setFbPixelId] = useState('');
  const [gscVerification, setGscVerification] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!shopId) return;
    getDoc(doc(db, 'shops', shopId)).then((snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setShopConfig(d);
        if (d.seo) {
          setTitle(d.seo.title || '');
          setDescription(d.seo.description || '');
          setKeywords(d.seo.keywords || '');
          setOgImage(d.seo.ogImage || '');
          setGaId(d.seo.gaId || '');
          setFbPixelId(d.seo.fbPixelId || '');
          setGscVerification(d.seo.gscVerification || '');
        }
      }
    }).catch(() => {});
  }, [shopId]);

  const handleOgUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadToCloudinary(file, shopConfig);
      setOgImage(url);
      toast.success('OG Image আপলোড হয়েছে!');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await setDoc(doc(db, 'shops', shopId), {
        seo: { title, description, keywords, ogImage, gaId, fbPixelId, gscVerification },
        updatedAt: serverTimestamp()
      }, { merge: true });
      toast.success('সুপার SEO সেটিংস সেভ হয়েছে!');
    } catch {
      toast.error('সেভ করতে সমস্যা হয়েছে');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} style={{ maxWidth: '720px' }}>
      <h1 style={{ fontSize: '24px', fontWeight: '900', margin: '0 0 16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <MdPublic color="#2563eb" /> সুপার SEO ও মার্কেটিং সেটিংস
      </h1>

      <div style={{ background: '#fff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>সাইট SEO টাইটেল (Title Tag)</label>
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Best Online Shop in Bangladesh | Store Name" style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>Meta Description</label>
          <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Google search preview description..." style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>Meta Keywords (কমা দিয়ে)</label>
          <input type="text" value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="online shop bd, fashion, electronics" style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>Social Share OG Image (Cloudinary)</label>
          <input type="file" accept="image/*" onChange={handleOgUpload} />
          {ogImage && <img src={ogImage} alt="OG" style={{ height: '70px', borderRadius: '8px', marginTop: '6px', display: 'block' }} />}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>Google Analytics ID (G-XXXX)</label>
            <input type="text" value={gaId} onChange={(e) => setGaId(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>Facebook Pixel ID</label>
            <input type="text" value={fbPixelId} onChange={(e) => setFbPixelId(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
          </div>
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>Google Search Console Verification Code</label>
          <input type="text" value={gscVerification} onChange={(e) => setGscVerification(e.target.value)} style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
        </div>

        <button type="submit" disabled={saving} style={{ padding: '11px', borderRadius: '10px', border: 'none', background: '#059669', color: '#fff', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', marginTop: '6px' }}>
          <MdSave /> {saving ? 'সেভ হচ্ছে...' : 'SEO সেটিংস সেভ করুন'}
        </button>
      </div>
    </form>
  );
};

export default SeoSettings;
