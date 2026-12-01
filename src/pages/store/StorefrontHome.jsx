import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { collection, onSnapshot, query, orderBy, limit, doc, getDoc } from 'firebase/firestore';
import { db, defaultDb } from '../../firebase/config';
import { useCart } from '../../context/CartContext';
import { formatCurrency } from '../../utils/formatters';
import { applySeoMeta } from '../../utils/seoHelper';
import { optimizeCloudinaryUrl } from '../../utils/cloudinaryHelper';
import StoreHeader from '../../components/store/StoreHeader';
import { MdShoppingCart, MdFlashOn, MdVerified, MdLocalShipping, MdReplay, MdSecurity, MdCategory } from 'react-icons/md';

const StorefrontHome = ({ shopConfig, basePath = '' }) => {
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

  const flashDeals = products.filter((p) => Number(p.discountPrice) > 0 && Number(p.discountPrice) < Number(p.price)).slice(0, 6);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#f4f6f9' }}>
      <StoreHeader shopConfig={shopConfig} basePath={basePath} searchTerm={searchTerm} onSearchChange={setSearchTerm} />

      {/* Cartup-Style Hero + Category Sidebar */}
      <section className="container" style={{ paddingTop: '14px', paddingBottom: '12px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px', alignItems: 'stretch' }}>
          {/* Category Menu Card (Desktop-friendly) */}
          {categories.length > 0 && (
            <div style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '12px', maxWidth: '280px', display: typeof window !== 'undefined' && window.innerWidth < 768 ? 'none' : 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ fontSize: '13px', fontWeight: '800', color: '#0f172a', padding: '4px 8px 8px', borderBottom: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <MdCategory color="#f97316" /> ক্যাটাগরি সমূহ
              </div>
              <button
                onClick={() => { setSelectedCategory('All'); setSelectedSubcategory('All'); }}
                style={{ textAlign: 'left', padding: '7px 10px', borderRadius: '8px', border: 'none', background: selectedCategory === 'All' ? '#fff7ed' : 'transparent', color: selectedCategory === 'All' ? '#ea580c' : '#334155', fontWeight: '700', fontSize: '13px', cursor: 'pointer' }}
              >
                সকল পণ্য
              </button>
              {categories.slice(0, 9).map((c) => (
                <button
                  key={c.id}
                  onClick={() => { setSelectedCategory(c.name); setSelectedSubcategory('All'); }}
                  style={{ textAlign: 'left', padding: '7px 10px', borderRadius: '8px', border: 'none', background: selectedCategory === c.name ? '#fff7ed' : 'transparent', color: selectedCategory === c.name ? '#ea580c' : '#334155', fontWeight: selectedCategory === c.name ? '800' : '600', fontSize: '13px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between' }}
                >
                  <span>{c.name}</span>
                  <span style={{ color: '#94a3b8', fontSize: '11px' }}>›</span>
                </button>
              ))}
            </div>
          )}

          {/* Hero Banner */}
          <div style={{
            flex: 1,
            gridColumn: categories.length > 0 && typeof window !== 'undefined' && window.innerWidth >= 768 ? 'span 2' : 'auto',
            background: 'linear-gradient(135deg, #f97316 0%, #ea580c 45%, #1e3a8a 100%)',
            borderRadius: '16px',
            padding: '28px 24px',
            color: '#ffffff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '16px',
            boxShadow: '0 10px 26px rgba(234, 88, 12, 0.2)'
          }}>
            <div style={{ maxWidth: '520px' }}>
              <span style={{ display: 'inline-block', background: 'rgba(255,255,255,0.2)', padding: '4px 12px', borderRadius: '999px', fontSize: '11.5px', fontWeight: '800', marginBottom: '10px' }}>
                🔥 সেরা অফার ও দ্রুত ডেলিভারি
              </span>
              <h1 style={{ margin: '0 0 8px', fontSize: 'clamp(22px, 3.6vw, 34px)', fontWeight: '900', lineHeight: 1.2 }}>
                {shopConfig?.heroTitle || `${shopConfig?.shopName || 'আমাদের স্টোরে'} স্বাগতম`}
              </h1>
              <p style={{ margin: 0, fontSize: '14px', color: '#ffedd5', lineHeight: 1.5 }}>
                {shopConfig?.heroSubtitle || 'সেরা মানের পণ্য, সহজ অর্ডার এবং বিকাশ, নগদ, SSLCommerz ও BanglaQR পেমেন্ট সুবিধা।'}
              </p>
            </div>
            {shopConfig?.bannerUrl && (
              <img src={optimizeCloudinaryUrl(shopConfig.bannerUrl, 500)} alt="Banner" style={{ maxHeight: '170px', borderRadius: '12px', objectFit: 'cover', boxShadow: '0 8px 20px rgba(0,0,0,0.2)' }} />
            )}
          </div>
        </div>

        {/* 4 Trust Badges Strip */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: '10px', marginTop: '12px' }}>
          {[
            { icon: <MdVerified size={18} color="#059669" />, text: '১০০% অরিজিনাল পণ্য' },
            { icon: <MdLocalShipping size={18} color="#2563eb" />, text: '৬৪ জেলায় ডেলিভারি' },
            { icon: <MdReplay size={18} color="#f97316" />, text: 'সহজ রিটার্ন সুবিধা' },
            { icon: <MdSecurity size={18} color="#7c3aed" />, text: 'নিরাপদ অনলাইন পেমেন্ট' }
          ].map((b, i) => (
            <div key={i} style={{ background: '#ffffff', borderRadius: '10px', padding: '10px 12px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: '700', color: '#334155' }}>
              {b.icon}
              <span>{b.text}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Mobile-friendly Category & Subcategory Pills */}
      <section className="container" style={{ paddingTop: '6px', paddingBottom: '8px' }}>
        <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '6px' }}>
          <button
            onClick={() => { setSelectedCategory('All'); setSelectedSubcategory('All'); }}
            style={{
              padding: '7px 16px',
              borderRadius: '999px',
              border: 'none',
              background: selectedCategory === 'All' ? '#f97316' : '#ffffff',
              color: selectedCategory === 'All' ? '#fff' : '#334155',
              fontWeight: '700',
              fontSize: '12.5px',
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
                background: selectedCategory === cat.name ? '#f97316' : '#ffffff',
                color: selectedCategory === cat.name ? '#fff' : '#334155',
                fontWeight: '700',
                fontSize: '12.5px',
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
          <div style={{ display: 'flex', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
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

      {/* Main Product Grid */}
      <main className="container" style={{ flex: 1, paddingTop: '10px', paddingBottom: '48px' }}>
        {flashDeals.length > 0 && selectedCategory === 'All' && !searchTerm && (
          <div style={{ marginBottom: '22px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
              <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '900', color: '#0f172a' }}>⚡ ফ্ল্যাশ ডিলস & অফার</h2>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(165px, 1fr))', gap: '12px' }}>
              {flashDeals.map((p) => {
                const offPct = Math.round(((Number(p.price) - Number(p.discountPrice)) / Number(p.price)) * 100);
                const img = optimizeCloudinaryUrl(p.images?.[0] || p.imageUrl || 'https://via.placeholder.com/300?text=Product', 400);
                return (
                  <Link key={`flash-${p.id}`} to={`${basePath}/product/${p.slug || p.id}`} style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #fed7aa', overflow: 'hidden', display: 'block' }}>
                    <div style={{ position: 'relative', height: '145px', background: '#f8fafc' }}>
                      <img src={img} alt={p.name} loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <span style={{ position: 'absolute', top: '6px', left: '6px', background: '#ea580c', color: '#fff', fontSize: '10px', fontWeight: '800', padding: '2px 7px', borderRadius: '6px' }}>
                        -{offPct}%
                      </span>
                    </div>
                    <div style={{ padding: '10px' }}>
                      <div style={{ fontSize: '12.5px', fontWeight: '700', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '4px' }}>
                        <span style={{ fontSize: '15px', fontWeight: '900', color: '#ea580c' }}>{formatCurrency(p.discountPrice)}</span>
                        <span style={{ fontSize: '11px', color: '#94a3b8', textDecoration: 'line-through' }}>{formatCurrency(p.price)}</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        <h2 style={{ margin: '0 0 12px', fontSize: '18px', fontWeight: '900', color: '#0f172a' }}>
          {selectedCategory === 'All' ? 'সকল পণ্য' : selectedCategory} ({filteredProducts.length})
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: '14px' }}>
          {filteredProducts.map((p) => {
            const hasDiscount = Number(p.discountPrice) > 0 && Number(p.discountPrice) < Number(p.price);
            const activePrice = hasDiscount ? p.discountPrice : p.price;
            const offPct = hasDiscount ? Math.round(((Number(p.price) - Number(p.discountPrice)) / Number(p.price)) * 100) : 0;
            const img = optimizeCloudinaryUrl(p.images?.[0] || p.imageUrl || 'https://via.placeholder.com/300?text=Product', 450);

            return (
              <div key={p.id} style={{ background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 2px 8px rgba(15,23,42,0.03)' }}>
                <Link to={`${basePath}/product/${p.slug || p.id}`} style={{ display: 'block' }}>
                  <div style={{ position: 'relative', height: '175px', background: '#f8fafc', overflow: 'hidden' }}>
                    <img src={img} alt={p.name} loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    {hasDiscount && (
                      <span style={{ position: 'absolute', top: '8px', left: '8px', background: '#dc2626', color: '#fff', fontSize: '10.5px', fontWeight: '800', padding: '2px 7px', borderRadius: '6px' }}>
                        -{offPct}% OFF
                      </span>
                    )}
                  </div>
                  <div style={{ padding: '10px 12px 4px' }}>
                    <div style={{ fontSize: '10.5px', color: '#64748b', fontWeight: '600' }}>
                      {p.category || 'General'}{p.subcategory ? ` › ${p.subcategory}` : ''}
                    </div>
                    <h3 style={{ margin: '3px 0 6px', fontSize: '13.5px', fontWeight: '800', color: '#0f172a', lineHeight: 1.3 }}>{p.name}</h3>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '7px' }}>
                      <span style={{ fontSize: '15.5px', fontWeight: '900', color: '#ea580c' }}>{formatCurrency(activePrice)}</span>
                      {hasDiscount && (
                        <span style={{ fontSize: '11.5px', color: '#94a3b8', textDecoration: 'line-through' }}>{formatCurrency(p.price)}</span>
                      )}
                    </div>
                  </div>
                </Link>
                <div style={{ padding: '8px 10px 10px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                  <button
                    onClick={() => addToCart(p, 1)}
                    style={{ padding: '7px', borderRadius: '8px', border: '1px solid #2563eb', background: '#eff6ff', color: '#2563eb', fontWeight: '700', fontSize: '11.5px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}
                  >
                    <MdShoppingCart size={14} /> কার্ট
                  </button>
                  <button
                    onClick={() => { addToCart(p, 1); setIsCartOpen(false); navigate(`${basePath}/checkout`); }}
                    style={{ padding: '7px', borderRadius: '8px', border: 'none', background: '#f97316', color: '#ffffff', fontWeight: '800', fontSize: '11.5px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}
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
