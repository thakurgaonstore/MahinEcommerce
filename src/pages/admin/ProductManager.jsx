import React, { useState, useEffect } from 'react';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  getDoc
} from 'firebase/firestore';
import { db, defaultDb } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, slugify } from '../../utils/formatters';
import { uploadToCloudinary } from '../../utils/cloudinaryHelper';
import { toast } from 'react-hot-toast';
import { MdAdd, MdEdit, MdDelete, MdCloudUpload, MdSearch, MdCategory, MdContentCopy, MdOpenInNew } from 'react-icons/md';

const ProductManager = () => {
  const { userProfile } = useAuth();
  const shopId = userProfile?.shopId || 'main-shop';

  const [shopConfig, setShopConfig] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(50);

  // Category / Subcategory Form
  const [newCatName, setNewCatName] = useState('');
  const [newSubcats, setNewSubcats] = useState('');

  // Product Form Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [price, setPrice] = useState('');
  const [discountPrice, setDiscountPrice] = useState('');
  const [stock, setStock] = useState('50');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState([]);
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [seoKeywords, setSeoKeywords] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!shopId) return;
    getDoc(doc(defaultDb, 'shops', shopId)).then((s) => {
      if (s.exists()) setShopConfig(s.data());
    }).catch(() => {});

    const unsubProd = onSnapshot(
      query(collection(db, 'shops', shopId, 'products'), orderBy('createdAt', 'desc')),
      (snap) => {
        setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
    );
    const unsubCat = onSnapshot(collection(db, 'shops', shopId, 'categories'), (snap) => {
      setCategories(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => { unsubProd(); unsubCat(); };
  }, [shopId]);

  const getProductUrl = (pSlug) => {
    const cleanSlug = pSlug || '';
    if (shopConfig?.customDomain) {
      const dom = shopConfig.customDomain.replace(/^https?:\/\//, '').replace(/\/$/, '');
      return `https://${dom}/product/${cleanSlug}`;
    }
    return `${window.location.origin}/${shopId}/product/${cleanSlug}`;
  };

  const handleCopyLink = (url) => {
    navigator.clipboard.writeText(url).then(() => {
      toast.success('পণ্যের লিংক কপি হয়েছে!');
    }).catch(() => {
      toast.error('কপি করা যায়নি');
    });
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const subs = newSubcats.split(',').map((s) => s.trim()).filter(Boolean);
    try {
      const existing = categories.find((c) => c.name.toLowerCase() === newCatName.trim().toLowerCase());
      if (existing) {
        const mergedSubs = Array.from(new Set([...(existing.subcategories || []), ...subs]));
        await updateDoc(doc(db, 'shops', shopId, 'categories', existing.id), { subcategories: mergedSubs });
        toast.success(`"${existing.name}"-এ নতুন সাব-ক্যাটাগরি যোগ হয়েছে`);
      } else {
        await addDoc(collection(db, 'shops', shopId, 'categories'), {
          name: newCatName.trim(),
          subcategories: subs,
          createdAt: serverTimestamp()
        });
        toast.success('ক্যাটাগরি ও সাব-ক্যাটাগরি যুক্ত হয়েছে');
      }
      setNewCatName('');
      setNewSubcats('');
    } catch {
      toast.error('ক্যাটাগরি সেভ করতে সমস্যা হয়েছে');
    }
  };

  const handleDeleteCategory = async (id) => {
    if (!window.confirm('ক্যাটাগরি মুছে ফেলবেন?')) return;
    await deleteDoc(doc(db, 'shops', shopId, 'categories', id));
  };

  const openCreateModal = () => {
    setEditingId(null);
    setName('');
    setSlug('');
    setPrice('');
    setDiscountPrice('');
    setStock('50');
    setCategory(categories[0]?.name || '');
    setSubcategory('');
    setDescription('');
    setImages([]);
    setSeoTitle('');
    setSeoDescription('');
    setSeoKeywords('');
    setIsModalOpen(true);
  };

  const openEditModal = (p) => {
    setEditingId(p.id);
    setName(p.name || '');
    setSlug(p.slug || '');
    setPrice(String(p.price || ''));
    setDiscountPrice(String(p.discountPrice || ''));
    setStock(String(p.stock ?? 0));
    setCategory(p.category || '');
    setSubcategory(p.subcategory || '');
    setDescription(p.description || '');
    setImages(p.images?.length ? p.images : (p.imageUrl ? [p.imageUrl] : []));
    setSeoTitle(p.seoTitle || '');
    setSeoDescription(p.seoDescription || '');
    setSeoKeywords(p.seoKeywords || '');
    setIsModalOpen(true);
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const urls = [];
      for (const file of files) {
        const url = await uploadToCloudinary(file, shopConfig);
        urls.push(url);
      }
      setImages((prev) => [...prev, ...urls]);
      toast.success('ছবি Cloudinary-তে আপলোড হয়েছে!');
    } catch (err) {
      toast.error(err.message || 'ছবি আপলোড ব্যর্থ হয়েছে');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!name.trim() || !price) {
      toast.error('পণ্যের নাম ও দাম দিন');
      return;
    }
    setSaving(true);
    try {
      const finalSlug = slug.trim() || `${slugify(name)}-${Date.now().toString().slice(-4)}`;
      const payload = {
        name: name.trim(),
        slug: finalSlug,
        price: Number(price) || 0,
        discountPrice: Number(discountPrice) || 0,
        stock: Number(stock) || 0,
        category: category || 'General',
        subcategory: subcategory || '',
        description: description.trim(),
        images,
        imageUrl: images[0] || '',
        seoTitle: seoTitle.trim() || name.trim(),
        seoDescription: seoDescription.trim(),
        seoKeywords: seoKeywords.trim(),
        isActive: true,
        updatedAt: serverTimestamp()
      };

      if (editingId) {
        await updateDoc(doc(db, 'shops', shopId, 'products', editingId), payload);
        toast.success('পণ্য আপডেট হয়েছে!');
      } else {
        await addDoc(collection(db, 'shops', shopId, 'products'), {
          ...payload,
          createdAt: serverTimestamp()
        });
        toast.success('নতুন পণ্য আপলোড হয়েছে!');
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error('Save product error:', err);
      toast.error('পণ্য সেভ করতে সমস্যা হয়েছে');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (p) => {
    if (!window.confirm(`"${p.name}" ডিলিট করতে চান?`)) return;
    await deleteDoc(doc(db, 'shops', shopId, 'products', p.id));
    toast.success('পণ্য ডিলিট হয়েছে');
  };

  const selectedCatObj = categories.find((c) => c.name === category);
  const availableSubs = selectedCatObj?.subcategories || [];

  const filteredProducts = products.filter((p) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (p.name || '').toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q);
  });

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '18px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: '900', margin: 0 }}>আনলিমিটেড পণ্য ও ক্যাটাগরি ম্যানেজার</h1>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>Cloudinary ইমেজ আপলোড, ক্যাটাগরি/সাব-ক্যাটাগরি এবং প্রতিটি পণ্যের আলাদা SEO সেটিংস</p>
        </div>
        <button onClick={openCreateModal} style={{ padding: '10px 18px', borderRadius: '10px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: '800', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <MdAdd size={18} /> নতুন পণ্য আপলোড
        </button>
      </div>

      {/* Category & Subcategory Quick Manager */}
      <div style={{ background: '#ffffff', padding: '16px', borderRadius: '14px', border: '1px solid #e2e8f0', marginBottom: '18px' }}>
        <h3 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <MdCategory color="#2563eb" /> ক্যাটাগরি ও সাব-ক্যাটাগরি
        </h3>
        <form onSubmit={handleAddCategory} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
          <input type="text" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="ক্যাটাগরি নাম (যেমন: Fashion)" style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', flex: '1 1 180px' }} />
          <input type="text" value={newSubcats} onChange={(e) => setNewSubcats(e.target.value)} placeholder="সাব-ক্যাটাগরি কমা দিয়ে (যেমন: T-Shirt, Panjabi, Sharee)" style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', flex: '2 1 240px' }} />
          <button type="submit" style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: '#059669', color: '#fff', fontWeight: '700', fontSize: '13px', cursor: 'pointer' }}>+ যোগ করুন</button>
        </form>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {categories.map((c) => (
            <div key={c.id} style={{ background: '#f1f5f9', padding: '5px 10px', borderRadius: '8px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <b>{c.name}</b>
              {c.subcategories?.length > 0 && <span style={{ color: '#64748b' }}>({c.subcategories.join(', ')})</span>}
              <button onClick={() => handleDeleteCategory(c.id)} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontWeight: '800' }}>×</button>
            </div>
          ))}
        </div>
      </div>

      {/* Product Table */}
      <div style={{ background: '#ffffff', padding: '16px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
        <div style={{ position: 'relative', maxWidth: '320px', marginBottom: '12px' }}>
          <MdSearch size={18} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="পণ্য খুঁজুন..." style={{ width: '100%', padding: '8px 12px 8px 34px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }} />
        </div>

        <div className="table-responsive">
          <table className="ecom-table" style={{ fontSize: '13px' }}>
            <thead>
              <tr>
                <th>ছবি</th>
                <th>পণ্যের নাম ও SEO Slug</th>
                <th>ক্যাটাগরি</th>
                <th>মূল্য / ডিসকাউন্ট</th>
                <th>স্টক</th>
                <th>অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.slice(0, visibleLimit).map((p) => {
                const prodUrl = getProductUrl(p.slug || p.id);
                return (
                <tr key={p.id}>
                  <td><img src={p.images?.[0] || p.imageUrl || 'https://via.placeholder.com/40'} alt="" style={{ width: '44px', height: '44px', objectFit: 'cover', borderRadius: '8px' }} /></td>
                  <td>
                    <div style={{ fontWeight: '700' }}>{p.name}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '11px', color: '#2563eb', fontWeight: '600' }}>{prodUrl}</span>
                      <button type="button" onClick={() => handleCopyLink(prodUrl)} title="লিংক কপি করুন" style={{ padding: '2px 6px', borderRadius: '4px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '10px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                        <MdContentCopy size={11} /> কপি
                      </button>
                      <a href={prodUrl} target="_blank" rel="noreferrer" title="প্রিভিউ দেখুন" style={{ padding: '2px 6px', borderRadius: '4px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#2563eb', fontSize: '10px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                        <MdOpenInNew size={11} /> দেখুন
                      </a>
                    </div>
                  </td>
                  <td>{p.category}{p.subcategory ? ` › ${p.subcategory}` : ''}</td>
                  <td>
                    <b>{formatCurrency(p.discountPrice > 0 ? p.discountPrice : p.price)}</b>
                    {p.discountPrice > 0 && <span style={{ marginLeft: '6px', textDecoration: 'line-through', color: '#94a3b8', fontSize: '11px' }}>{formatCurrency(p.price)}</span>}
                  </td>
                  <td>{p.stock ?? 0}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button onClick={() => openEditModal(p)} style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#2563eb', cursor: 'pointer' }}><MdEdit size={16} /></button>
                      <button onClick={() => handleDeleteProduct(p)} style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', cursor: 'pointer' }}><MdDelete size={16} /></button>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredProducts.length > visibleLimit && (
          <div style={{ textAlign: 'center', marginTop: '14px' }}>
            <button onClick={() => setVisibleLimit((v) => v + 50)} style={{ padding: '8px 18px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontWeight: '700', cursor: 'pointer' }}>
              আরও পণ্য দেখুন ({filteredProducts.length - visibleLimit} বাকি)
            </button>
          </div>
        )}
      </div>

      {/* Create / Edit Product Modal */}
      {isModalOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '14px' }}>
          <div style={{ background: '#fff', width: '100%', maxWidth: '660px', maxHeight: '92vh', overflowY: 'auto', borderRadius: '18px', padding: '22px' }}>
            <h2 style={{ margin: '0 0 14px', fontSize: '18px', fontWeight: '900' }}>{editingId ? 'পণ্য আপডেট করুন' : 'নতুন পণ্য আপলোড করুন'}</h2>
            <form onSubmit={handleSaveProduct} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700' }}>পণ্যের নাম *</label>
                  <input type="text" required value={name} onChange={(e) => { setName(e.target.value); if (!editingId) setSlug(slugify(e.target.value)); }} style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700' }}>SEO URL Slug</label>
                  <input type="text" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="auto-generated" style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700' }}>নিয়মিত দাম (৳) *</label>
                  <input type="number" required value={price} onChange={(e) => setPrice(e.target.value)} style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700' }}>অফার/ডিসকাউন্ট দাম (৳)</label>
                  <input type="number" value={discountPrice} onChange={(e) => setDiscountPrice(e.target.value)} style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700' }}>স্টক পরিমাণ</label>
                  <input type="number" value={stock} onChange={(e) => setStock(e.target.value)} style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700' }}>ক্যাটাগরি</label>
                  <select value={category} onChange={(e) => { setCategory(e.target.value); setSubcategory(''); }} style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                    <option value="">General</option>
                    {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '700' }}>সাব-ক্যাটাগরি</label>
                  <select value={subcategory} onChange={(e) => setSubcategory(e.target.value)} style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                    <option value="">নির্বাচন করুন</option>
                    {availableSubs.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: '700' }}>পণ্যের বিবরণ</label>
                <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
              </div>

              {/* Cloudinary Image Upload */}
              <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '10px', border: '1px dashed #94a3b8' }}>
                <label style={{ fontSize: '12px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                  <MdCloudUpload size={18} color="#2563eb" /> পণ্যের ছবি আপলোড (Cloudinary)
                </label>
                <input type="file" multiple accept="image/*" onChange={handleImageUpload} disabled={uploading} />
                {uploading && <span style={{ fontSize: '12px', color: '#2563eb', marginLeft: '8px' }}>আপলোড হচ্ছে...</span>}
                <div style={{ display: 'flex', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
                  {images.map((url, idx) => (
                    <div key={idx} style={{ position: 'relative' }}>
                      <img src={url} alt="" style={{ width: '60px', height: '60px', objectFit: 'cover', borderRadius: '8px' }} />
                      <button type="button" onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))} style={{ position: 'absolute', top: '-4px', right: '-4px', background: '#dc2626', color: '#fff', border: 'none', borderRadius: '50%', width: '18px', height: '18px', fontSize: '11px', cursor: 'pointer' }}>×</button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Per-Product SEO Settings */}
              <div style={{ background: '#eff6ff', padding: '12px', borderRadius: '10px', border: '1px solid #bfdbfe' }}>
                <div style={{ fontSize: '12px', fontWeight: '800', color: '#1e3a8a', marginBottom: '8px' }}>🔍 পণ্যের SEO সেটিংস (Google Search Optimization)</div>
                <input type="text" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} placeholder="SEO Meta Title" style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '6px', fontSize: '12px' }} />
                <input type="text" value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} placeholder="SEO Meta Description (150 characters)" style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '6px', fontSize: '12px' }} />
                <input type="text" value={seoKeywords} onChange={(e) => setSeoKeywords(e.target.value)} placeholder="SEO Keywords (কমা দিয়ে)" style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
              </div>

              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '6px' }}>
                <button type="button" onClick={() => setIsModalOpen(false)} style={{ padding: '9px 16px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}>বাতিল</button>
                <button type="submit" disabled={saving || uploading} style={{ padding: '9px 20px', borderRadius: '8px', border: 'none', background: '#059669', color: '#fff', fontWeight: '800', cursor: 'pointer' }}>
                  {saving ? 'সেভ হচ্ছে...' : 'সংরক্ষণ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductManager;
