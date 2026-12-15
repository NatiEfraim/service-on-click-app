'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { createRunner, OBSTACLES } from './runner';
import s from './runner.module.css';

function Courier() {
  return <svg viewBox="0 0 76 83" preserveAspectRatio="xMidYMax meet" fill="none" aria-hidden="true">
    <ellipse cx="37" cy="82" rx="25" ry="2" fill="#493c5314" />
    <g className={s.legOne}><path d="M27 63l-4 17H13" stroke="#493c53" strokeWidth="5" strokeLinecap="round" /></g>
    <g className={s.legTwo}><path d="M47 63l6 17h10" stroke="#493c53" strokeWidth="5" strokeLinecap="round" /></g>
    <g className={s.robotBody}>
      <path d="M15 35L7 44m53-7 9 9" stroke="#493c53" strokeWidth="4" strokeLinecap="round" />
      <rect x="10" y="26" width="53" height="41" rx="16" fill="#c2add4" stroke="#493c53" strokeWidth="2" />
      <rect x="13" y="7" width="49" height="39" rx="15" fill="#fff9ec" stroke="#493c53" strokeWidth="2.3" />
      <path d="M38 7V2" stroke="#493c53" strokeWidth="2.5" /><circle cx="38" cy="2" r="3" fill="#ddb766" stroke="#493c53" strokeWidth="1.5" />
      <rect x="19" y="14" width="38" height="24" rx="10" fill="#e6ecdf" />
      <g className={s.eyes}><ellipse cx="32" cy="24" rx="2.6" ry="4" fill="#493c53" /><ellipse cx="47" cy="24" rx="2.6" ry="4" fill="#493c53" /></g>
      <path d="M35 32q5 4 10-1" stroke="#493c53" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="24" cy="29" r="3" fill="#e8ad9c" /><circle cx="53" cy="29" r="3" fill="#e8ad9c" />
      <rect x="25" y="48" width="24" height="12" rx="5" fill="#fff5df" /><path d="M31 54h11" stroke="#b39ac6" strokeWidth="2" strokeLinecap="round" />
      <rect x="3" y="38" width="10" height="19" rx="4" fill="#99b8a5" stroke="#493c53" strokeWidth="1.5" />
    </g>
  </svg>;
}

function Landscape() {
  return <div className={s.landscape} aria-hidden="true">
    <svg viewBox="0 0 1000 220" preserveAspectRatio="none"><path d="M0 193Q90 113 178 192q80-36 159 0 117-81 215 0 90-43 168 0 133-99 280 0v28H0z" fill="#e8ecdf" /><path d="M0 205q129-27 248 0 141-47 279 0 116-36 257 0 113-40 216 0v16H0z" fill="#dce5d7" /></svg>
    <span className={`${s.cloud} ${s.cloudOne}`} /><span className={`${s.cloud} ${s.cloudTwo}`} /><span className={`${s.cloud} ${s.cloudThree}`} />
    <span className={s.sun}>✦</span>
  </div>;
}

const BEST_KEY = 'srvonclick-offline-runner-best';

