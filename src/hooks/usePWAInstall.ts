import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  getPwaInstallSnapshot,
  initPwaInstallCapture,
  refreshPwaDeviceDetection,
  subscribePwaInstall,
  triggerNativePwaInstall,
} from '../services/pwa-install-store';

export function usePWAInstall() {
  const snapshot = useSyncExternalStore(
    subscribePwaInstall,
    getPwaInstallSnapshot,
    getPwaInstallSnapshot
  );

  useEffect(() => {
    initPwaInstallCapture();
    refreshPwaDeviceDetection();
  }, []);

  const install = async () => {
    const result = await triggerNativePwaInstall();
    return result.outcome === 'accepted';
  };

  return {
    isInstallable: snapshot.isInstallable,
    isInstalled: snapshot.isInstalled,
    isIOS: snapshot.isIOS,
    action: snapshot.action,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
