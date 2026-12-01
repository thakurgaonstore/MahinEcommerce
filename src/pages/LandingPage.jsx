import React, { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { defaultDb } from '../firebase/config';
import { MdPhone, MdEmail, MdOpenInNew, MdStorefront, MdLocationOn } from 'react-icons/md';
import { FaWhatsapp } from 'react-icons/fa';

const LandingPage = () => {
  const [info, setInfo] = useState({
    title: 'Mahin Ecommerce',
    subtitle: 'ক্লাউড মাল্টি-টেন্যান্ট ই-কমার্স প্ল্যাটফর্ম',
    description: 'নিজস্ব ডোমেইন, ডেডিকেটেড ফায়ারবেস, ৬৪ জেলা শিপিং ও অটো পেমেন্ট গেটওয়ে সহ আধুনিক ই-কমার্স সলিউশন।',
    phone: '+880 1811-544992',
    whatsapp: '8801811544992',
    email: 'shopthakurgaon@gmail.com',
    address: 'ঠাকুরগাঁও সদর, বাংলাদেশ',
    detailsLabel: 'বিস্তারিত জানতে ও ডেমো দেখতে ক্লিক করুন',
    detailsUrl: 'https://mahinpos.pages.dev',
    logoUrl: '',
    faviconUrl: ''
  });

  useEffect(() => {
    getDoc(doc(defaultDb, 'platform', 'landing')).then((snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setInfo((prev) => ({ ...prev, ...d }));
        if (d.title) document.title = d.title;
        const iconUrl = d.faviconUrl || d.logoUrl;
        if (iconUrl) {
          const iconLink = document.querySelector("link[rel~='icon']");
          if (iconLink) iconLink.href = iconUrl;
        }
      }
    }).catch(() => {});
  }, []);

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '20px',
      background: 'radial-gradient(circle at top left, #1e3a8a 0%, #0f172a 48%, #020617 100%)',
      position: 'relative',
      overflow: 'hidden'
    }}>
      {/* Subtle Ambient Glow Orbs */}
      <div style={{ position: 'absolute', top: '-90px', left: '-90px', width: '280px', height: '280px', borderRadius: '50%', background: 'rgba(56, 189, 248, 0.18)', filter: 'blur(70px)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', bottom: '-100px', right: '-80px', width: '300px', height: '300px', borderRadius: '50%', background: 'rgba(99, 102, 241, 0.2)', filter: 'blur(80px)', pointerEvents: 'none' }} />

      {/* Compact Glassmorphism Card */}
      <div style={{
        width: '100%',
        maxWidth: '440px',
        background: 'rgba(255, 255, 255, 0.08)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(255, 255, 255, 0.16)',
        borderRadius: '24px',
        padding: '32px 28px',
        color: '#f8fafc',
        boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)',
        textAlign: 'center',
        position: 'relative',
        zIndex: 2
      }}>
        {info.logoUrl ? (
          <img
            src={info.logoUrl}
            alt={info.title}
            style={{
              width: '72px',
              height: '72px',
              margin: '0 auto 14px',
              borderRadius: '18px',
              objectFit: 'contain',
              background: 'rgba(255,255,255,0.92)',
              padding: '6px',
              boxShadow: '0 10px 24px rgba(0, 0, 0, 0.25)'
            }}
          />
        ) : (
          <div style={{
            width: '56px',
            height: '56px',
            margin: '0 auto 14px',
            borderRadius: '16px',
            background: 'linear-gradient(135deg, #38bdf8 0%, #2563eb 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 10px 24px rgba(37, 99, 235, 0.4)'
          }}>
            <MdStorefront size={30} color="#ffffff" />
          </div>
        )}

        <h1 style={{ margin: '0 0 4px', fontSize: '24px', fontWeight: '900', letterSpacing: '-0.3px', color: '#ffffff' }}>
          {info.title}
        </h1>
        <div style={{ fontSize: '12px', fontWeight: '700', color: '#7dd3fc', marginBottom: '14px' }}>
          {info.subtitle}
        </div>
        <p style={{ margin: '0 0 22px', fontSize: '13.5px', lineHeight: 1.65, color: '#cbd5e1' }}>
          {info.description}
        </p>

        {/* Contact Info Box */}
        <div style={{
          background: 'rgba(15, 23, 42, 0.45)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '14px',
          padding: '14px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          marginBottom: '20px',
          textAlign: 'left'
        }}>
          <a href={`tel:${info.phone}`} style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#e2e8f0', fontSize: '13.5px', fontWeight: '600' }}>
            <span style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MdPhone size={17} />
            </span>
            <span>{info.phone}</span>
          </a>
          <a href={`mailto:${info.email}`} style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#e2e8f0', fontSize: '13.5px', fontWeight: '600' }}>
            <span style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(56, 189, 248, 0.2)', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MdEmail size={17} />
            </span>
            <span>{info.email}</span>
          </a>
          {info.address && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#e2e8f0', fontSize: '13.5px', fontWeight: '600' }}>
              <span style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(244, 114, 182, 0.2)', color: '#f472b6', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <MdLocationOn size={17} />
              </span>
              <span>{info.address}</span>
            </div>
          )}
        </div>

        {/* Action Buttons: WhatsApp + External Details Link */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {(info.whatsapp || info.phone) && (
            <a
              href={`https://wa.me/${String(info.whatsapp || info.phone).replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                width: '100%',
                padding: '12px 16px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                color: '#ffffff',
                fontWeight: '800',
                fontSize: '14px',
                boxShadow: '0 8px 20px rgba(22, 163, 74, 0.35)'
              }}
            >
              <FaWhatsapp size={19} />
              <span>WhatsApp-এ মেসেজ দিন</span>
            </a>
          )}

          {info.detailsUrl && (
            <a
              href={info.detailsUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                width: '100%',
                padding: '12px 16px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)',
                color: '#ffffff',
                fontWeight: '800',
                fontSize: '13.5px',
                boxShadow: '0 8px 20px rgba(37, 99, 235, 0.35)'
              }}
            >
              <span>{info.detailsLabel}</span>
              <MdOpenInNew size={16} />
            </a>
          )}
        </div>
      </div>
    </div>
  );
};

export default LandingPage;
