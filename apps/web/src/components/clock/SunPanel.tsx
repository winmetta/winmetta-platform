// Sunrise and sunset under the time (docs/clock.md §5), worked out in the browser for the saved
// location or, without one, an approximate point for the device's time zone.
import { useMemo } from 'react';
import { DateTime } from 'luxon';
import { formatClock } from '../../lib/clock/format';
import type { ClockLocation } from '../../lib/clock/schema';
import { placeForZone, sunTimes } from '../../lib/clock/sun';
import { SunriseIcon, SunsetIcon } from '../icons';
import type { Labels } from './ClockIsland';

interface Props {
  now: number;
  hours: 12 | 24;
  location?: ClockLocation;
  zoneId?: string;
  labels: Labels;
}

const timeText = (ms: number, hours: 12 | 24) => {
  const p = formatClock(ms, {
    hours,
    seconds: false,
    date: false,
    zone: 'offset',
  });
  return p.meridiem ? `${p.time} ${p.meridiem}` : p.time;
};

function placeNote(
  hasPlace: boolean,
  location: ClockLocation | undefined,
  labels: Labels,
) {
  if (!hasPlace) return labels.clockPlaceNeeded;
  if (location?.how === 'device') return labels.clockPlaceDevice;
  if (location?.how === 'manual') return labels.clockPlaceManual;
  return labels.clockPlaceApproximate;
}

export default function SunPanel({
  now,
  hours,
  location,
  zoneId,
  labels,
}: Props) {
  // The calendar date where the visitor is, so the times roll over at their midnight.
  const day = DateTime.fromMillis(now).toFormat('yyyy-M-d');
  const place = location ?? placeForZone(zoneId);
  const latitude = place?.latitude;
  const longitude = place?.longitude;
  const sun = useMemo(() => {
    if (latitude === undefined || longitude === undefined) return undefined;
    const [y = 0, m = 0, d = 0] = day.split('-').map(Number);
    return sunTimes(y, m, d, latitude, longitude);
  }, [day, latitude, longitude]);

  return (
    <div className="clock-sun" data-testid="clock-sun">
      {sun?.kind === 'times' && (
        <dl className="clock-sun-times">
          <div>
            <dt>
              <SunriseIcon />
              {labels.clockSunrise}
            </dt>
            <dd data-testid="clock-sunrise">{timeText(sun.rise, hours)}</dd>
          </div>
          <div>
            <dt>
              <SunsetIcon />
              {labels.clockSunset}
            </dt>
            <dd data-testid="clock-sunset">{timeText(sun.set, hours)}</dd>
          </div>
        </dl>
      )}
      {sun?.kind === 'polar' && (
        <p className="clock-sun-polar">
          {sun.state === 'up' ? labels.clockSunUp : labels.clockSunDown}
        </p>
      )}
      <p className="clock-sun-note" data-testid="clock-place">
        {placeNote(place !== undefined, location, labels)}
      </p>
    </div>
  );
}
