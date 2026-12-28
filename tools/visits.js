(() => {
  if (location.origin !== 'https://city.atrn.ai' || window.top !== window.self) return;
  const tag = document.createElement('script');
  tag.async = true;
  tag.referrerPolicy = 'origin';
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=G-T7XZKJSKEY';
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', 'G-T7XZKJSKEY', {
    anonymize_ip: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    page_location: location.origin + location.pathname,
    page_referrer: document.referrer.split(/[?#]/)[0]
  });
  document.head.appendChild(tag);
})();
