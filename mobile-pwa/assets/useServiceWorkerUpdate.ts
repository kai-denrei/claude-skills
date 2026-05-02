// Usage:
//   const { waiting, accept } = useServiceWorkerUpdate();
//   if (waiting) render <Toast onClick={accept}>New version available. Refresh?</Toast>

import { useEffect, useState } from 'react';

type UpdateState = {
  waiting: ServiceWorker | null;
  accept: () => void;
};

export function useServiceWorkerUpdate(): UpdateState {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let mounted = true;

    navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg || !mounted) return;

      const check = () => {
        if (reg.waiting && mounted) setWaiting(reg.waiting);
      };
      check();

      reg.addEventListener('updatefound', () => {
        const sw = reg.installing;
        if (!sw) return;
        sw.addEventListener('statechange', () => {
          if (sw.state === 'installed' && navigator.serviceWorker.controller && mounted) {
            setWaiting(sw);
          }
        });
      });

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        window.location.reload();
      });
    });

    return () => { mounted = false; };
  }, []);

  const accept = () => waiting?.postMessage({ type: 'SKIP_WAITING' });

  return { waiting, accept };
}