export default function OfflineStatusPage({ connection = true, title, lead, facts = [], actions, note, brandHref = '/' }) {
  const scene = useRef(null), player = useRef(null), ground = useRef(null), game = useRef(null);
  const latestScore = useRef(0), bestRef = useRef(0);
  const [phase, setPhase] = useState('idle');
  const [stats, setStats] = useState({ score: 0, cleared: 0, speed: 230 });
  const [best, setBest] = useState(0);
  const titleId = useId(), controlsId = useId();
  const rows = facts.filter((fact) => fact && fact.value != null && fact.value !== '');
  const Brand = brandHref === null ? 'span' : Link;

  useEffect(() => {
    try { const saved = Number(localStorage.getItem(BEST_KEY)); bestRef.current = Number.isFinite(saved) ? Math.max(0, Math.floor(saved)) : 0; } catch { /* storage can be unavailable */ }
    setBest(bestRef.current);
    game.current = createRunner({
      scene: scene.current, player: player.current, ground: ground.current,
      slots: [...scene.current.querySelectorAll('[data-obstacle]')],
      onScore: (next) => { latestScore.current = next.score; setStats(next); },
      onPhase: (next) => {
        setPhase(next);
        if (next === 'over' && latestScore.current > bestRef.current) {
          bestRef.current = latestScore.current; setBest(latestScore.current);
          try { localStorage.setItem(BEST_KEY, String(latestScore.current)); } catch { /* the run still works without storage */ }
        }
      },
    });
    return () => { game.current?.destroy(); game.current = null; };
  }, []);

  function play() { game.current?.start(); scene.current?.focus({ preventScroll: true }); }
  function jump() { game.current?.jump(); scene.current?.focus({ preventScroll: true }); }
  function pause() { game.current?.togglePause(); scene.current?.focus({ preventScroll: true }); }
  const score = String(stats.score).padStart(5, '0');

  return <main className={s.page}>
    <section className={s.sheet} aria-labelledby={titleId}>
      <header className={s.header}><Brand {...(brandHref === null ? {} : { href: brandHref })} className={s.brand}><Image unoptimized src="/icons/srvonclick-loading.svg" width="32" height="32" alt="" />שירות בקליק</Brand><span className={s.offlinePill}><span />{connection ? 'החיבור אינו זמין' : 'תקלה זמנית'}<Icon name="alert" /></span></header>
      <div className={s.intro} role="alert">
        <span className={s.eyebrow}>{connection ? 'המערכת אינה זמינה כרגע' : 'שגיאה 500 · תקלה זמנית'}</span>
        <h1 id={titleId}>{title || (connection ? 'לא הצלחנו להתחבר למערכת.' : 'אירעה תקלה זמנית.')}<br /><span>בינתיים, אפשר לקפוץ.</span></h1>
        <p>{lead || 'אפשר לבדוק את החיבור ולנסות לטעון את המסך שוב.'}</p>
        {rows.length > 0 && <dl className={s.facts}>{rows.map((fact) => <div key={fact.label}><dt>{fact.label}</dt><dd data-tone={fact.tone || undefined}>{fact.value}</dd></div>)}</dl>}
      </div>

      <section className={s.gameCard} aria-label="משחק קפיצות של רובוט השירות">
        <header className={s.gameHeader}><div><span className={s.gameMark}><Icon name="pulse" /></span><span><b>קליק על הדרך</b><small>קופצים מעל התקלות</small></span></div><div className={s.scores} dir="ltr"><span><small>BEST</small><b>{String(best).padStart(5, '0')}</b></span><span><small>SCORE</small><b>{score}</b></span></div></header>

        <div ref={scene} className={s.world} tabIndex={0} role="group" aria-label="אזור המשחק. רווח או חץ למעלה לקפיצה. Escape להשהיה." aria-describedby={controlsId}>
          <Landscape />
          <div ref={ground} className={s.ground} aria-hidden="true" />
          <div ref={player} className={s.player} aria-hidden="true"><Courier /></div>
          {Array.from({ length: 4 }, (_, i) => <div key={i} className={s.obstacle} data-obstacle={i} aria-hidden="true"><Image unoptimized src={OBSTACLES[i].src} width="60" height="60" alt="" draggable="false" /></div>)}
          {phase !== 'running' && <div className={s.overlay}>
            <div className={s.overlayPanel}>
              <span className={s.overlayIcon}><Icon name={phase === 'over' ? 'sync' : phase === 'paused' ? 'info' : 'pulse'} /></span>
              <h2>{phase === 'over' ? 'נתקלים. קמים. קופצים שוב.' : phase === 'paused' ? 'רגע לנשום.' : 'מוכנים לקפיצה קטנה?'}</h2>
              <p>{phase === 'over' ? `${stats.score} נקודות · עברתם ${stats.cleared} מכשולים` : phase === 'paused' ? 'המשחק ממתין בדיוק במקום שעצרתם.' : 'רווח, חץ למעלה או לחיצה — ויוצאים לדרך.'}</p>
              <button type="button" className={s.play} onClick={phase === 'paused' ? pause : play}><Icon name={phase === 'over' ? 'sync' : 'right'} />{phase === 'over' ? 'עוד סיבוב' : phase === 'paused' ? 'ממשיכים לרוץ' : 'מתחילים לרוץ'}</button>
            </div>
          </div>}
          {phase === 'running' ? null : <span className={s.distanceLabel} aria-hidden="true">SERVICE ON CLICK · OFFLINE CLUB</span>}
        </div>

        <footer className={s.gameFooter}><div id={controlsId} className={s.keyHints}><span><kbd>רווח</kbd> או <kbd>↑</kbd> לקפיצה</span><span><kbd>Esc</kbd> להשהיה</span></div><div className={s.gameButtons}><button type="button" onClick={jump} disabled={phase === 'paused'}><Icon name="up" />קפיצה</button><button type="button" onClick={pause} disabled={phase === 'idle' || phase === 'over'} aria-label={phase === 'paused' ? 'המשך המשחק' : 'השהיית המשחק'}>{phase === 'paused' ? '▶' : 'Ⅱ'}</button></div></footer>
      </section>

      <div className={s.underGame}><span>אפשר לשחק בזמן שממתינים ומנסים שוב.</span><span>השיא נשמר בדפדפן הזה בלבד<Icon name="shield" /></span></div>
      <div className={s.recovery}>{actions}</div>
      {note && <p className={s.disclaimer}>{note}</p>}
      <footer className={s.sheetFooter}><span>שירות בקליק. גם כשמחכים לחיבור.</span><span dir="ltr">OFFLINE</span></footer>
    </section>
    <div hidden aria-hidden="true">{OBSTACLES.map((item) => <Image unoptimized key={item.src} src={item.src} width={60} height={60} loading="eager" alt="" />)}</div>
    <p className={s.announce} aria-live="polite">{phase === 'over' ? `המשחק הסתיים עם ${stats.score} נקודות. אפשר להתחיל סיבוב נוסף.` : phase === 'paused' ? 'המשחק בהשהיה.' : ''}</p>
  </main>;
}
