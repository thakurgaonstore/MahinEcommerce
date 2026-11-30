import { collection, addDoc, doc, getDoc, serverTimestamp } from 'firebase/firestore';
import { db, defaultDb } from '../firebase/config';

/**
 * Sends SMS via configured gateway (shop-level or platform-level) and logs it to sms_logs.
 */
export async function sendStoreSMS(shopId, phone, message, context = 'Order SMS') {
  const cleanPhone = String(phone || '').replace(/\s+/g, '').trim();
  if (!cleanPhone || cleanPhone.length < 10 || !message) return { ok: false, reason: 'Invalid phone or message' };

  let gateway = null;
  try {
    const shopSnap = await getDoc(doc(db, 'shops', shopId));
    if (shopSnap.exists() && shopSnap.data()?.smsGateway?.apiKey) {
      gateway = shopSnap.data().smsGateway;
    } else {
      const platSnap = await getDoc(doc(defaultDb, 'platform', 'sms_gateway'));
      if (platSnap.exists()) gateway = platSnap.data();
    }
  } catch (e) {
    console.warn('SMS gateway lookup error:', e);
  }

  let status = 'queued';
  try {
    if (gateway?.apiUrl && gateway?.apiKey) {
      const url = gateway.apiUrl
        .replace('{apiKey}', encodeURIComponent(gateway.apiKey))
        .replace('{senderId}', encodeURIComponent(gateway.senderId || ''))
        .replace('{phone}', encodeURIComponent(cleanPhone))
        .replace('{message}', encodeURIComponent(message));
      await fetch(url, { mode: 'no-cors' });
      status = 'sent';
    }
  } catch (err) {
    console.warn('SMS HTTP send warning:', err);
    status = 'failed';
  }

  try {
    await addDoc(collection(db, 'shops', shopId, 'sms_logs'), {
      phone: cleanPhone,
      message,
      context,
      status,
      createdAt: serverTimestamp()
    });
  } catch (e) {
    console.warn('SMS log write skipped:', e);
  }

  return { ok: true, status };
}
