import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { collection, query, where, getDocs, doc, getDoc, limit } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useCart } from '../../context/CartContext';
import { formatCurrency } from '../../utils/formatters';
import { applySeoMeta } from '../../utils/seoHelper';
import StoreHeader from '../../components/store/StoreHeader';
import { MdShoppingCart, MdFlashOn, MdArrowBack } from 'react-icons/md';

const ProductDetail = ({ shopConfig, basePath = '' }) => {
  const { slug } = useParams();
  const shopId = shopConfig?.shopId || 'main-shop';
  const { addToCart } = useCart();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [selectedImage, setSelectedImage] = useState('');
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        let found = null;
        const q = query(collection(db, 'shops', shopId, 'products'), where('slug', '==', slug), limit(1));
        const snap = await getDocs(q);
        if (!snap.empty) {
          found = { id: snap.docs[0].id, ...snap.docs[0].data() };
        } else {
          const byId = await getDoc(doc(db, 'shops', shopId, 'products', slug));
          if (byId.exists()) found = { id: byId.id, ...byId.data() };
        }
        if (active && found) {
          setProduct(found);
          const firstImg = found.images?.[0] || found.imageUrl || '';
          setSelectedImage(firstImg);

          const price = Number(found.discountPrice) > 0 && Number(found.discountPrice) < Number(found.price)
            ? Number(found.discountPrice)
            : Number(found.price) || 0;

          applySeoMeta({
            title: found.seoTitle || `${found.name} | ${shopConfig?.shopName || 'Mahin Store'}`,
            description: found.seoDescription || (found.description || '').slice(0, 155),
            keywords: found.seoKeywords || `${found.name}, ${found.category || ''}`,
            image: firstImg,
            url: window.location.href,
            type: 'product',
            productSchema: {
              '@context': 'https://schema.org/',
              '@type': 'Product',
              name: found.name,
              image: found.images?.length ? found.images : [firstImg],
              description: found.seoDescription || found.description || '',
              offers: {
                '@type': 'Offer',
                priceCurrency: 'BDT',
                price,
                availability: (Number(found.stock) || 0) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock'
              }
            }
          });
        }
      } catch (err) {
        console.error('Product load error:', err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [slug, shopId, shopConfig]);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
        <StoreHeader shopConfig={shopConfig} basePath={basePath} />
        <div className="container" style={{ padding: '60px 16px', textAlign: 'center', color: '#64748b' }}>পণ্য লোড হচ্ছে...</div>
      </div>
    );
  }

  if (!product) {
    return (
      <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
        <StoreHeader shopConfig={shopConfig} basePath={basePath} />
        <div className="container" style={{ padding: '60px 16px', textAlign: 'center' }}>
          <h2>পণ্যটি পাওয়া যায়নি</h2>
          <Link to="/" style={{ color: '#2563eb', fontWeight: '700' }}>← স্টোরে ফিরে যান</Link>
        </div>
      </div>
    );
  }

  const hasDiscount = Number(product.discountPrice) > 0 && Number(product.discountPrice) < Number(product.price);
  const activePrice = hasDiscount ? product.discountPrice : product.price;
  const images = product.images?.length ? product.images : (product.imageUrl ? [product.imageUrl] : []);

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <StoreHeader shopConfig={shopConfig} basePath={basePath} />
      <div className="container" style={{ paddingTop: '20px', paddingBottom: '48px' }}>
        <Link to={basePath || '/'} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#475569', fontWeight: '700', fontSize: '13px', marginBottom: '16px' }}>
          <MdArrowBack /> সব পণ্য দেখুন
        </Link>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '28px', background: '#ffffff', padding: '24px', borderRadius: '18px', border: '1px solid #e2e8f0' }}>
          <div>
            <div style={{ borderRadius: '14px', overflow: 'hidden', background: '#f1f5f9', height: '360px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <img src={selectedImage || 'https://via.placeholder.com/400?text=No+Image'} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
            {images.length > 1 && (
              <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
                {images.map((img, i) => (
                  <img
                    key={i}
                    src={img}
                    alt=""
                    onClick={() => setSelectedImage(img)}
                    style={{ width: '64px', height: '64px', objectFit: 'cover', borderRadius: '8px', cursor: 'pointer', border: selectedImage === img ? '2px solid #2563eb' : '1px solid #cbd5e1' }}
                  />
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '12px', color: '#2563eb', fontWeight: '700' }}>
              {product.category}{product.subcategory ? ` › ${product.subcategory}` : ''}
            </div>
            <h1 style={{ margin: 0, fontSize: '26px', fontWeight: '900', color: '#0f172a' }}>{product.name}</h1>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
              <span style={{ fontSize: '28px', fontWeight: '900', color: '#059669' }}>{formatCurrency(activePrice)}</span>
              {hasDiscount && (
                <span style={{ fontSize: '16px', color: '#94a3b8', textDecoration: 'line-through' }}>{formatCurrency(product.price)}</span>
              )}
            </div>

            <div style={{ fontSize: '13px', fontWeight: '700', color: (Number(product.stock) || 0) > 0 ? '#059669' : '#dc2626' }}>
              {(Number(product.stock) || 0) > 0 ? `✓ স্টকে আছে (${product.stock})` : '✗ স্টক শেষ'}
            </div>

            <p style={{ fontSize: '14px', color: '#334155', lineHeight: 1.7, whiteSpace: 'pre-line', margin: '6px 0' }}>
              {product.description || 'কোনো বিবরণ যুক্ত করা হয়নি।'}
            </p>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '8px' }}>
              <span style={{ fontSize: '13px', fontWeight: '700' }}>পরিমাণ:</span>
              <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '8px' }}>
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} style={{ padding: '6px 12px', background: 'none', border: 'none', fontWeight: '800', cursor: 'pointer' }}>-</button>
                <span style={{ padding: '0 12px', fontWeight: '800' }}>{qty}</span>
                <button onClick={() => setQty((q) => q + 1)} style={{ padding: '6px 12px', background: 'none', border: 'none', fontWeight: '800', cursor: 'pointer' }}>+</button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '12px' }}>
              <button
                onClick={() => addToCart(product, qty)}
                style={{ padding: '13px', borderRadius: '12px', border: '2px solid #2563eb', background: '#eff6ff', color: '#2563eb', fontWeight: '800', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
              >
                <MdShoppingCart size={18} /> কার্টে যোগ করুন
              </button>
              <button
                onClick={() => { addToCart(product, qty); navigate(`${basePath}/checkout`); }}
                style={{ padding: '13px', borderRadius: '12px', border: 'none', background: '#059669', color: '#ffffff', fontWeight: '800', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
              >
                <MdFlashOn size={18} /> এখনই অর্ডার করুন
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;
