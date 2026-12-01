import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { collection, doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useCart } from '../../context/CartContext';
import { BANGLADESH_DISTRICTS } from '../../data/bangladeshDistricts';
import { formatCurrency } from '../../utils/formatters';
import { sendStoreSMS } from '../../utils/smsHelper';
import StoreHeader from '../../components/store/StoreHeader';
import { toast } from 'react-hot-toast';
import { MdCheckCircle, MdLocalShipping, MdPayment, MdQrCode2 } from 'react-icons/md';

const CheckoutPage = ({ shopConfig, basePath = '' }) => {
  const shopId = shopConfig?.shopId || 'main-shop';
  const { cart, cartSubtotal, clearCart } = useCart();
  const navigate = useNavigate();

  const [shippingConfig, setShippingConfig] = useState({
    defaultCharge: 120,
    districtCharges: {},
    freeShippingAbove: 0
  });
  const [paymentConfig, setPaymentConfig] = useState({
    cod: { enabled: true },
    bkash: { enabled: true, number: '' },
    shurjopay: { enabled: false },
    sslcommerz: { enabled: false },
    banglaqr: { enabled: false, qrUrl: '', merchantInfo: '' }
  });

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [district, setDistrict] = useState('Dhaka');
  const [address, setAddress] = useState('');
  const [orderNote, setOrderNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [trxId, setTrxId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!shopId) return;
    getDoc(doc(db, 'shops', shopId, 'settings', 'shipping')).then((snap) => {
      if (snap.exists()) setShippingConfig((prev) => ({ ...prev, ...snap.data() }));
    }).catch(() => {});

    getDoc(doc(db, 'shops', shopId, 'settings', 'payments')).then((snap) => {
      if (snap.exists()) setPaymentConfig((prev) => ({ ...prev, ...snap.data() }));
    }).catch(() => {});
  }, [shopId]);

  const rawDistrictCharge = shippingConfig.districtCharges?.[district];
  let shippingCharge = rawDistrictCharge !== undefined && rawDistrictCharge !== ''
    ? Number(rawDistrictCharge)
    : Number(shippingConfig.defaultCharge ?? 120);

  if (Number(shippingConfig.freeShippingAbove) > 0 && cartSubtotal >= Number(shippingConfig.freeShippingAbove)) {
    shippingCharge = 0;
  }

  const grandTotal = cartSubtotal + shippingCharge;

  const availablePayments = [
    paymentConfig.cod?.enabled !== false && { id: 'COD', label: 'ক্যাশ অন ডেলিভারি (COD)', desc: 'পণ্য হাতে পেয়ে টাকা পরিশোধ করুন' },
    paymentConfig.bkash?.enabled && { id: 'bKash', label: 'বিকাশ (bKash)', desc: paymentConfig.bkash.number ? `নম্বর: ${paymentConfig.bkash.number}` : 'অনলাইন / মার্চেন্ট পেমেন্ট' },
    paymentConfig.shurjopay?.enabled && { id: 'ShurjoPay', label: 'সূর্যপে (ShurjoPay)', desc: 'কার্ড / মোবাইল ব্যাংকিং' },
    paymentConfig.sslcommerz?.enabled && { id: 'SSLCommerz', label: 'SSLCommerz', desc: 'ভিসা / মাস্টারকার্ড / এমএফএস' },
    paymentConfig.banglaqr?.enabled && { id: 'BanglaQR', label: 'BanglaQR', desc: 'যেকোনো ব্যাংক বা MFS অ্যাপ দিয়ে স্ক্যান করুন' }
  ].filter(Boolean);

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error('আপনার কার্ট খালি!');
      return;
    }
    if (!customerName.trim() || !customerPhone.trim() || !address.trim()) {
      toast.error('নাম, মোবাইল নম্বর ও ডেলিভারি ঠিকানা দিন');
      return;
    }

    setSubmitting(true);
    try {
      const now = new Date();
      const orderNo = `ORD-${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;
      const orderRef = doc(collection(db, 'shops', shopId, 'orders'));

      const orderPayload = {
        orderNo,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        district,
        address: address.trim(),
        note: orderNote.trim(),
        items: cart,
        subtotal: cartSubtotal,
        shippingCharge,
        discount: 0,
        grandTotal,
        paymentMethod,
        paymentTrxId: trxId.trim(),
        paymentStatus: paymentMethod === 'COD' ? 'Unpaid' : 'Pending Verification',
        status: 'Pending',
        createdAt: serverTimestamp()
      };

      await setDoc(orderRef, orderPayload);

      // Auto Order SMS if enabled
      if (shopConfig?.smsSettings?.orderSmsEnabled) {
        const tmpl = shopConfig.smsSettings.orderSmsTemplate || 'ধন্যবাদ {customerName}! আপনার অর্ডার #{orderNo} (মোট {grandTotal}৳) গ্রহণ করা হয়েছে।';
        const msg = tmpl
          .replace('{customerName}', customerName.trim())
          .replace('{orderNo}', orderNo)
          .replace('{grandTotal}', String(grandTotal))
          .replace('{shopName}', shopConfig?.shopName || 'Mahin Store');
        sendStoreSMS(shopId, customerPhone.trim(), msg, `Order ${orderNo}`).catch(() => {});
      }

      clearCart();
      toast.success(`অর্ডার #${orderNo} সফলভাবে সম্পন্ন হয়েছে!`);
      navigate(`${basePath}/track-order?order=${encodeURIComponent(orderNo)}`);
    } catch (err) {
      console.error('Order submit error:', err);
      toast.error('অর্ডার সম্পন্ন করতে সমস্যা হয়েছে');
    } finally {
      setSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
        <StoreHeader shopConfig={shopConfig} />
        <div className="container" style={{ padding: '60px 16px', textAlign: 'center' }}>
          <h2>আপনার কার্টে কোনো পণ্য নেই</h2>
          <Link to="/" style={{ display: 'inline-block', marginTop: '10px', padding: '10px 20px', borderRadius: '10px', background: '#2563eb', color: '#fff', fontWeight: '700' }}>
            শপিং করুন
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <StoreHeader shopConfig={shopConfig} basePath={basePath} />
      <div className="container" style={{ paddingTop: '24px', paddingBottom: '48px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: '900', margin: '0 0 18px', color: '#0f172a' }}>চেকআউট ও ডেলিভারি তথ্য</h1>

        <form onSubmit={handlePlaceOrder} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', alignItems: 'start' }}>
          {/* Left: Delivery Address + Payment */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ background: '#ffffff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
              <h3 style={{ margin: '0 0 14px', fontSize: '16px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <MdLocalShipping color="#2563eb" /> ১. ডেলিভারি ঠিকানা (৬৪ জেলা)
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>আপনার নাম *</label>
                  <input type="text" required value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="পূর্ণ নাম লিখুন" style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>মোবাইল নম্বর *</label>
                  <input type="tel" required value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="01XXXXXXXXX" style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>জেলা নির্বাচন করুন (শিপিং চার্জ অনুযায়ী) *</label>
                  <select value={district} onChange={(e) => setDistrict(e.target.value)} style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1.5px solid #2563eb', fontSize: '14px', fontWeight: '700', background: '#fff' }}>
                    {BANGLADESH_DISTRICTS.map((d) => {
                      const customChg = shippingConfig.districtCharges?.[d.nameEn];
                      const chg = customChg !== undefined && customChg !== '' ? Number(customChg) : Number(shippingConfig.defaultCharge ?? 120);
                      return (
                        <option key={d.nameEn} value={d.nameEn}>
                          {d.nameBn} ({d.nameEn}) — ডেলিভারি চার্জ {formatCurrency(chg)}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>বিস্তারিত ঠিকানা *</label>
                  <textarea rows={2} required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="বাড়ি/রোড নং, এলাকা, থানা..." style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>অর্ডার নোট (ঐচ্ছিক)</label>
                  <input type="text" value={orderNote} onChange={(e) => setOrderNote(e.target.value)} placeholder="কোনো বিশেষ নির্দেশনা থাকলে..." style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }} />
                </div>
              </div>
            </div>

            {/* Payment Method */}
            <div style={{ background: '#ffffff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
              <h3 style={{ margin: '0 0 14px', fontSize: '16px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <MdPayment color="#059669" /> ২. পেমেন্ট মেথড নির্বাচন করুন
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {availablePayments.map((pm) => (
                  <label
                    key={pm.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '12px',
                      borderRadius: '10px',
                      border: paymentMethod === pm.id ? '2px solid #2563eb' : '1px solid #cbd5e1',
                      background: paymentMethod === pm.id ? '#eff6ff' : '#ffffff',
                      cursor: 'pointer'
                    }}
                  >
                    <input type="radio" name="pm" checked={paymentMethod === pm.id} onChange={() => setPaymentMethod(pm.id)} />
                    <div>
                      <div style={{ fontWeight: '800', fontSize: '14px', color: '#0f172a' }}>{pm.label}</div>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>{pm.desc}</div>
                    </div>
                  </label>
                ))}
              </div>

              {paymentMethod === 'BanglaQR' && paymentConfig.banglaqr?.qrUrl && (
                <div style={{ marginTop: '12px', padding: '14px', background: '#f8fafc', borderRadius: '10px', textAlign: 'center', border: '1px dashed #94a3b8' }}>
                  <div style={{ fontSize: '12px', fontWeight: '700', marginBottom: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                    <MdQrCode2 size={18} /> নিচের BanglaQR স্ক্যান করে {formatCurrency(grandTotal)} পেমেন্ট করুন
                  </div>
                  <img src={paymentConfig.banglaqr.qrUrl} alt="BanglaQR" style={{ maxWidth: '180px', borderRadius: '8px' }} />
                  {paymentConfig.banglaqr.merchantInfo && <div style={{ fontSize: '12px', marginTop: '6px', color: '#334155' }}>{paymentConfig.banglaqr.merchantInfo}</div>}
                </div>
              )}

              {paymentMethod !== 'COD' && (
                <div style={{ marginTop: '12px' }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: '700', marginBottom: '4px' }}>ট্রানজ্যাকশন আইডি (TrxID) — পেমেন্ট করে থাকলে</label>
                  <input type="text" value={trxId} onChange={(e) => setTrxId(e.target.value)} placeholder="যেমন: BKA9834XYZ" style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }} />
                </div>
              )}
            </div>
          </div>

          {/* Right: Order Summary */}
          <div style={{ background: '#ffffff', padding: '20px', borderRadius: '16px', border: '1px solid #e2e8f0', position: 'sticky', top: '84px' }}>
            <h3 style={{ margin: '0 0 14px', fontSize: '16px', fontWeight: '800' }}>অর্ডার সামারি ({cart.length} আইটেম)</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px', maxHeight: '280px', overflowY: 'auto' }}>
              {cart.map((i) => (
                <div key={i.productId} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}>
                  <span>{i.name} × <b>{i.quantity}</b></span>
                  <b>{formatCurrency(i.price * i.quantity)}</b>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', borderTop: '1px solid #e2e8f0', paddingTop: '12px', fontSize: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>সাব-টোটাল</span>
                <b>{formatCurrency(cartSubtotal)}</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>ডেলিভারি চার্জ ({district})</span>
                <b>{shippingCharge === 0 ? 'ফ্রি' : formatCurrency(shippingCharge)}</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '18px', fontWeight: '900', color: '#059669', borderTop: '2px solid #e2e8f0', paddingTop: '10px', marginTop: '4px' }}>
                <span>সর্বমোট বিল</span>
                <span>{formatCurrency(grandTotal)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{ width: '100%', marginTop: '16px', padding: '14px', borderRadius: '12px', border: 'none', background: '#059669', color: '#ffffff', fontWeight: '800', fontSize: '15px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
            >
              <MdCheckCircle size={19} /> {submitting ? 'অর্ডার প্রসেস হচ্ছে...' : `অর্ডার কনফার্ম করুন (${formatCurrency(grandTotal)})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CheckoutPage;
