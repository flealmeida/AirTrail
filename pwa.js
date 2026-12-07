// Relative to this page, so GitHub Pages project subpaths stay isolated.
if ('serviceWorker' in navigator && ['https:', 'http:'].includes(location.protocol)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
      .catch(error => console.warn('AirTrail service worker registration failed:', error));
  });
}
