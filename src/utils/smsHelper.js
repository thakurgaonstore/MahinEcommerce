import { collection, addDoc, doc, getDoc, updateDoc, increment, serverTimestamp } from 'firebase/firestore';
import { db, defaultDb } from '../firebase/config';

export const SMS_PROVIDERS = {
  bulksmsbd: {
    id: 'bulksmsbd',
    name: 'BulkSMSBD (bulksmsbd.net)',
    urlTemplate: 'https://bulksmsbd.net/api/smsapi?api_key={apiKey}&type=text&number={phone}&senderid={senderId}&message={message}'
  },
  greenweb: {
    id: 'greenweb',
    name: 'GreenWeb SMS (bdbulksms.net)',
    urlTemplate: 'https://api.greenweb.com.bd/api.php?token={apiKey}&to={phone}&message={message}'
  },
  elitbuzz: {
    id: 'elitbuzz',
    name: 'Elitbuzz SMS (msg.elitbuzz-bd.com)',
    urlTemplate: 'https://msg.elitbuzz-bd.com/smsapi?api_key={apiKey}&type=text&contacts={phone}&senderid={senderId}&msg={message}'
  },
  custom: {
    id: 'custom',
    name: 'Custom HTTP API URL',
    urlTemplate: ''
  }
};

function buildSmsUrl(gateway, phone, message) {
  const provider = gateway?.provider || 'bulksmsbd';
  const template = (provider !== 'custom' && SMS_PROVIDERS[provider]?.urlTemplate)
    ? SMS_PROVIDERS[provider].urlTemplate
    : (gateway?.apiUrl || '');
  if (!template) return '';
  return template
    .replace('{apiKey}', encodeURIComponent(gateway.apiKey || ''))
    .replace('{senderId}', encodeURIComponent(gateway.senderId || ''))
    .replace('{phone}', encodeURIComponent(phone))
    .replace('{message}', encodeURIComponent(message));
}

/**
 * Sends SMS using either:
 * 1) Client's own SMS API key (no platform quota deducted), OR
 * 2) Platform SMS Gateway (deducts 1 from shops/{shopId}.smsBalance).
 */
export async function sendStoreSMS(shopId, phone, message, context = 'Order SMS') {
  const cleanPhone = String(phone || '').replace(/\s+/g, '').trim();
  if (!cleanPhone || cleanPhone.length < 10 || !message) {
    return { ok: false, reason: 'অবৈধ মোবাইল নম্বর বা মেসেজ' };
  }

  let shopData = null;
  try {
    const shopSnap = await getDoc(doc(defaultDb, 'shops', shopId));
    if (shopSnap.exists()) shopData = shopSnap.data();
  } catch (e) {
    console.warn('Shop SMS lookup warning:', e);
  }

  const clientGw = shopData?.smsGateway;
  const usingClientOwnApi = Boolean(clientGw?.apiKey && clientGw.apiKey.trim());

  let activeGateway = null;
  if (usingClientOwnApi) {
    activeGateway = clientGw;
  } else {
    const balance = Number(shopData?.smsBalance) || 0;
    if (balance <= 0) {
      return { ok: false, reason: 'প্ল্যাটফর্ম SMS ব্যালেন্স শেষ! সুপার এডমিন থেকে ব্যালেন্স নিন অথবা নিজস্ব SMS API যুক্ত করুন।' };
    }
    try {
      const platSnap = await getDoc(doc(defaultDb, 'platform', 'sms_gateway'));
      if (platSnap.exists()) activeGateway = platSnap.data();
    } catch (e) {
      console.warn('Platform SMS gateway lookup warning:', e);
    }
  }

  let status = 'queued';
  try {
    const url = buildSmsUrl(activeGateway, cleanPhone, message);
    if (url && activeGateway?.apiKey) {
      await fetch(url, { mode: 'no-cors' });
      status = 'sent';
      if (!usingClientOwnApi) {
        await updateDoc(doc(defaultDb, 'shops', shopId), {
          smsBalance: increment(-1)
        }).catch(() => {});
      }
    } else {
      status = 'not_configured';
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
      provider: activeGateway?.provider || 'none',
      source: usingClientOwnApi ? 'client_api' : 'platform_quota',
      status,
      createdAt: serverTimestamp()
    });
  } catch (e) {
    console.warn('SMS log write skipped:', e);
  }

  return { ok: status === 'sent', status };
}
