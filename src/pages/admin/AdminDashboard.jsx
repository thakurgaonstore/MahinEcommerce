import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, orderBy, limit } from 'firebase/firestore';
import { Link } from 'react-router-dom';
import { db } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDateTime } from '../../utils/formatters';
import { MdShoppingBag, MdPendingActions, MdInventory, MdAttachMoney } from 'react-icons/md';

const AdminDashboard = () => {
  const { userProfile } = useAuth();
  const shopId = userProfile?.shopId || 'main-shop';

  const [orders, setOrders] = useState([]);
  const [productsCount, setProductsCount] = useState(0);

  useEffect(() => {
    if (!shopId) return;
    const unsubOrders = onSnapshot(
      query(collection(db, 'shops', shopId, 'orders'), orderBy('createdAt', 'desc'), limit(100)),
      (snap) => {
        setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      () => {}
    );
    const unsubProd = onSnapshot(collection(db, 'shops', shopId, 'products'), (snap) => {
      setProductsCount(snap.size);
    }, () => {});
    return () => { unsubOrders(); unsubProd(); };
  }, [shopId]);

  const pendingOrders = orders.filter((o) => o.status === 'Pending').length;
  const totalRevenue = orders
    .filter((o) => o.status !== 'Cancelled' && o.status !== 'Returned')
    .reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);

  return (
    <div>
      <h1 style={{ fontSize: '24px', fontWeight: '900', margin: '0 0 18px', color: '#0f172a' }}>ই-কমার্স ড্যাশবোর্ড</h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px', marginBottom: '24px' }}>
        <div style={{ background: '#ffffff', padding: '18px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '12px', fontWeight: '700' }}>
            <span>মোট অর্ডার</span> <MdShoppingBag size={20} color="#2563eb" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: '900', marginTop: '6px', color: '#0f172a' }}>{orders.length}</div>
        </div>
        <div style={{ background: '#fffbeb', padding: '18px', borderRadius: '14px', border: '1px solid #fde68a' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#b45309', fontSize: '12px', fontWeight: '700' }}>
            <span>পেন্ডিং অর্ডার</span> <MdPendingActions size={20} color="#d97706" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: '900', marginTop: '6px', color: '#b45309' }}>{pendingOrders}</div>
        </div>
        <div style={{ background: '#ecfdf5', padding: '18px', borderRadius: '14px', border: '1px solid #a7f3d0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#047857', fontSize: '12px', fontWeight: '700' }}>
            <span>মোট বিক্রয়</span> <MdAttachMoney size={20} color="#059669" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: '900', marginTop: '6px', color: '#047857' }}>{formatCurrency(totalRevenue)}</div>
        </div>
        <div style={{ background: '#ffffff', padding: '18px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '12px', fontWeight: '700' }}>
            <span>মোট পণ্য</span> <MdInventory size={20} color="#7c3aed" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: '900', marginTop: '6px', color: '#0f172a' }}>{productsCount}</div>
        </div>
      </div>

      <div style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '18px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800' }}>সাম্প্রতিক অর্ডারসমূহ</h3>
          <Link to="/admin/orders" style={{ color: '#2563eb', fontWeight: '700', fontSize: '13px' }}>সব দেখুন →</Link>
        </div>
        <div className="table-responsive">
          <table className="ecom-table" style={{ fontSize: '13px' }}>
            <thead>
              <tr>
                <th>অর্ডার নং</th>
                <th>ক্রেতা</th>
                <th>জেলা</th>
                <th>মোট বিল</th>
                <th>স্ট্যাটাস</th>
                <th>সময়</th>
              </tr>
            </thead>
            <tbody>
              {orders.slice(0, 10).map((o) => (
                <tr key={o.id}>
                  <td><b>#{o.orderNo}</b></td>
                  <td>{o.customerName} ({o.customerPhone})</td>
                  <td>{o.district}</td>
                  <td style={{ fontWeight: '800', color: '#059669' }}>{formatCurrency(o.grandTotal)}</td>
                  <td><span style={{ padding: '2px 8px', borderRadius: '6px', background: '#eff6ff', color: '#2563eb', fontSize: '11px', fontWeight: '700' }}>{o.status}</span></td>
                  <td style={{ fontSize: '12px', color: '#64748b' }}>{formatDateTime(o.createdAt)}</td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr><td colSpan="6" style={{ textAlign: 'center', padding: '24px', color: '#94a3b8' }}>এখনো কোনো অর্ডার আসেনি</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
