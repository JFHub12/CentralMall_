import { useState, useEffect, useCallback, useRef } from 'react';
import { registerSW } from 'virtual:pwa-register';

export const APP_VERSION = '2.1.0';
export const APP_ICON_VERSION = '2026.12.20-burgundy-v2';

const ICON_VERSION_STORAGE_KEY = 'central_mall_app_icon_version';
const ORIGINAL_DOC_TITLE = 'Central Mall - Central University Miotso Hub';

function setNativeAppBadge(count: number) {
  try {
    const nav = navigator as Navigator & {
      setAppBadge?: (contents?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    if (typeof nav.setAppBadge === 'function') {
      nav.setAppBadge(count).catch(() => {});
    }
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'SET_APP_BADGE', count });
    }
  } catch {
    // Graceful no-op when Badging API is unavailable
  }
}

function clearNativeAppBadge() {
  try {
    const nav = navigator as Navigator & {
      clearAppBadge?: () => Promise<void>;
    };
    if (typeof nav.clearAppBadge === 'function') {
      nav.clearAppBadge().catch(() => {});
    }
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_APP_BADGE' });
    }
  } catch {
    // Graceful no-op
  }
}

function detectPriorInstallationOrSession(): boolean {
  try {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    if (isStandalone) return true;

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('central_mall_') && key !== ICON_VERSION_STORAGE_KEY) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

export interface UsePWAUpdaterResult {
  hasAppUpdate: boolean;
  swWaiting: boolean;
  isStandalone: boolean;
  isOnline: boolean;
  updating: boolean;
  justUpdated: boolean;
  updateReason: 'sw' | 'icon-upgrade' | null;
  applyAppUpdate: () => Promise<void>;
  dismissUpdateBanner: () => void;
  clearJustUpdated: () => void;
}

export function usePWAUpdater(): UsePWAUpdaterResult {
  const [swWaiting, setSwWaiting] = useState(false);
  const [hasIconUpgrade, setHasIconUpgrade] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [justUpdated, setJustUpdated] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isStandalone, setIsStandalone] = useState(false);

  const updateSwFnRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);

  // Detect standalone mode & online/offline status
  useEffect(() => {
    const checkStandalone = () => {
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as { standalone?: boolean }).standalone === true;
      setIsStandalone(standalone);
    };
    checkStandalone();

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Check if returning user / installed device has old icon version
  useEffect(() => {
    try {
      const storedVersion = localStorage.getItem(ICON_VERSION_STORAGE_KEY);
      if (storedVersion === APP_ICON_VERSION) {
        setHasIconUpgrade(false);
        return;
      }

      const hadOldVersion =
        (storedVersion !== null && storedVersion !== APP_ICON_VERSION) ||
        detectPriorInstallationOrSession();

      if (hadOldVersion) {
        setHasIconUpgrade(true);
      } else {
        // Brand-new visitor already gets the new v2.1 icon on first visit
        localStorage.setItem(ICON_VERSION_STORAGE_KEY, APP_ICON_VERSION);
      }
    } catch {
      // Ignore storage failures
    }
  }, []);

  // Register VitePWA Service Worker & monitor updates
  useEffect(() => {
    try {
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          setSwWaiting(true);
          setBannerDismissed(false);
          setNativeAppBadge(1);
        },
        onRegisteredSW(_swUrl, registration) {
          if (!registration) return;
          swRegRef.current = registration;

          // Periodic background check every 30 minutes
          const intervalId = window.setInterval(() => {
            registration.update().catch(() => {});
          }, 30 * 60 * 1000);

          // Also check when user switches back to the app
          const handleVisibility = () => {
            if (document.visibilityState === 'visible') {
              registration.update().catch(() => {});
            }
          };
          document.addEventListener('visibilitychange', handleVisibility);

          return () => {
            window.clearInterval(intervalId);
            document.removeEventListener('visibilitychange', handleVisibility);
          };
        },
        onRegisterError(err) {
          console.warn('[PWA] Service Worker registration skipped/failed:', err);
        },
      });

      updateSwFnRef.current = updateSW;
    } catch (err) {
      console.warn('[PWA] SW setup error:', err);
    }

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'CENTRAL_MALL_SW_ACTIVATED') {
        try {
          if (localStorage.getItem(ICON_VERSION_STORAGE_KEY) !== APP_ICON_VERSION) {
            setHasIconUpgrade(true);
          }
        } catch {}
      }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }

    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }, []);

  const hasAppUpdate = swWaiting || hasIconUpgrade;
  const updateReason: 'sw' | 'icon-upgrade' | null = swWaiting
    ? 'sw'
    : hasIconUpgrade
    ? 'icon-upgrade'
    : null;

  // Keep native OS app badge & browser tab title badge synced with update state
  useEffect(() => {
    if (hasAppUpdate) {
      setNativeAppBadge(1);
      if (!document.title.startsWith('(1)')) {
        document.title = `(1) Update Available • ${ORIGINAL_DOC_TITLE}`;
      }
    } else {
      clearNativeAppBadge();
      if (document.title.startsWith('(1)')) {
        document.title = ORIGINAL_DOC_TITLE;
      }
    }
  }, [hasAppUpdate]);

  const applyAppUpdate = useCallback(async () => {
    setUpdating(true);
    try {
      localStorage.setItem(ICON_VERSION_STORAGE_KEY, APP_ICON_VERSION);
    } catch {}

    clearNativeAppBadge();
    setHasIconUpgrade(false);
    setBannerDismissed(true);

    if (swWaiting && updateSwFnRef.current) {
      try {
        await updateSwFnRef.current(true);
        setSwWaiting(false);
        return;
      } catch (err) {
        console.warn('[PWA] updateServiceWorker failed, falling back to reload:', err);
      }
    }

    // Trigger SW update check & clear stale browser caches if any exist, then mark updated
    try {
      await swRegRef.current?.update();
    } catch {}

    setSwWaiting(false);
    setUpdating(false);
    setJustUpdated(true);
  }, [swWaiting]);

  const dismissUpdateBanner = useCallback(() => {
    setBannerDismissed(true);
  }, []);

  const clearJustUpdated = useCallback(() => {
    setJustUpdated(false);
  }, []);

  return {
    hasAppUpdate,
    swWaiting,
    isStandalone,
    isOnline,
    updating,
    justUpdated,
    updateReason: bannerDismissed ? null : updateReason,
    applyAppUpdate,
    dismissUpdateBanner,
    clearJustUpdated,
  };
}
