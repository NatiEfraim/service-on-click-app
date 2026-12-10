'use client';

import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import StoryScenes from './StoryScenes';

export const WORLD_SCENES = {
  403: { title: 'מאחורי הדלת מחכה עולם שלם.', eyebrow: 'צריך רק את המפתח המתאים', tag: 'הגינה הסודית', badge: 'הכניסה לבעלי הרשאה', caption: 'דפיקה קטנה. הרשאה נכונה. והדלת נפתחת.', hint: 'לחצו על האיור · הציצו מעבר לדלת', icon: 'shield' },
  404: { title: 'העמוד קצת הרחיק לכת.', eyebrow: 'בין כאן לאי־שם', tag: 'האי של העמודים האבודים', badge: 'מחפשים כיוון חדש', caption: 'יש עוד המון דרכים טובות להגיע הביתה.', hint: 'לחצו על האיור · יוצאים לסיבוב מעל האי', icon: 'search' },
  500: { title: 'פלונטר קטן. ארגז כלים גדול.', eyebrow: 'לפעמים גם לשרת צריך לעזור', tag: 'סדנת התיקונים', badge: 'אפשר לנסות שוב בעוד רגע', caption: 'קצת סבלנות, מפתח ברגים וחבר טוב.', hint: 'לחצו על האיור · העירו את הסדנה', icon: 'sync' },
};

/** The actual world from the selected prototype, with its keyboard/touch interaction and a local motion switch. */
export function StatusIllustration({ code }) {
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const scene = WORLD_SCENES[code];
  return (
    <div className="status-art" data-paused={paused || undefined}>
      <button type="button" className="status-art-control" onClick={() => setPlaying(!playing)} aria-pressed={playing} aria-label={scene.hint} data-playing={playing || undefined}>
        <StoryScenes code={code} variant="world" />
        <span className="status-art-badge"><i />{scene.badge}<Icon name={scene.icon} /></span>
      </button>
      <p className="status-art-caption">{scene.caption}<svg viewBox="0 0 60 25" aria-hidden="true"><path d="M3 8q20 20 49 0m-8-1 10-2-3 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></p>
      <span className="status-art-hint">{scene.hint}</span>
      <button type="button" className="status-motion" aria-pressed={paused} aria-label={paused ? 'הפעלת אנימציות באיור' : 'השהיית אנימציות באיור'} onClick={() => setPaused(!paused)}>
        <span aria-hidden="true">{paused ? '▶' : 'Ⅱ'}</span>{paused ? 'הפעלת תנועה' : 'השהיית תנועה'}
      </button>
    </div>
  );
}
