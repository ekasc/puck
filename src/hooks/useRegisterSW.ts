import { useEffect } from 'react';
import { Platform } from 'react-native';

import { usePWA } from '@/stores/pwa';

export function useRegisterSW() {
  const setUpdateAvailable = usePWA(s => s.setUpdateAvailable);
  const setWaitingWorker = usePWA(s => s.setWaitingWorker);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    if (process.env.NODE_ENV !== 'production') return;

    let registration: ServiceWorkerRegistration | null = null;

    const onLoad = () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then(reg => {
          registration = reg;

          if (reg.waiting) {
            setWaitingWorker(reg.waiting);
            setUpdateAvailable(true);
          }

          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                setWaitingWorker(reg.waiting ?? installing);
                setUpdateAvailable(true);
              }
            });
          });
        })
        .catch(err => {
          console.warn('[Puck] SW registration failed', err);
        });

      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloaded) return;
        reloaded = true;
        try {
          sessionStorage.setItem('puck-sw-reloaded', '1');
        } catch {}
        window.location.reload();
      });
    };

    if (document.readyState === 'complete') onLoad();
    else window.addEventListener('load', onLoad, { once: true });

    // Optional: listen for messages from SW (e.g., push handling)
    const onMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'PUCK_UPDATE_READY') {
        // Could show a banner here; for now just log
        console.log('[Puck] Update ready');
      }
    };
    navigator.serviceWorker.addEventListener('message', onMessage);

    return () => {
      window.removeEventListener('load', onLoad);
      navigator.serviceWorker.removeEventListener('message', onMessage);
      // Don't unregister — keep SW for offline shell
      void registration;
    };
  }, []);
}
