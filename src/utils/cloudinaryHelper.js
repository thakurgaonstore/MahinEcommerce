import { doc, getDoc } from 'firebase/firestore';
import { defaultDb } from '../firebase/config';

/**
 * Optimizes a Cloudinary image URL with automatic format (WebP/AVIF), quality, and width.
 */
export function optimizeCloudinaryUrl(url = '', width = 600) {
  if (!url || typeof url !== 'string') return url;
  if (!url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) return url;
  if (url.includes('/f_auto,q_auto')) return url;
  return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,w_${width},c_limit/`);
}

/**
 * Uploads an image file to Cloudinary (unsigned upload preset).
 * Checks shop-level Cloudinary config first, then falls back to platform/cloudinary.
 */
export async function uploadToCloudinary(file, shopConfig = null) {
  if (!file) throw new Error('কোনো ছবি নির্বাচন করা হয়নি');

  let cloudName = shopConfig?.cloudinaryCloudName || '';
  let uploadPreset = shopConfig?.cloudinaryUploadPreset || '';

  if (!cloudName || !uploadPreset) {
    try {
      const snap = await getDoc(doc(defaultDb, 'platform', 'cloudinary'));
      if (snap.exists()) {
        const d = snap.data();
        cloudName = cloudName || d.cloudName || '';
        uploadPreset = uploadPreset || d.uploadPreset || '';
      }
    } catch (e) {
      console.warn('Platform cloudinary config fetch warning:', e);
    }
  }

  if (!cloudName || !uploadPreset) {
    throw new Error('Cloudinary সেটআপ করা নেই! স্টোর সেটিংস বা সুপার এডমিন থেকে Cloud Name ও Upload Preset দিন।');
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);
  formData.append('folder', 'mahin_ecommerce');

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: formData
  });

  const data = await res.json();
  if (!res.ok || !data.secure_url) {
    throw new Error(data.error?.message || 'Cloudinary আপলোড ব্যর্থ হয়েছে');
  }

  return data.secure_url;
}
