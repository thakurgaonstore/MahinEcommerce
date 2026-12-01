import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { formatCurrency, formatDateTime } from '../../utils/formatters';
import StoreHeader from '../../components/store/StoreHeader';
import { MdSearch, MdLocalShipping } from 'react-icons/md';

const TrackOrderPage = ({ shopConfig, basePath = '' }) => {
  const [searchParams] = useSearchParams();
  const shopId = shopConfig?.shopId || 'main-shop';
  const [searchKey, setSearchKey] = useState(searchParams.get('order') || '');
  const [orders, setOrders] = useState([]);
  const [searching, setSearching] = useState(false);

  const handleSearch = async (term = searchKey) => {
    const clean = term.trim();
    if (!clean) return;
    setSearching(true);
    try {
      const ordersRef = collection(db, 'shops', shopId, 'orders');
      const byOrderNo = await getDocs(query(ordersRef, where('orderNo', '==', clean), limit(5)));
      if (!byOrderNo.empty) {
        setOrders(byOrderNo.docs.map((d) => ({ id: d.id, ...d.data() })));
      } else {
        const byPhone = await getDocs(query(ordersRef, where('customerPhone', '==', clean), limit(5)));
        setOrders(byPhone.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
    } catch (e) {
      console.error('Track order error:', e);
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (searchParams.get('order')) {
      handleSearch(searchParams.get('order'));
    }
  }, [shopId]);

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <StoreHeader shopConfig={shopConfig} basePath={basePath} />
      <div className="container" style={{ paddingTop: '32px', paddingBottom: '48px', maxWidth: '720px' }}>
        <div style={{ background: '#ffffff', padding: '24px', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
          <h1 style={{ margin: '0 0 6px', fontSize: '22px', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <MdLocalShipping color="#2563eb" /> অর্ডার ট্র্যাকিং
          </h1>
          <p style={{ margin: '0 0 16px', fontSize: '13px', color: '#64748b' }}>
            আপনার অর্ডার নম্বর (যেমন: ORD-...) অথবা মোবাইল নম্বর দিয়ে অর্ডারের বর্তমান অবস্থা জানুন
          </p>

          <form onSubmit={(e) => { e.preventDefault(); handleSearch(); }} style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
            <input
              type="text"
              value={searchKey}
              onChange={(e) => setSearchKey(e.target.value)}
              placeholder="অর্ডার নম্বর বা মোবাইল নম্বর লিখুন..."
              style={{ flex: 1, padding: '10px 14px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '14px' }}
            />
            <button type="submit" disabled={searching} style={{ padding: '10px 18px', borderRadius: '10px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <MdSearch size={18} /> খুঁজুন
            </button>
          </form>

          {orders.map((o) => (
            <div key={o.id} style={{ padding: '16px', borderRadius: '12px', border: '1px solid #bfdbfe', background: '#eff6ff', marginBottom: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                <strong style={{ fontSize: '16px', color: '#1e3a8a' }}>#{o.orderNo}</strong>
                <span style={{ padding: '4px 10px', borderRadius: '999px', background: '#2563eb', color: '#fff', fontSize: '12px', fontWeight: '800' }}>
                  {o.status}
                </span>
              </div>
              <div style={{ fontSize: '13px', color: '#334155' }}>
                ক্রেতা: <b>{o.customerName}</b> ({o.customerPhone}) • জেলা: <b>{o.district}</b>
              </div>
              <div style={{ fontSize: '13px', color: '#334155', marginTop: '4px' }}>
                মোট বিল: <b>{formatCurrency(o.grandTotal)}</b> ({o.paymentMethod}) • সময়: {formatDateTime(o.createdAt)}
              </div>
              {o.courierTrackingId && (
                <div style={{ fontSize: '12px', color: '#047857', fontWeight: '700', marginTop: '6px' }}>
                  কুরিয়ার: {o.courierName || 'Courier'} • ট্র্যাকিং কোড: {o.courierTrackingId}
                </div>
              )}
            </div>
          ))}

          {orders.length === 0 && !searching && (
            <div style={{ textAlign: 'center', padding: '24px', color: '#94a3b8', fontSize: '13px' }}>
              অর্ডার খুঁজতে উপরে অর্ডার নম্বর বা মোবাইল নম্বর দিন। <Link to={basePath || '/'} style={{ color: '#2563eb', fontWeight: '700' }}>স্টোরে ফিরে যান</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TrackOrderPage;
