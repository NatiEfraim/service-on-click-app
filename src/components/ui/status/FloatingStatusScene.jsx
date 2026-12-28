'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { APP_NAME } from '@/lib/config';
import { HIDDEN_TYPE_IDS } from '@/lib/hiddenTypes';
import { domainIconSrc } from '@/lib/labels';
import { createIconPhysics } from './iconPhysics';
import s from './forbidden.module.css';

const ICONS = [
  '/icons/domains/1.svg', '/icons/domains/2.svg', '/icons/domains/3.svg', '/icons/domains/4.svg',
  '/icons/domains/5.svg', '/icons/domains/8.svg', '/icons/domains/10.svg', '/icons/domains/11.svg',
  '/icons/domains/13.svg', '/icons/requester/it.svg', '/icons/requester/infosec.svg',
  '/icons/requester/security-incident.svg', '/icons/requester/folder-permission.svg',
  '/icons/requester/removable-media.svg', '/icons/requester/clearance-grant.svg',
];
const HIDDEN_ICONS = HIDDEN_TYPE_IDS.map((id) => domainIconSrc(id));
const FLOATING_ICONS = Array.from({ length: 64 }, (_, i) => ICONS[(i * 7) % ICONS.length]).filter((src) => !HIDDEN_ICONS.includes(src));

export function FloatingStatusScene({ statusCode = 403, lead, roleLabel, unitLabel, address, actions, standalone = false }) {
  const stage = useRef(null), copy = useRef(null), physics = useRef(null);
  const [paused, setPaused] = useState(false);
  const titleId = useId();
  const forbidden = statusCode === 403;
  const Root = standalone ? 'main' : 'div';

  useEffect(() => {
    physics.current = createIconPhysics(stage.current, copy.current, [...stage.current.querySelectorAll('[data-falling-icon]')]);
    return () => { physics.current?.destroy(); physics.current = null; };
  }, []);
  useEffect(() => { physics.current?.setPaused(paused); }, [paused]);

  function scatter() {
    setPaused(false);
    physics.current?.setPaused(false);
    physics.current?.reset();
  }

  return <Root className={`${s.page}${standalone ? '' : ` ${s.inFrame}`}`}>
    <section className={s.stage} ref={stage} aria-labelledby={titleId}>
      <header className={s.header}>
        <Link href="/" className={s.brand}><Image unoptimized src="/icons/srvonclick-loading.svg" width="33" height="33" alt="" />{APP_NAME}</Link>
        <span className={s.headerNote}>מערכת ניהול ובקרה</span>
        <span className={s.status}><i />{forbidden ? 'ACCESS DENIED' : 'PAGE NOT FOUND'}</span>
      </header>

      <div className={s.falling} aria-hidden="true">{FLOATING_ICONS.map((src, i) => <span key={i} className={s.token} data-falling-icon={i}><Image unoptimized src={src} alt="" draggable="false" width="64" height="64" /></span>)}</div>

      <div className={s.center}>
        <div className={s.copy} ref={copy}>
          <span className={s.eyebrow}><Icon name={forbidden ? 'shield' : 'search'} />{forbidden ? 'שגיאה 403 · גישה מוגבלת' : 'שגיאה 404 · העמוד לא נמצא'}</span>
          <span className={s.code} aria-hidden="true">4<span>0{forbidden && <span className={s.keyhole} />}</span>{forbidden ? '3' : '4'}</span>
          <h1 id={titleId}>{forbidden ? 'אין לך הרשאה' : 'העמוד המבוקש'}<br /><span>{forbidden ? 'לצפות במסך הזה.' : 'לא נמצא.'}</span></h1>
          <p>{lead || (forbidden ? 'הגישה למסך זה נקבעת לפי התפקיד והיחידה שהוגדרו לחשבון שלך.' : 'ייתכן שהקישור השתנה, שהעמוד הוסר או שנפלה טעות בהקלדת הכתובת.')}</p>
          {(roleLabel || unitLabel || address) && <dl className={s.facts}>
            {roleLabel && <div><dt>התפקיד שלך</dt><dd>{roleLabel}</dd></div>}
            {unitLabel && <div><dt>היחידה</dt><dd>{unitLabel}</dd></div>}
            {address && <div className={s.address}><dt>הכתובת</dt><dd><bdi dir="ltr">{address}</bdi></dd></div>}
          </dl>}
          <div className={s.actions}>
            {actions}
          </div>
          <p className={s.contact}>{forbidden ? 'לקבלת גישה, פנו למפקד המחנה או למנהל המערכת.' : 'אפשר לבדוק את הכתובת או לחזור למסך הראשי.'}</p>
        </div>
      </div>

      <footer className={s.bottom}>
        <div className={s.motionControls}>
          <button type="button" onClick={scatter}><Icon name="sync" />לפזר מחדש</button>
          <button type="button" onClick={() => setPaused(!paused)} aria-pressed={paused}><span aria-hidden="true">{paused ? '▶' : 'Ⅱ'}</span>{paused ? 'להמשיך' : 'להשהות'}</button>
        </div>
      </footer>
    </section>
  </Root>;
}
