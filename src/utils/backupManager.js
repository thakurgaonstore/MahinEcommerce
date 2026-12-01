import { collection, getDocs, doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { defaultDb, getDedicatedTenantFirebase } from '../firebase/config';

/**
 * Collects all core collections for a client shop into a single JSON backup object.
 */
export async function collectShopBackupData(shop) {
  const shopId = shop.id || shop.shopId;
  const targetDb = (shop.dbMode === 'dedicated' && shop.dedicatedFirebaseConfig?.projectId)
    ? getDedicatedTenantFirebase(shop.dedicatedFirebaseConfig, shopId).db
    : defaultDb;

  const [productsSnap, categoriesSnap, ordersSnap, settingsSnap, smsSnap] = await Promise.all([
    getDocs(collection(targetDb, 'shops', shopId, 'products')).catch(() => ({ docs: [] })),
    getDocs(collection(targetDb, 'shops', shopId, 'categories')).catch(() => ({ docs: [] })),
    getDocs(collection(targetDb, 'shops', shopId, 'orders')).catch(() => ({ docs: [] })),
    getDocs(collection(targetDb, 'shops', shopId, 'settings')).catch(() => ({ docs: [] })),
    getDocs(collection(targetDb, 'shops', shopId, 'sms_logs')).catch(() => ({ docs: [] }))
  ]);

  const mapDocs = (snap) => (snap.docs || []).map((d) => ({ id: d.id, ...d.data() }));

  return {
    shopId,
    shopName: shop.shopName || shopId,
    exportedAt: new Date().toISOString(),
    products: mapDocs(productsSnap),
    categories: mapDocs(categoriesSnap),
    orders: mapDocs(ordersSnap),
    settings: mapDocs(settingsSnap),
    sms_logs: mapDocs(smsSnap)
  };
}

/**
 * Downloads backup JSON locally as <shopId>-<YYYY-MM-DD>.json
 */
export async function downloadShopBackupJson(shop) {
  const shopId = shop.id || shop.shopId;
  const data = await collectShopBackupData(shop);
  const dateStr = new Date().toISOString().slice(0, 10);
  const fileName = `${shopId}-${dateStr}.json`;

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return fileName;
}

/**
 * Uploads <shopId>-<YYYY-MM-DD>.json directly to Super Admin's Platform Cloudinary (raw upload).
 */
export async function uploadBackupToPlatformCloudinary(shop) {
  const shopId = shop.id || shop.shopId;
  const platSnap = await getDoc(doc(defaultDb, 'platform', 'cloudinary'));
  if (!platSnap.exists() || !platSnap.data().cloudName || !platSnap.data().uploadPreset) {
    throw new Error('প্ল্যাটফর্ম Cloudinary সেটআপ করা নেই! আগে Cloud Name ও Upload Preset সেভ করুন।');
  }

  const { cloudName, uploadPreset } = platSnap.data();
  const data = await collectShopBackupData(shop);
  const dateStr = new Date().toISOString().slice(0, 10);
  const fileName = `${shopId}-${dateStr}.json`;

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const file = new File([blob], fileName, { type: 'application/json' });

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);
  formData.append('folder', 'mahin_ecommerce_backups');
  formData.append('public_id', `${shopId}-${dateStr}`);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`, {
    method: 'POST',
    body: formData
  });
  const json = await res.json();
  if (!res.ok || !json.secure_url) {
    throw new Error(json.error?.message || 'Cloudinary ব্যাকআপ আপলোড ব্যর্থ হয়েছে');
  }

  await updateDoc(doc(defaultDb, 'shops', shopId), {
    lastBackupAt: serverTimestamp(),
    lastBackupMs: Date.now(),
    lastBackupUrl: json.secure_url,
    lastBackupFile: fileName
  }).catch(() => {});

  return { url: json.secure_url, fileName };
}

/**
 * Checks if a shop's scheduled backup (daily / weekly on specific day & time) is due and runs it silently.
 */
export async function runScheduledBackupIfDue(shop, globalSchedule = null) {
  const schedule = shop?.backupSchedule || globalSchedule?.frequency || 'off';
  if (schedule === 'off') return false;

  const now = new Date();
  const lastMs = Number(shop.lastBackupMs) || 0;

  if (schedule === 'weekly' && globalSchedule?.dayOfWeek !== undefined) {
    const targetDay = Number(globalSchedule.dayOfWeek); // 0=Sun..6=Sat
    const [targetHr = 0, targetMin = 0] = String(globalSchedule.time || '00:00').split(':').map(Number);

    // Check if we've passed the scheduled day/time this week and haven't backed up in the last 20 hours
    if (now.getDay() !== targetDay) return false;
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const targetMinutes = targetHr * 60 + targetMin;
    if (currentMinutes < targetMinutes) return false;
    if (Date.now() - lastMs < 20 * 60 * 60 * 1000) return false;

    await uploadBackupToPlatformCloudinary(shop);
    return true;
  }

  const intervalMs = schedule === 'daily' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
  if (Date.now() - lastMs >= intervalMs) {
    await uploadBackupToPlatformCloudinary(shop);
    return true;
  }
  return false;
}
