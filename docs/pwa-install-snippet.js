/**
 * Cosmics Frugal Web Harness — Snippet d'installation PWA harmonisé (?install=1)
 * À inclure dans n'importe quelle webapp fille (<script defer src="pwa-install-snippet.js"></script>).
 * Zéro dépendance · ~1.5 Ko · Compatible Android Chrome, Edge, Desktop & aide iOS Safari.
 */
(() => {
  const params = new URLSearchParams(location.search);
  const autoPrompt = params.get('install') === '1';
  let deferredPrompt = null;

  function showBanner(mode) {
    if (document.getElementById('cosmics-pwa-toast')) return;
    const bar = document.createElement('div');
    bar.id = 'cosmics-pwa-toast';
    bar.setAttribute('role', 'status');
    bar.style.cssText =
      'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:9999;' +
      'background:#151918;color:#fff;padding:10px 14px;border-radius:999px;' +
      'box-shadow:0 10px 28px rgba(0,0,0,.25);display:flex;align-items:center;gap:10px;' +
      'font:600 13px/1.3 system-ui,-apple-system,sans-serif;max-width:calc(100vw - 24px);';

    const label = document.createElement('span');
    label.textContent =
      mode === 'ios'
        ? 'Sur iPhone/iPad : touchez Partager puis « Sur l’écran d’accueil »'
        : 'Ajouter cette application sur votre écran d’accueil';
    bar.appendChild(label);

    if (mode === 'native') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Installer';
      btn.style.cssText =
        'background:#247958;color:#fff;border:0;border-radius:999px;padding:6px 12px;' +
        'font:700 12.5px system-ui,sans-serif;cursor:pointer;';
      btn.addEventListener('click', async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
        bar.remove();
      });
      bar.appendChild(btn);
    }

    const close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', 'Fermer');
    close.textContent = '✕';
    close.style.cssText = 'background:none;border:0;color:#b8c2bc;cursor:pointer;font-size:14px;padding:0 4px;';
    close.addEventListener('click', () => bar.remove());
    bar.appendChild(close);

    document.body.appendChild(bar);
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (autoPrompt) showBanner('native');
  });

  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (autoPrompt && isIos && !isStandalone) {
    window.addEventListener('DOMContentLoaded', () => showBanner('ios'));
  }
})();
