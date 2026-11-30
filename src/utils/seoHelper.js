/**
 * Dynamically updates document <title>, meta tags, canonical link, Open Graph,
 * Google Analytics, Facebook Pixel, Search Console verification, and JSON-LD schema.
 */
export function applySeoMeta({
  title,
  description,
  keywords,
  image,
  url,
  type = 'website',
  productSchema = null,
  gscVerification = '',
  gaId = '',
  fbPixelId = ''
}) {
  if (title) {
    document.title = title;
    setMetaTag('property', 'og:title', title);
    setMetaTag('name', 'twitter:title', title);
  }
  if (description) {
    setMetaTag('name', 'description', description);
    setMetaTag('property', 'og:description', description);
    setMetaTag('name', 'twitter:description', description);
  }
  if (keywords) {
    setMetaTag('name', 'keywords', keywords);
  }
  if (image) {
    setMetaTag('property', 'og:image', image);
    setMetaTag('name', 'twitter:image', image);
  }
  if (url) {
    setMetaTag('property', 'og:url', url);
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', url.split('?')[0]);
  }
  setMetaTag('property', 'og:type', type);

  if (gscVerification) {
    setMetaTag('name', 'google-site-verification', gscVerification);
  }

  // Inject Google Analytics 4 once
  if (gaId && !document.getElementById('ga4-script')) {
    const s1 = document.createElement('script');
    s1.id = 'ga4-script';
    s1.async = true;
    s1.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
    document.head.appendChild(s1);

    const s2 = document.createElement('script');
    s2.text = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}');`;
    document.head.appendChild(s2);
  }

  // Inject Facebook Pixel once
  if (fbPixelId && !document.getElementById('fb-pixel-script')) {
    const s = document.createElement('script');
    s.id = 'fb-pixel-script';
    s.text = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${fbPixelId}');fbq('track','PageView');`;
    document.head.appendChild(s);
  }

  // JSON-LD Structured Data
  const existingLd = document.getElementById('seo-json-ld');
  if (existingLd) existingLd.remove();
  if (productSchema) {
    const script = document.createElement('script');
    script.id = 'seo-json-ld';
    script.type = 'application/ld+json';
    script.text = JSON.stringify(productSchema);
    document.head.appendChild(script);
  }
}

function setMetaTag(attrName, attrValue, content) {
  let el = document.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}
