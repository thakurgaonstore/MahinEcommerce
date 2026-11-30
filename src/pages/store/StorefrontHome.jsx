import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { collection, onSnapshot, query, orderBy, limit, doc, getDoc } from 'firebase/firestore';
import { db, defaultDb } from '../../firebase/config';
import { useCart } from '../../context/CartContext';
import { formatCurrency } from '../../utils/formatters';
import { applySeoMeta } from '../../utils/seoHelper';
import { optimizeCloudinaryUrl } from '../../utils/cloudinaryHelper';
import StoreHeader from '../../components/store/StoreHeader';
import { MdShoppingCart, MdFlashOn } from 'react-icons/md';

const StorefrontHome = ({ shopConfig }) => {
  const shopId = shopConfig?.shopId || 'main-shop';
  const { addToCart, setIsCartOpen } = useCart();
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedSubcategory, setSelectedSubcategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [footerCredit, setFooterCredit] = useState({ text: 'Powered by Mahin Ecommerce', url: 'https://mahinecommerce.pages.dev' });

  useEffect(() => {
    getDoc(doc(defaultDb, 'platform', 'landing')).then((s) => {
      if (s.exists()) {
        const d = s.data();
        if (d.footerCreditText) {
          setFooterCredit({ text: d.footerCreditText, url: d.footerCreditUrl || '' });
        }
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const seo = shopConfig?.seo || {};
    applySeoMeta({
      title: seo.title || `${shopConfig?.shopName || 'Mahin Store'} | অনলাইন শপিং`,
      description: seo.description || shopConfig?.tagline || 'সারাদেশে দ্রুত হোম ডেলিভারি',
      keywords: seo.keywords || 'ecommerce, online shopping, bangladesh',
      image: seo.ogImage || shopConfig?.logoUrl || '',
      url: window.location.href,
      gscVerification: seo.gscVerification || '',
      gaId: seo.gaId || '',
      fbPixelId: seo.fbPixelId || ''
    });
  }, [shopConfig]);

  useEffect(() => {
    if (!shopId) return;
    const unsubProd = onSnapshot(
      query(collection(db, 'shops', shopId, 'products'), orderBy('createdAt', 'desc'), limit(120)),
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        setProducts(list.filter((p) => p.isActive !== false));
      },
      () => {}
    );
    const unsubCat = onSnapshot(collection(db, 'shops', shopId, 'categories'), (snap) => {
      const list = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
      setCategories(list);
    }, () => {});
    return () => { unsubProd(); unsubCat(); };
  }, [shopId]);

  const activeCatObj = categories.find((c) => c.name === selectedCategory);
  const subcategories = activeCatObj?.subcategories || [];

  const filteredProducts = products.filter((p) => {
    if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
    if (selectedSubcategory !== 'All' && p.subcategory !== selectedSubcategory) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (p.name || '').toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#f8fafc' }}>
      <StoreHeader shopConfig={shopConfig} searchTerm={searchTerm} onSearchChange={setSearchTerm} />

      {/* Hero Banner */}
      <section style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)', color: '#ffffff', padding: '36px 0' }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
          <div style={{ maxWidth: '600px' }}>
            <span style={{ display: 'inline-block', background: 'rgba(56,189,248,0.2)', color: '#7dd3fc', padding: '4px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: '700', marginBottom: '10px' }}>
              বাংলাদেশের ৬৪ জেলায় ক্যাশ অন ডেলিভারি
            </span>
            <h1 style={{ margin: '0 0 10px', fontSize: 'clamp(24px, 4vw, 38px)', fontWeight: '900', lineHeight: 1.2 }}>
              {shopConfig?.heroTitle || `${shopConfig?.shopName || 'আমাদের স্টোরে'} স্বাগতম`}
            </h1>
            <p style={{ margin: 0, fontSize: '15px', color: '#cbd5e1' }}>
              {shopConfig?.heroSubtitle || 'সেরা মানের পণ্য, সহজ অর্ডার এবং বিকাশ, নগদ, SSLCommerz ও BanglaQR পেমেন্ট সুবিধা।'}
            </p>
          </div>
          {shopConfig?.bannerUrl && (
            <img src={shopConfig.bannerUrl} alt="Banner" style={{ maxHeight: '180px', borderRadius: '14px', objectFit: 'cover' }} />
          )}
        </div>
      </section>

      {/* Category & Subcategory Filter */}
      <section className="container" style={{ paddingTop: '20px', paddingBottom: '10px' }}>
        <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '6px' }}>
          <button
            onClick={() => { setSelectedCategory('All'); setSelectedSubcategory('All'); }}
            style={{
              padding: '7px 16px',
              borderRadius: '999px',
              border: 'none',
              background: selectedCategory === 'All' ? '#2563eb' : '#ffffff',
              color: selectedCategory === 'All' ? '#fff' : '#334155',
              fontWeight: '700',
              fontSize: '13px',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
            }}
          >
            সকল পণ্য
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => { setSelectedCategory(cat.name); setSelectedSubcategory('All'); }}
              style={{
                padding: '7px 16px',
                borderRadius: '999px',
                border: 'none',
                background: selectedCategory === cat.name ? '#2563eb' : '#ffffff',
                color: selectedCategory === cat.name ? '#fff' : '#334155',
                fontWeight: '700',
                fontSize: '13px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
              }}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {subcategories.length > 0 && (
          <div style={{ display: 'flex', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
            <button
              onClick={() => setSelectedSubcategory('All')}
              style={{ padding: '4px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: selectedSubcategory === 'All' ? '#0f172a' : '#fff', color: selectedSubcategory === 'All' ? '#fff' : '#475569', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
            >
              সব সাব-ক্যাটাগরি
            </button>
            {subcategories.map((sub) => (
              <button
                key={sub}
                onClick={() => setSelectedSubcategory(sub)}
                style={{ padding: '4px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: selectedSubcategory === sub ? '#0f172a' : '#fff', color: selectedSubcategory === sub ? '#fff' : '#475569', fontSize: '12px', fontWeight: '600', cursor: 'pointer' }}
              >
                {sub}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Product Grid */}
      <main className="container" style={{ flex: 1, paddingTop: '14px', paddingBottom: '48px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '16px' }}>
          {filteredProducts.map((p) => {
            const hasDiscount = Number(p.discountPrice) > 0 && Number(p.discountPrice) < Number(p.price);
            const activePrice = hasDiscount ? p.discountPrice : p.price;
            const img = optimizeCloudinaryUrl(p.images?.[0] || p.imageUrl || 'https://via.placeholder.com/300?text=Product', 450);
            return (
              <div key={p.id} style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 2px 8px rgba(15,23,42,0.03)' }}>
                <Link to={`/product/${p.slug || p.id}`} style={{ display: 'block' }}>
                  <div style={{ position: 'relative', height: '190px', background: '#f1f5f9', overflow: 'hidden' }}>
                    <img src={img} alt={p.name} loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    {hasDiscount && (
                      <span style={{ position: 'absolute', top: '8px', left: '8px', background: '#dc2626', color: '#fff', fontSize: '11px', fontWeight: '800', padding: '2px 8px', borderRadius: '6px' }}>
                        অফার
                      </span>
                    )}
                  </div>
                  <div style={{ padding: '12px 12px 6px' }}>
                    <div style={{ fontSize: '11px', color: '#64748b', fontWeight: '600' }}>{p.category || 'General'}</div>
                    <h3 style={{ margin: '2px 0 6px', fontSize: '14px', fontWeight: '800', color: '#0f172a', lineHeight: 1.3 }}>{p.name}</h3>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                      <span style={{ fontSize: '16px', fontWeight: '900', color: '#2563eb' }}>{formatCurrency(activePrice)}</span>
                      {hasDiscount && (
                        <span style={{ fontSize: '12px', color: '#94a3b8', textDecoration: 'line-through' }}>{formatCurrency(p.price)}</span>
                      )}
                    </div>
                  </div>
                </Link>
                <div style={{ padding: '10px 12px 12px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                  <button
                    onClick={() => addToCart(p, 1)}
                    style={{ padding: '8px', borderRadius: '8px', border: '1px solid #2563eb', background: '#eff6ff', color: '#2563eb', fontWeight: '700', fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                  >
                    <MdShoppingCart size={14} /> কার্ট
                  </button>
                  <button
                    onClick={() => { addToCart(p, 1); setIsCartOpen(false); navigate('/checkout'); }}
                    style={{ padding: '8px', borderRadius: '8px', border: 'none', background: '#059669', color: '#ffffff', fontWeight: '700', fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                  >
                    <MdFlashOn size={14} /> অর্ডার
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {filteredProducts.length === 0 && (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: '#94a3b8', background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
            কোনো পণ্য পাওয়া যায়নি। এডমিন প্যানেল (/ecomerp) থেকে পণ্য আপলোড করুন।
          </div>
        )}
      </main>

      <footer style={{ background: '#0f172a', color: '#94a3b8', padding: '24px 0', textAlign: 'center', fontSize: '13px' }}>
        <div className="container">
          <div>© {new Date().getFullYear()} {shopConfig?.shopName || 'Mahin Ecommerce'} • সর্বস্বত্ব সংরক্ষিত</div>
          {footerCredit.text && (
            <div style={{ marginTop: '6px', fontSize: '12px' }}>
              {footerCredit.url ? (
                <a href={footerCredit.url} target="_blank" rel="noopener noreferrer" style={{ color: '#60a5fa', fontWeight: '700' }}>
                  {footerCredit.text}
                </a>
              ) : (
                <span>{footerCredit.text}</span>
              )}
            </div>
          )}
        </div>
      </footer>
    </div>
  );
};

export default StorefrontHome;
