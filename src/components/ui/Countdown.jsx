'use client';

import { useState } from 'react';
import { waitText } from '@/lib/useCountdown';
import { RollingDigits } from './RollingDigits';

const twoDigits = (value) => String(value).padStart(2, '0');
const clock = (seconds) => `${twoDigits(Math.floor(seconds / 60))}:${twoDigits(seconds % 60)}`;

export function Countdown({ seconds, caption = 'עד הניסיון הבא' }) {
  const [total, setTotal] = useState(seconds);
  if (seconds > total || (seconds === 0 && total !== 0)) setTotal(seconds);
  const share = total > 0 ? Math.min(1, seconds / total) : 0;

  return (
    <div className="countdown" role="timer" aria-live="off" aria-label={waitText(seconds)}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle className="countdown-track" cx="60" cy="60" r="54" />
        <circle className="countdown-arc" cx="60" cy="60" r="54" pathLength="100" style={{ strokeDashoffset: 100 - share * 100, opacity: share > 0 ? 1 : 0 }} />
      </svg>
      <div className="countdown-face" aria-hidden="true">
        <RollingDigits value={clock(seconds)} className="countdown-time" dir="ltr" />
        <span className="countdown-cap">{seconds > 0 ? caption : 'מנסים שוב…'}</span>
      </div>
    </div>
  );
}
