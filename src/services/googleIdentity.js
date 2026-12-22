// Hanya diimpor oleh formulir dan halaman masuk yang dimuat sesuai kebutuhan.
export function loadGoogleIdentity() {
  if (window.google?.accounts?.oauth2 || document.getElementById('google-identity')) return;
  const script = document.createElement('script');
  script.id = 'google-identity';
  script.src = 'https://accounts.google.com/gsi/client';
  script.async = true;
  script.onerror = () => script.remove();
  document.head.appendChild(script);
}
