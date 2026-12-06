/**
 * PWA registration + online/offline tracking.
 * Background timers and push differ per browser; on iOS these must be verified
 * on a real device (PRD 3.1).
 */
export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (import.meta.env.DEV) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .catch((err) => console.warn('[pwa] service worker registration failed', err));
  });
}

export function isOnline() {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}

/** Notifies the service worker that a rest timer finished (best-effort). */
export function notifyRestTimerDone() {
  navigator.serviceWorker?.controller?.postMessage({ type: 'REST_TIMER_DONE' });
}
