import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { formatCurrency } from '../../utils/formatters';
import {
  MdShoppingCart,
  MdSearch,
  MdClose,
  MdAdd,
  MdRemove,
  MdDelete,
  MdLocalShipping,
  MdHome,
  MdPhone,
  MdGridView
} from 'react-icons/md';

const StoreHeader = ({
  shopConfig,
  basePath = '',
  searchTerm = '',
  onSearchChange = null,
  categories = [],
  selectedCategory = 'All',
  onSelectCategory = null
}) => {
  const { cart, isCartOpen, setIsCartOpen, updateQty, removeFromCart, cartCount, cartSubtotal } = useCart();
  const navigate = useNavigate();
  const shopName = shopConfig?.shopName || 'Mahin Store';
  const homeUrl = basePath || '/';

  return (
    <>
      {/* Top Announcement Bar */}
      <div style={{ background: '#0f172a', color: '#e2e8f0', fontSize: '11.5px', padding: '5px 0' }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <span>🚚 বাংলাদেশের ৬৪ জেলায় দ্রুত হোম ডেলিভারি & ক্যাশ অন ডেলিভারি</span>
          {shopConfig?.phone && (
            <a href={`tel:${shopConfig.phone}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#38bdf8', fontWeight: '700' }}>
              <MdPhone size={13} /> হটলাইন: {shopConfig.phone}
            </a>
          )}
        </div>
      </div>

      {/* Cartup-Style Main White Sticky Header */}
      <header style={{ position: 'sticky', top: 0, zIndex: 50, background: '#ffffff', borderBottom: '1px solid #e2e8f0', boxShadow: '0 2px 10px rgba(15,23,42,0.04)' }}>
        <div className="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', paddingTop: '12px', paddingBottom: '12px', flexWrap: 'wrap' }}>
          <Link to={homeUrl} style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
            {shopConfig?.logoUrl ? (
              <img src={shopConfig.logoUrl} alt={shopName} style={{ height: '38px', width: '38px', objectFit: 'contain', borderRadius: '8px' }} />
            ) : (
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'linear-gradient(135deg, #ec4899, #06b6d4)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '900', fontSize: '18px' }}>
                {shopName.charAt(0)}
              </div>
            )}
            <div>
              <div style={{ fontWeight: '900', fontSize: '18px', color: '#0f172a', lineHeight: 1.1 }}>{shopName}</div>
              <div style={{ fontSize: '11px', color: '#64748b' }}>{shopConfig?.tagline || 'বিশ্বস্ত অনলাইন শপ'}</div>
            </div>
          </Link>

          {onSearchChange && (
            <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '540px', display: 'flex', alignItems: 'center' }}>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="পণ্য খুঁজুন (যেমন: Soap, Rice, Fashion)..."
                style={{ width: '100%', padding: '10px 48px 10px 16px', borderRadius: '10px', border: '1.5px solid #e2e8f0', background: '#f8fafc', fontSize: '13.5px', outline: 'none' }}
              />
              <button
                type="button"
                aria-label="Search"
                style={{ position: 'absolute', right: '4px', top: '4px', bottom: '4px', width: '38px', borderRadius: '8px', border: 'none', background: '#db2777', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
              >
                <MdSearch size={19} />
              </button>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
            <Link
              to={`${basePath}/track-order`}
              style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '8px 12px', borderRadius: '10px', border: '1px solid #e2e8f0', fontSize: '12.5px', fontWeight: '700', color: '#334155', background: '#ffffff' }}
            >
              <MdLocalShipping size={16} color="#db2777" /> অর্ডার ট্র্যাক
            </Link>

            <button
              onClick={() => setIsCartOpen(true)}
              style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: 'none', background: '#0f172a', color: '#ffffff', fontWeight: '700', fontSize: '13px', cursor: 'pointer' }}
            >
              <MdShoppingCart size={18} />
              <span>কার্ট</span>
              {cartCount > 0 && (
                <span style={{ background: '#db2777', color: '#fff', borderRadius: '999px', padding: '1px 7px', fontSize: '11px', fontWeight: '800' }}>
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Cartup-Style Horizontal Category Strip */}
        {onSelectCategory && (
          <div style={{ borderTop: '1px solid #f1f5f9', background: '#ffffff' }}>
            <div className="container" style={{ display: 'flex', alignItems: 'center', gap: '18px', overflowX: 'auto', paddingTop: '8px', paddingBottom: '8px', scrollbarWidth: 'none' }}>
              <button
                onClick={() => onSelectCategory('All')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  background: 'none',
                  border: 'none',
                  fontSize: '13px',
                  fontWeight: selectedCategory === 'All' ? '800' : '600',
                  color: selectedCategory === 'All' ? '#db2777' : '#334155',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  padding: '2px 0'
                }}
              >
                <MdGridView size={16} /> সকল ক্যাটাগরি
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => onSelectCategory(cat.name)}
                  style={{
                    background: 'none',
                    border: 'none',
                    fontSize: '13px',
                    fontWeight: selectedCategory === cat.name ? '800' : '600',
                    color: selectedCategory === cat.name ? '#db2777' : '#475569',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    padding: '2px 0'
                  }}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Slide-over Cart Drawer */}
      {isCartOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(15,23,42,0.55)', display: 'flex', justifyContent: 'flex-end' }}>
          <div style={{ width: '100%', maxWidth: '400px', background: '#ffffff', height: '100%', display: 'flex', flexDirection: 'column', boxShadow: '-8px 0 25px rgba(0,0,0,0.15)' }}>
            <div style={{ padding: '16px 18px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: '800' }}>আপনার শপিং কার্ট ({cartCount})</h3>
              <button onClick={() => setIsCartOpen(false)} style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: '32px', height: '32px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <MdClose size={18} />
              </button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '14px 18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {cart.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '50px 20px', color: '#94a3b8' }}>আপনার কার্ট খালি!</div>
              ) : (
                cart.map((item) => (
                  <div key={item.productId} style={{ display: 'flex', gap: '10px', alignItems: 'center', padding: '10px', borderRadius: '12px', border: '1px solid #e2e8f0', background: '#f8fafc' }}>
                    <img
                      src={item.image || 'https://via.placeholder.com/60?text=Item'}
                      alt={item.name}
                      style={{ width: '56px', height: '56px', objectFit: 'cover', borderRadius: '8px', background: '#fff' }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: '700', fontSize: '13px', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.name}</div>
                      <div style={{ fontSize: '12px', color: '#db2777', fontWeight: '800' }}>{formatCurrency(item.price)}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
                        <button onClick={() => updateQty(item.productId, -1)} style={{ width: '24px', height: '24px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}><MdRemove size={14} /></button>
                        <span style={{ fontWeight: '800', fontSize: '13px' }}>{item.quantity}</span>
                        <button onClick={() => updateQty(item.productId, 1)} style={{ width: '24px', height: '24px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}><MdAdd size={14} /></button>
                      </div>
                    </div>
                    <button onClick={() => removeFromCart(item.productId)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}>
                      <MdDelete size={18} />
                    </button>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div style={{ padding: '16px 18px', borderTop: '1px solid #e2e8f0', background: '#ffffff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '15px', fontWeight: '800' }}>
                  <span>সাব-টোটাল:</span>
                  <span style={{ color: '#db2777' }}>{formatCurrency(cartSubtotal)}</span>
                </div>
                <button
                  onClick={() => { setIsCartOpen(false); navigate(`${basePath}/checkout`); }}
                  style={{ width: '100%', padding: '13px', borderRadius: '12px', border: 'none', background: '#059669', color: '#ffffff', fontWeight: '800', fontSize: '15px', cursor: 'pointer' }}
                >
                  অর্ডার কনফার্ম (Checkout) →
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile App-like Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav">
        <Link to={homeUrl} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', fontSize: '11px', fontWeight: '700', color: '#334155' }}>
          <MdHome size={22} color="#db2777" />
          <span>হোম</span>
        </Link>
        <Link to={`${basePath}/track-order`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', fontSize: '11px', fontWeight: '700', color: '#334155' }}>
          <MdLocalShipping size={22} color="#059669" />
          <span>অর্ডার ট্র্যাক</span>
        </Link>
        <button
          onClick={() => setIsCartOpen(true)}
          style={{ background: 'none', border: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', fontSize: '11px', fontWeight: '700', color: '#334155', cursor: 'pointer', position: 'relative' }}
        >
          <MdShoppingCart size={22} color="#0f172a" />
          <span>কার্ট {cartCount > 0 ? `(${cartCount})` : ''}</span>
        </button>
      </nav>
    </>
  );
};

export default StoreHeader;
