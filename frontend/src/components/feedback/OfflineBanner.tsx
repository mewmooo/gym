import { useEffect, useState } from 'react';
import { AppIcon } from '@/components/ui/AppIcon';
import { useT } from '@/store/ui';

/**
 * Shows a persistent banner when the browser goes offline.
 * Core features keep working from cache/local state (PRD 19.2).
 */
export function OfflineBanner() {
  const t = useT();
  const [offline, setOffline] = useState(typeof navigator !== 'undefined' ? !navigator.onLine : false);

  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  if (!offline) return null;

  return (
    <div className="fixed inset-x-0 top-0 z-[55] flex items-center justify-center gap-2 bg-amber-500/95 px-4 py-1.5 text-[11px] font-medium text-surface-950 safe-top">
      <AppIcon name="wifiOff" size={14} className="h-3.5 w-3.5" />
      {t('error.offline')}
    </div>
  );
}
