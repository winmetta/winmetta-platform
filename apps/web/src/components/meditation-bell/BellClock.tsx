// The current date, time and time zone, under the Timer display (countdown and alarm). The date and the time
// carry the weight; the zone is smaller and quieter. English in both locales on purpose
// (docs/meditation-bell.md §7.1). It repaints once a second.
import { useEffect, useState } from 'react';
import { formatClock } from '../../lib/meditation-bell/format';

export default function BellClock() {
  // Empty until mounted: the server's time and zone are not the visitor's.
  const [now, setNow] = useState<number>();
  useEffect(() => {
    let timeout: number;
    const tick = () => {
      const at = Date.now();
      setNow(at);
      timeout = window.setTimeout(tick, 1000 - (at % 1000) + 20);
    };
    tick();
    // A sleeping tab or phone misses its timeout: catch up as soon as it wakes.
    const wake = () => {
      if (document.visibilityState !== 'visible') return;
      window.clearTimeout(timeout);
      tick();
    };
    document.addEventListener('visibilitychange', wake);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener('visibilitychange', wake);
    };
  }, []);
  const clock = now === undefined ? undefined : formatClock(now);
  const [clockTime, meridiem] = clock?.time.split(' ') ?? [];
  return (
    <p className="bell-now" data-testid="bell-now">
      {clock && (
        <>
          <span className="bell-now__main">
            <span className="bell-now__date">{clock.date}</span>
            <span className="bell-now__time">
              {clockTime}
              <span className="bell-now__meridiem">{meridiem}</span>
            </span>
          </span>
          <span className="bell-now__zone">{clock.zone}</span>
        </>
      )}
    </p>
  );
}
