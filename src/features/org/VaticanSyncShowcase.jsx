'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import './org.css';

const SYNCS = [
  { icon: 'building', title: 'יחידות', copy: 'רשימת היחידות מ־Vatican' },
  { icon: 'shield', title: 'דרגות', copy: 'הדרגות והמזהים המעודכנים' },
  { icon: 'users', title: 'משתמשים', copy: 'אנשי היחידה שנבחרה' },
];

function SyncAction({ label, icon = 'sync', onClick }) {
  const [done, setDone] = useState(false);
  const run = () => {
    setDone(false);
    onClick?.();
    window.setTimeout(() => setDone(true), 620);
  };
  return (
    <Button type="button" variant="primary" icon={done ? 'check' : icon} onClick={run}>
      {done ? 'הושלם' : label}
    </Button>
  );
}

export function VaticanSyncShowcase() {
  const [active, setActive] = useState(null);
  return (
    <main className="vs-showcase">
      <header className="vs-showcase-head">
        <span className="vs-showcase-kicker">תצוגת עיצוב · Vatican</span>
        <h1>שלוש דרכים להפוך את המשיכה לפעולה ברורה</h1>
        <p>שלוש סקיצות אינטראקטיביות. לחץ על הפעולות כדי לראות את התנועה והתגובה.</p>
      </header>

      <div className="vs-showcase-grid">
        <Card className="vs-demo vs-demo-orbit vs-demo-orbit-pro" title="Orbit Pop // Command Center" hint="מערכת חיה שמחברת את כל שכבות Vatican למסלול אחד">
          <div className="vs-orbit-pro-stage">
            <div className="vs-orbit-pro-grid" aria-hidden="true" />
            <span className="vs-orbit-pro-label label-top">VATICAN LINK <i /></span>
            <span className="vs-orbit-pro-label label-bottom">LIVE SYNC / 03 NODES</span>
            <div className="vs-orbit-pro-core"><span className="core-halo" /><Icon name="sync" /><b>SYNC</b><small>מחובר</small></div>
            <span className="vs-orbit-pro-ring ring-one" /><span className="vs-orbit-pro-ring ring-two" /><span className="vs-orbit-pro-ring ring-three" />
            {SYNCS.map((item, index) => <span key={item.title} className={`vs-orbit-pro-node node-${index}${active === `orbit-${index}` ? ' is-done' : ''}`}><Icon name={item.icon} /><b>{item.title}</b><i /></span>)}
            <span className="vs-orbit-spark spark-one" /><span className="vs-orbit-spark spark-two" /><span className="vs-orbit-spark spark-three" />
          </div>
          <div className="vs-orbit-pro-readout"><span><b>98.6%</b><small>זמינות</small></span><span><b>03</b><small>ערוצים חיים</small></span><span><b>12s</b><small>סנכרון אחרון</small></span></div>
          <div className="vs-orbit-pro-actions">
            {SYNCS.map((item, index) => <button key={item.title} type="button" className={`vs-orbit-pro-action${active === `orbit-${index}` ? ' is-done' : ''}`} onClick={() => setActive(`orbit-${index}`)}><span className="action-icon"><Icon name={item.icon} /></span><span><b>{item.title}</b><small>{active === `orbit-${index}` ? 'המשיכה הושלמה בהצלחה' : item.copy}</small></span><Icon name={active === `orbit-${index}` ? 'check' : 'right'} /></button>)}
          </div>
        </Card>

        <Card className="vs-demo vs-demo-bubble" title="Bubble Garden" hint="כל סנכרון הוא בועה שנפתחת ומספרת מה קורה">
          <div className="vs-bubble-scene" aria-hidden="true"><span className="vs-bubble b1" /><span className="vs-bubble b2" /><span className="vs-bubble b3" /><span className="vs-bubble b4" /><span className="vs-bubble-cloud" /></div>
          <div className="vs-bubble-actions">
            {SYNCS.map((item, index) => <div key={item.title} className={`vs-bubble-action${active === `bubble-${index}` ? ' is-done' : ''}`}><Icon name={item.icon} /><strong>{item.title}</strong><small>{item.copy}</small><SyncAction label="להתחיל" icon="right" onClick={() => setActive(`bubble-${index}`)} /></div>)}
          </div>
        </Card>

        <Card className="vs-demo vs-demo-control" title="Control Room" hint="מסך אנרגטי שמציג סדר, קצב וסטטוס">
          <div className="vs-control-top"><span className="vs-live-dot" /> <b>מערכת מחוברת</b><span className="vs-pulse-lines" /></div>
          <div className="vs-control-stack">
            {SYNCS.map((item, index) => <div key={item.title} className={`vs-control-row${active === `control-${index}` ? ' is-done' : ''}`}><span className="vs-control-index">0{index + 1}</span><Icon name={item.icon} /><span className="vs-control-copy"><b>{item.title}</b><small>{item.copy}</small></span><span className="vs-control-meter"><i /></span><SyncAction label="סנכרן" onClick={() => setActive(`control-${index}`)} /></div>)}
          </div>
        </Card>

        <Card className="vs-demo vs-demo-postcard" title="Postcard Parade" hint="כל משיכה יוצאת למסע קטן משלה">
          <div className="vs-postcard-scene" aria-hidden="true">
            <span className="vs-postcard-sun" />
            <span className="vs-postcard-road" />
            <span className="vs-postcard-van"><Icon name="sync" /></span>
            <span className="vs-postcard-sticker sticker-a"><Icon name="building" /></span>
            <span className="vs-postcard-sticker sticker-b"><Icon name="users" /></span>
          </div>
          <div className="vs-demo-list">
            {SYNCS.map((item, index) => <div key={item.title} className={`vs-demo-row${active === `postcard-${index}` ? ' is-done' : ''}`}><span><b>{item.title}</b><small>{item.copy}</small></span><SyncAction label="שליחה" icon="right" onClick={() => setActive(`postcard-${index}`)} /></div>)}
          </div>
        </Card>

        <Card className="vs-demo vs-demo-pills" title="Pill Parade" hint="פעולות קצרות, צבעוניות וקלות לסריקה">
          <div className="vs-pill-cloud" aria-hidden="true"><span>SYNC</span><i /><i /><i /><b>VATICAN</b></div>
          <div className="vs-pill-actions">
            {SYNCS.map((item, index) => <button key={item.title} type="button" className={`vs-pill${active === `pills-${index}` ? ' is-done' : ''}`} onClick={() => setActive(`pills-${index}`)}><Icon name={item.icon} /><span><b>{item.title}</b><small>לחץ למשיכה</small></span><Icon name="right" /></button>)}
          </div>
        </Card>

        <Card className="vs-demo vs-demo-station" title="Station Hop" hint="תחנות קטנות שמתחברות למסלול אחד">
          <div className="vs-station-track" aria-hidden="true"><span className="vs-track-line" /><span className="vs-track-dot d1" /><span className="vs-track-dot d2" /><span className="vs-track-dot d3" /><span className="vs-track-train"><Icon name="sync" /></span></div>
          <div className="vs-station-list">
            {SYNCS.map((item, index) => <div key={item.title} className={`vs-station-row${active === `station-${index}` ? ' is-done' : ''}`}><span className="vs-station-badge">0{index + 1}</span><Icon name={item.icon} /><span><b>{item.title}</b><small>{item.copy}</small></span><SyncAction label="הפעל" icon="play" onClick={() => setActive(`station-${index}`)} /></div>)}
          </div>
        </Card>
      </div>
    </main>
  );
}
