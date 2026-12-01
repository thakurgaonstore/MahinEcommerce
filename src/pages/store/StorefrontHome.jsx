import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { collection, onSnapshot, query, orderBy, limit, doc, getDoc } from 'firebase/firestore';
import { db, defaultDb } from '../../firebase/config';
import { useCart } from '../../context/CartContext';
import { formatCurrency } from '../../utils/formatters';
import { applySeoMeta } from '../../utils/seoHelper';
import { optimizeCloudinaryUrl } from '../../utils/cloudinaryHelper';
import StoreHeader from '../../components/store/StoreHeader';
import { MdShoppingCart, MdFlashOn, MdVerified, MdLocalShipping, MdReplay, MdSecurity, MdArrowDownward } from 'react-icons/md';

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
  const [countdown, setCountdown] = useState({ h: '05', m: '42', s: '18' });

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const remSec = 24 * 3600 - (now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds());
      const h = String(Math.floor(remSec / 3600)).padStart(2, '0');
      const m = String(Math.floor((remSec % 3600) / 60)).padStart(2, '0');
      const s = String(remSec % 60).padStart(2, '0');
      setCountdown({ h, m, s });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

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

  const flashDeals = products.filter((p) => Number(p.discountPrice) > 0 && Number(p.discountPrice) < Number(p.price)).slice(0, 5);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#f5f6f8' }}>
      <StoreHeader
        shopConfig={shopConfig}
        basePath={basePath}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={(cat) => { setSelectedCategory(cat); setSelectedSubcategory('All'); }}
      />

      {/* Full-Width Cartup-Style Hero Banner */}
      <section className="container" style={{ paddingTop: '14px' }}>
        <div style={{
          width: '100%',
          background: shopConfig?.bannerUrl
            ? `linear-gradient(90deg, rgba(15,23,42,0.82) 0%, rgba(15,23,42,0.35) 100%), url(${optimizeCloudinaryUrl(shopConfig.bannerUrl, 1200)}) center/cover no-repeat`
            : 'linear-gradient(120deg, #be185d 0%, #db2777 40%, #0284c7 100%)',
          borderRadius: '16px',
          padding: '34px 28px',
          color: '#ffffff',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '18px',
          minHeight: '210px',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.1)'
        }}>
          <div style={{ maxWidth: '580px' }}>
            <span style={{ display: 'inline-block', background: 'rgba(255,255,255,0.2)', padding: '4px 12px', borderRadius: '999px', fontSize: '12px', fontWeight: '800', marginBottom: '10px' }}>
              🎉 সেরা অফার • সারাদেশে ক্যাশ অন ডেলিভারি
            </span>
            <h1 style={{ margin: '0 0 8px', fontSize: 'clamp(22px, 3.8vw, 38px)', fontWeight: '900', lineHeight: 1.18 }}>
              {shopConfig?.heroTitle || `${shopConfig?.shopName || 'আমাদের স্টোরে'} স্বাগতম`}
            </h1>
            <p style={{ margin: 0, fontSize: '14.5px', color: '#f1f5f9', lineHeight: 1.5 }}>
              {shopConfig?.heroSubtitle || 'সেরা মানের পণ্য, আকর্ষণীয় ছাড় এবং বিকাশ, নগদ, SSLCommerz ও BanglaQR পেমেন্ট সুবিধা।'}
            </p>
          </div>
          <a
            href="#all-products"
            style={{ padding: '11px 22px', borderRadius: '999px', background: '#ffffff', color: '#0f172a', fontWeight: '800', fontSize: '13.5px', boxShadow: '0 6px 18px rgba(0,0,0,0.18)' }}
          >
            এখনই কিনুন →
          </a>
        </div>

        {/* Cartup-Style 4 Feature Chips Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px', marginTop: '12px' }}>
          {[
            { icon: <MdVerified size={20} color="#0284c7" />, title: '১০০% অরিজিনাল', sub: 'যাচাইকৃত পণ্য' },
            { icon: <MdLocalShipping size={20} color="#db2777" />, title: '৬৪ জেলায় ডেলিভারি', sub: 'দ্রুত হোম ডেলিভারি' },
            { icon: <MdReplay size={20} color="#ea580c" />, title: 'সহজ রিটার্ন', sub: '৭ দিনের রিটার্ন সুবিধা' },
            { icon: <MdSecurity size={20} color="#059669" />, title: 'নিরাপদ পেমেন্ট', sub: 'COD ও অনলাইন পেমেন্ট' }
          ].map((b, i) => (
            <div key={i} style={{ background: '#ffffff', borderRadius: '12px', padding: '11px 14px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '10px' }}>
              {b.icon}
              <div>
                <div style={{ fontSize: '12.5px', fontWeight: '800', color: '#0f172a' }}>{b.title}</div>
                <div style={{ fontSize: '11px', color: '#64748b' }}>{b.sub}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Subcategory Pills when a category is selected */}
      {subcategories.length > 0 && (
        <section className="container" style={{ paddingTop: '12px' }}>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button
              onClick={() => setSelectedSubcategory('All')}
              style={{ padding: '5px 14px', borderRadius: '999px', border: '1px solid #cbd5e1', background: selectedSubcategory === 'All' ? '#db2777' : '#fff', color: selectedSubcategory === 'All' ? '#fff' : '#334155', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
            >
              সব {selectedCategory}
            </button>
            {subcategories.map((sub) => (
              <button
                key={sub}
                onClick={() => setSelectedSubcategory(sub)}
                style={{ padding: '5px 14px', borderRadius: '999px', border: '1px solid #cbd5e1', background: selectedSubcategory === sub ? '#db2777' : '#fff', color: selectedSubcategory === sub ? '#fff' : '#334155', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}
              >
                {sub}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Cartup-Style Flash Sale Strip */}
      <main className="container" style={{ flex: 1, paddingTop: '16px', paddingBottom: '48px' }}>
        {flashDeals.length > 0 && selectedCategory === 'All' && !searchTerm && (
          <section style={{ background: 'linear-gradient(135deg, #ecfeff 0%, #f0f9ff 100%)', borderRadius: '16px', padding: '16px', border: '1px solid #bae6fd', marginBottom: '22px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: '12px', alignItems: 'stretch' }}>
              {/* Left Flash Sale Timer Card */}
              <div style={{ background: '#ffffff', borderRadius: '12px', padding: '16px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', border: '1px solid #bae6fd' }}>
                <div style={{ fontSize: '20px', fontWeight: '900', color: '#0284c7', letterSpacing: '-0.5px' }}>⚡ FLASH SALE</div>
                <div style={{ fontSize: '11px', fontWeight: '700', color: '#db2777', margin: '4px 0 10px' }}>সীমিত সময়ের অফার</div>
                <div style={{ display: 'flex', gap: '5px', alignItems: 'center', fontWeight: '900', fontSize: '14px' }}>
                  <span style={{ background: '#0f172a', color: '#fff', padding: '4px 7px', borderRadius: '6px' }}>{countdown.h}</span>:
                  <span style={{ background: '#0f172a', color: '#fff', padding: '4px 7px', borderRadius: '6px' }}>{countdown.m}</span>:
                  <span style={{ background: '#0f172a', color: '#fff', padding: '4px 7px', borderRadius: '6px' }}>{countdown.s}</span>
                </div>
              </div>

              {flashDeals.map((p) => {
                const offPct = Math.round(((Number(p.price) - Number(p.discountPrice)) / Number(p.price)) * 100);
                const img = optimizeCloudinaryUrl(p.images?.[0] || p.imageUrl || 'https://via.placeholder.com/300?text=Product', 400);
                return (
                  <Link key={`flash-${p.id}`} to={`${basePath}/product/${p.slug || p.id}`} style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                    <div style={{ position: 'relative', height: '145px', background: '#fff', padding: '8px' }}>
                      <img src={img} alt={p.name} loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                      <span style={{ position: 'absolute', top: '8px', left: '8px', background: '#db2777', color: '#fff', fontSize: '10.5px', fontWeight: '800', padding: '2px 7px', borderRadius: '6px' }}>
                        -{offPct}%
                      </span>
                    </div>
                    <div style={{ padding: '8px 10px 10px' }}>
                      <div style={{ fontSize: '12.5px', fontWeight: '700', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '4px' }}>
                        <span style={{ fontSize: '15px', fontWeight: '900', color: '#db2777' }}>{formatCurrency(p.discountPrice)}</span>
                        <span style={{ fontSize: '11px', color: '#94a3b8', textDecoration: 'line-through' }}>{formatCurrency(p.price)}</span>
                      </div>
                      <div style={{ height: '4px', background: '#e2e8f0', borderRadius: '4px', marginTop: '6px', overflow: 'hidden' }}>
                        <div style={{ width: '65%', height: '100%', background: '#0f172a' }} />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Recommended Categories Circular Chips (Cartup style) */}
        {categories.length > 0 && selectedCategory === 'All' && !searchTerm && (
          <section style={{ marginBottom: '22px' }}>
            <h2 style={{ margin: '0 0 12px', fontSize: '18px', fontWeight: '900', color: '#0f172a' }}>পছন্দের ক্যাটাগরি সমূহ</h2>
            <div style={{ display: 'flex', gap: '16px', overflowX: 'auto', paddingBottom: '6px' }}>
              {categories.map((c) => {
                const catProd = products.find((p) => p.category === c.name && (p.images?.[0] || p.imageUrl));
                const catImg = catProd ? optimizeCloudinaryUrl(catProd.images?.[0] || catProd.imageUrl, 200) : '';
                return (
                  <button
                    key={c.id}
                    onClick={() => { setSelectedCategory(c.name); setSelectedSubcategory('All'); }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', minWidth: '86px' }}
                  >
                    <div style={{ width: '74px', height: '74px', borderRadius: '50%', background: '#ffffff', border: '2px solid #e2e8f0', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.05)' }}>
                      {catImg ? (
                        <img src={catImg} alt={c.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <span style={{ fontSize: '24px' }}>🛍️</span>
                      )}
                    </div>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#0f172a' }}>{c.name}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* All Products Grid */}
        <h2 id="all-products" style={{ margin: '0 0 12px', fontSize: '18px', fontWeight: '900', color: '#0f172a' }}>
          {selectedCategory === 'All' ? 'সকল পণ্য' : selectedCategory} ({filteredProducts.length})
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '14px' }}>
          {filteredProducts.map((p) => {
            const hasDiscount = Number(p.discountPrice) > 0 && Number(p.discountPrice) < Number(p.price);
            const activePrice = hasDiscount ? p.discountPrice : p.price;
            const offPct = hasDiscount ? Math.round(((Number(p.price) - Number(p.discountPrice)) / Number(p.price)) * 100) : 0;
            const img = optimizeCloudinaryUrl(p.images?.[0] || p.imageUrl || 'https://via.placeholder.com/300?text=Product', 450);

            return (
              <div key={p.id} style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 2px 6px rgba(15,23,42,0.03)' }}>
                <Link to={`${basePath}/product/${p.slug || p.id}`} style={{ display: 'block' }}>
                  <div style={{ position: 'relative', height: '175px', background: '#ffffff', padding: '10px' }}>
                    <img src={img} alt={p.name} loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                    {hasDiscount && (
                      <span style={{ position: 'absolute', top: '8px', left: '8px', background: '#db2777', color: '#fff', fontSize: '10px', fontWeight: '800', padding: '2px 7px', borderRadius: '6px' }}>
                        -{offPct}% OFF
                      </span>
                    )}
                  </div>
                  <div style={{ padding: '4px 12px 6px' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', background: '#0f172a', color: '#fff', fontSize: '9.5px', fontWeight: '800', padding: '1px 6px', borderRadius: '4px', marginBottom: '4px' }}>
                      ✓ Verified
                    </div>
                    <h3 style={{ margin: '2px 0 4px', fontSize: '13.5px', fontWeight: '700', color: '#0f172a', lineHeight: 1.3 }}>{p.name}</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      {hasDiscount && (
                        <span style={{ fontSize: '11px', color: '#db2777', fontWeight: '800', display: 'inline-flex', alignItems: 'center' }}>
                          <MdArrowDownward size={11} />{offPct}%
                        </span>
                      )}
                      {hasDiscount && (
                        <span style={{ fontSize: '11.5px', color: '#94a3b8', textDecoration: 'line-through' }}>{formatCurrency(p.price)}</span>
                      )}
                      <span style={{ fontSize: '15.5px', fontWeight: '900', color: '#0f172a' }}>{formatCurrency(activePrice)}</span>
                    </div>
                  </div>
                </Link>
                <div style={{ padding: '8px 10px 10px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                  <button
                    onClick={() => addToCart(p, 1)}
                    style={{ padding: '8px', borderRadius: '8px', border: 'none', background: '#cffafe', color: '#0e7490', fontWeight: '800', fontSize: '11.5px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}
                  >
                    <MdShoppingCart size={14} /> Add to Cart
                  </button>
                  <button
                    onClick={() => { addToCart(p, 1); setIsCartOpen(false); navigate(`${basePath}/checkout`); }}
                    style={{ padding: '8px', borderRadius: '8px', border: 'none', background: '#db2777', color: '#ffffff', fontWeight: '800', fontSize: '11.5px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '3px' }}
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
