import { useEffect, useState } from 'react';
import { useStore } from './store';

/** Optional demo clock (off by default): today's real date, pinned to 09:45 so a lesson is "in progress". */
export const DEMO_TIME = { h: 9, m: 45 };

export function computeNow(demo: boolean): Date {
  const d = new Date();
  if (demo) d.setHours(DEMO_TIME.h, DEMO_TIME.m, 0, 0);
  return d;
}

/** Live clock: re-renders on every minute boundary (plus a 30 s heartbeat) and when the app becomes visible again. */
export function useNow(): Date {
  const demo = useStore((s) => s.prefs.demoClock);
  const [now, setNow] = useState(() => computeNow(demo));
  useEffect(() => {
    setNow(computeNow(demo));
    if (demo) return;
    const tick = () => setNow(computeNow(false));
    let minuteTimer = 0;
    const scheduleMinute = () => {
      const d = new Date();
      minuteTimer = window.setTimeout(() => {
        tick();
        scheduleMinute();
      }, (60 - d.getSeconds()) * 1000 - d.getMilliseconds() + 20);
    };
    scheduleMinute();
    const beat = window.setInterval(tick, 30_000);
    const onVis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', onVis);
    return () => {
      window.clearTimeout(minuteTimer);
      window.clearInterval(beat);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', onVis);
    };
  }, [demo]);
  return now;
}
