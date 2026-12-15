// Keep the display awake during full-screen mode where the Screen Wake Lock API is supported.
import { useEffect } from 'react';

type Sentinel = {
  release: () => Promise<void>;
  addEventListener: (type: 'release', listener: () => void) => void;
};

export function useClockWakeLock(active: boolean) {
  useEffect(() => {
    const body = document.body;
    if (!active) {
      delete body.dataset.clockFullscreen;
      return;
    }
    body.dataset.clockFullscreen = 'true';
    const wakeLock = (
      navigator as unknown as {
        wakeLock?: { request: (type: 'screen') => Promise<Sentinel> };
      }
    ).wakeLock;
    let current = true;
    let requesting = false;
    let lock: Sentinel | undefined;
    const acquire = async () => {
      if (
        !current ||
        !wakeLock ||
        lock ||
        requesting ||
        document.visibilityState !== 'visible'
      )
        return;
      requesting = true;
      try {
        const sentinel = await wakeLock
          .request('screen')
          .catch(() => undefined);
        if (!sentinel) return;
        if (!current) {
          await sentinel.release().catch(() => undefined);
          return;
        }
        lock = sentinel;
        sentinel.addEventListener('release', () => {
          if (lock === sentinel) lock = undefined;
        });
      } finally {
        requesting = false;
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void acquire();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    void acquire();
    return () => {
      current = false;
      delete body.dataset.clockFullscreen;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      const held = lock;
      lock = undefined;
      void held?.release().catch(() => undefined);
    };
  }, [active]);
}
