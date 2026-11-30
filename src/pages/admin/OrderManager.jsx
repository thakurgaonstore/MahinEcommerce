import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, orderBy, limit, doc, updateDoc, getDoc, writeBatch, increment } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency, formatDateTime } from '../../utils/formatters';
import { toast } from 'react-hot-toast';
import { MdPrint, MdLocalShipping, MdSearch, MdDescription } from 'react-icons/md';

const ORDER_STATUSES = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Returned'];

const OrderManager = () => {
  const { userProfile } = useAuth();
  const shopId = userProfile?.shopId || 'main-shop';

  const [orders, setOrders] = useState([]);
  const [shopInfo, setShopInfo] = useState({});
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!shopId) return;
    getDoc(doc(db, 'shops', shopId)).then((s) => {
      if (s.exists()) setShopInfo(s.data());
    }).catch(() => {});

    const q = query(collection(db, 'shops', shopId, 'orders'), orderBy('createdAt', 'desc'), limit(120));
    const unsub = onSnapshot(q, (snap) => {
      setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, [shopId]);

  const handleStatusChange = async (order, newStatus) => {
    try {
      const batch = writeBatch(db);
      const orderRef = doc(db, 'shops', shopId, 'orders', order.id);
      const updates = { status: newStatus };

      const deductStatuses = ['Confirmed', 'Processing', 'Shipped', 'Delivered'];
      const restoreStatuses = ['Cancelled', 'Returned'];

      if (deductStatuses.includes(newStatus) && !order.stockDeducted && Array.isArray(order.items)) {
        order.items.forEach((item) => {
          if (item.productId) {
            batch.update(doc(db, 'shops', shopId, 'products', item.productId), {
              stock: increment(-(Number(item.quantity) || 1))
            });
          }
        });
        updates.stockDeducted = true;
      } else if (restoreStatuses.includes(newStatus) && order.stockDeducted && Array.isArray(order.items)) {
        order.items.forEach((item) => {
          if (item.productId) {
            batch.update(doc(db, 'shops', shopId, 'products', item.productId), {
              stock: increment(Number(item.quantity) || 1)
            });
          }
        });
        updates.stockDeducted = false;
      }

      batch.update(orderRef, updates);
      await batch.commit();
      toast.success(`অর্ডার স্ট্যাটাস "${newStatus}" করা হয়েছে`);
    } catch {
      toast.error('স্ট্যাটাস আপডেট করতে সমস্যা হয়েছে');
    }
  };

  const handleAssignCourier = async (order) => {
    const courierName = window.prompt('কুরিয়ার নাম লিখুন (যেমন: Steadfast / Pathao / RedX):', order.courierName || 'Steadfast');
    if (courierName === null) return;
    const trackingId = window.prompt('কুরিয়ার ট্র্যাকিং কোড লিখুন:', order.courierTrackingId || '');
    if (trackingId === null) return;
    try {
      await updateDoc(doc(db, 'shops', shopId, 'orders', order.id), {
        courierName: courierName.trim(),
        courierTrackingId: trackingId.trim(),
        status: 'Shipped'
      });
      toast.success('কুরিয়ার তথ্য যুক্ত ও স্ট্যাটাস Shipped করা হয়েছে');
    } catch {
      toast.error('সেভ করতে সমস্যা হয়েছে');
    }
  };

  // Print A4 Invoice
  const handlePrintA4Invoice = (o) => {
    const win = window.open('', '_blank', 'width=880,height=960');
    if (!win) return toast.error('পপআপ Allow করুন');
    const shopName = shopInfo.shopName || userProfile?.shopName || 'Mahin Ecommerce';
    const itemsHtml = (o.items || []).map((i, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${i.name}</td>
        <td style="text-align:center;">${i.quantity}</td>
        <td style="text-align:right;">${formatCurrency(i.price)}</td>
        <td style="text-align:right;"><b>${formatCurrency(i.price * i.quantity)}</b></td>
      </tr>
    `).join('');

    win.document.write(`
      <!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"/><title>Invoice #${o.orderNo}</title>
      <style>
        @page { size: A4; margin: 16mm; }
        body { font-family: 'Segoe UI', Tahoma, sans-serif; color: #0f172a; margin: 0; }
        .top { display: flex; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 14px; margin-bottom: 18px; }
        .box { display: flex; justify-content: space-between; gap: 20px; background: #f8fafc; padding: 14px; border-radius: 8px; margin-bottom: 18px; font-size: 13px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 13px; }
        th, td { padding: 9px 10px; border: 1px solid #cbd5e1; }
        th { background: #f1f5f9; text-align: left; }
        .totals { width: 280px; margin-left: auto; font-size: 14px; }
        .totals div { display: flex; justify-content: space-between; padding: 5px 0; }
        .grand { border-top: 2px solid #0f172a; font-size: 17px; font-weight: 900; padding-top: 8px; margin-top: 6px; }
      </style></head><body>
      <div class="top">
        <div>
          ${shopInfo.logoUrl ? `<img src="${shopInfo.logoUrl}" style="height:48px;margin-bottom:6px;"/><br/>` : ''}
          <h2 style="margin:0;">${shopName}</h2>
          <div style="font-size:12px;color:#475569;">${shopInfo.address || ''} ${shopInfo.phone ? `• ${shopInfo.phone}` : ''}</div>
        </div>
        <div style="text-align:right;">
          <h1 style="margin:0;color:#2563eb;">INVOICE (A4)</h1>
          <div><b>Order #:</b> ${o.orderNo}</div>
          <div style="font-size:12px;color:#64748b;">${formatDateTime(o.createdAt)}</div>
        </div>
      </div>
      <div class="box">
        <div>
          <b>Bill & Ship To:</b><br/>
          ${o.customerName}<br/>
          মোবাইল: ${o.customerPhone}<br/>
          জেলা: <b>${o.district}</b><br/>
          ঠিকানা: ${o.address}
        </div>
        <div style="text-align:right;">
          <b>পেমেন্ট:</b> ${o.paymentMethod} (${o.paymentStatus || 'Unpaid'})<br/>
          ${o.paymentTrxId ? `<b>TrxID:</b> ${o.paymentTrxId}<br/>` : ''}
          <b>স্ট্যাটাস:</b> ${o.status}<br/>
          ${o.courierTrackingId ? `<b>কুরিয়ার:</b> ${o.courierName} (${o.courierTrackingId})` : ''}
        </div>
      </div>
      <table>
        <thead><tr><th>#</th><th>পণ্যের বিবরণ</th><th style="text-align:center;">পরিমাণ</th><th style="text-align:right;">দর</th><th style="text-align:right;">মোট</th></tr></thead>
        <tbody>${itemsHtml}</tbody>
      </table>
      <div class="totals">
        <div><span>সাব-টোটাল:</span><b>${formatCurrency(o.subtotal)}</b></div>
        <div><span>ডেলিভারি চার্জ (${o.district}):</span><b>${formatCurrency(o.shippingCharge)}</b></div>
        <div class="grand"><span>সর্বমোট:</span><span>${formatCurrency(o.grandTotal)}</span></div>
      </div>
      <div style="margin-top:60px;display:flex;justify-content:space-between;font-size:12px;">
        <div style="border-top:1px solid #475569;width:180px;text-align:center;padding-top:5px;">ক্রেতার স্বাক্ষর</div>
        <div style="border-top:1px solid #475569;width:180px;text-align:center;padding-top:5px;">কর্তৃপক্ষের স্বাক্ষর</div>
      </div>
      <script>window.onload=function(){window.print();};</script></body></html>
    `);
    win.document.close();
  };

  // Print Shipping Label (4x6 Sticker)
  const handlePrintShippingLabel = (o) => {
    const win = window.open('', '_blank', 'width=480,height=650');
    if (!win) return toast.error('পপআপ Allow করুন');
    const shopName = shopInfo.shopName || userProfile?.shopName || 'Mahin Ecommerce';
    const codDue = o.paymentMethod === 'COD' ? o.grandTotal : 0;

    win.document.write(`
      <!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"/><title>Label #${o.orderNo}</title>
      <style>
        @page { size: 4in 6in; margin: 8mm; }
        body { font-family: 'Segoe UI', sans-serif; color: #0f172a; margin: 0; }
        .card { border: 2px solid #0f172a; border-radius: 8px; padding: 14px; }
        .row { border-bottom: 1.5px dashed #94a3b8; padding: 8px 0; }
        .cod { background: #0f172a; color: #fff; padding: 10px; text-align: center; font-size: 18px; font-weight: 900; border-radius: 6px; margin-top: 10px; }
      </style></head><body>
      <div class="card">
        <div class="row" style="display:flex;justify-content:space-between;align-items:center;">
          <div><b style="font-size:16px;">${shopName}</b><br/><span style="font-size:11px;">${shopInfo.phone || ''}</span></div>
          <div style="text-align:right;font-size:12px;"><b>#${o.orderNo}</b><br/>${o.courierName || 'Courier'}</div>
        </div>
        <div class="row">
          <div style="font-size:11px;color:#64748b;font-weight:700;">প্রাপক (DELIVER TO):</div>
          <div style="font-size:17px;font-weight:900;">${o.customerName}</div>
          <div style="font-size:15px;font-weight:800;">📞 ${o.customerPhone}</div>
          <div style="font-size:13px;margin-top:4px;">জেলা: <b>${o.district}</b></div>
          <div style="font-size:13px;">${o.address}</div>
        </div>
        <div class="row" style="font-size:12px;">
          <b>আইটেম (${(o.items || []).length}):</b> ${(o.items || []).map((i) => `${i.name} (${i.quantity})`).join(', ')}
        </div>
        <div class="cod">
          ${codDue > 0 ? `COD কালেকশন: ${formatCurrency(codDue)}` : 'PAID (প্রিপেইড)'}
        </div>
      </div>
      <script>window.onload=function(){window.print();};</script></body></html>
    `);
    win.document.close();
  };

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== 'All' && o.status !== statusFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (o.orderNo || '').toLowerCase().includes(q) || (o.customerPhone || '').includes(q) || (o.customerName || '').toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div>
      <h1 style={{ fontSize: '24px', fontWeight: '900', margin: '0 0 16px' }}>অর্ডার ম্যানেজমেন্ট, A4 ইনভয়েস ও শিপিং লেবেল</h1>

      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '14px', background: '#fff', padding: '12px 16px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {['All', ...ORDER_STATUSES].map((st) => (
            <button key={st} onClick={() => setStatusFilter(st)} style={{ padding: '6px 12px', borderRadius: '8px', border: statusFilter === st ? 'none' : '1px solid #e2e8f0', background: statusFilter === st ? '#2563eb' : '#f8fafc', color: statusFilter === st ? '#fff' : '#334155', fontSize: '12px', fontWeight: '700', cursor: 'pointer' }}>
              {st}
            </button>
          ))}
        </div>
        <div style={{ position: 'relative', minWidth: '220px' }}>
          <MdSearch size={17} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="অর্ডার নং বা মোবাইল..." style={{ width: '100%', padding: '7px 10px 7px 32px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
        </div>
      </div>

      <div style={{ background: '#fff', borderRadius: '16px', border: '1px solid #e2e8f0', padding: '16px' }}>
        <div className="table-responsive">
          <table className="ecom-table" style={{ fontSize: '13px' }}>
            <thead>
              <tr>
                <th>অর্ডার ও সময়</th>
                <th>ক্রেতা ও জেলা</th>
                <th>বিল ও পেমেন্ট</th>
                <th>কুরিয়ার</th>
                <th>স্ট্যাটাস</th>
                <th>প্রিন্ট (A4 / Label)</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((o) => (
                <tr key={o.id}>
                  <td>
                    <b>#{o.orderNo}</b>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>{formatDateTime(o.createdAt)}</div>
                  </td>
                  <td>
                    <b>{o.customerName}</b> ({o.customerPhone})
                    <div style={{ fontSize: '11px', color: '#475569' }}>{o.district} • {o.address}</div>
                  </td>
                  <td>
                    <b style={{ color: '#059669' }}>{formatCurrency(o.grandTotal)}</b>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>{o.paymentMethod}{o.paymentTrxId ? ` (${o.paymentTrxId})` : ''}</div>
                  </td>
                  <td>
                    <button onClick={() => handleAssignCourier(o)} style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '11px', fontWeight: '700', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <MdLocalShipping size={14} color="#2563eb" /> {o.courierTrackingId ? `${o.courierName}: ${o.courierTrackingId}` : 'কুরিয়ার দিন'}
                    </button>
                  </td>
                  <td>
                    <select value={o.status} onChange={(e) => handleStatusChange(o, e.target.value)} style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: '700' }}>
                      {ORDER_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                    </select>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button onClick={() => handlePrintA4Invoice(o)} title="A4 ইনভয়েস প্রিন্ট" style={{ padding: '5px 9px', borderRadius: '6px', border: 'none', background: '#0f172a', color: '#fff', fontSize: '11px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <MdDescription size={14} /> A4
                      </button>
                      <button onClick={() => handlePrintShippingLabel(o)} title="শিপিং লেবেল প্রিন্ট" style={{ padding: '5px 9px', borderRadius: '6px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#2563eb', fontSize: '11px', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}>
                        <MdPrint size={14} /> Label
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredOrders.length === 0 && (
                <tr><td colSpan="6" style={{ textAlign: 'center', padding: '32px', color: '#94a3b8' }}>কোনো অর্ডার পাওয়া যায়নি</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default OrderManager;
