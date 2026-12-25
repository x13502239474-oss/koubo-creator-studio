import { useCallback, useEffect, useRef, useState } from 'react';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: 'release', listener: () => void) => void;
}

export function useWakeLock() {
  const supported =
    typeof navigator !== 'undefined' &&
    'wakeLock' in navigator &&
    typeof (navigator as Navigator & { wakeLock?: { request?: unknown } }).wakeLock?.request ===
      'function';

  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);
  const shouldKeepAwakeRef = useRef(false);

  const requestLock = useCallback(async () => {
    shouldKeepAwakeRef.current = true;
    if (!supported) {
      setActive(false);
      setError('当前浏览器不支持 Screen Wake Lock API，建议手动在系统设置中调长自动锁屏时间。');
      return false;
    }
    try {
      const nav = navigator as Navigator & {
        wakeLock: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      };
      const sentinel = await nav.wakeLock.request('screen');
      sentinelRef.current = sentinel;
      setActive(true);
      setError(null);
      sentinel.addEventListener('release', () => {
        setActive(false);
      });
      return true;
    } catch (err) {
      setActive(false);
      setError(
        err instanceof Error
          ? `屏幕常亮申请未生效（${err.message}），请保持页面在前台或调长系统锁屏时间。`
          : '屏幕常亮申请被系统限制，请调长系统自动锁屏时间。'
      );
      return false;
    }
  }, [supported]);

  const releaseLock = useCallback(async () => {
    shouldKeepAwakeRef.current = false;
    try {
      if (sentinelRef.current && !sentinelRef.current.released) {
        await sentinelRef.current.release();
      }
    } catch {
      // Ignore release errors
    } finally {
      sentinelRef.current = null;
      setActive(false);
    }
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && shouldKeepAwakeRef.current && supported) {
        void requestLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      void releaseLock();
    };
  }, [releaseLock, requestLock, supported]);

  return { supported, active, error, requestLock, releaseLock };
}
