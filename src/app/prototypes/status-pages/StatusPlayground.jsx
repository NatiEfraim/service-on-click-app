'use client';

import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import styles from './playground.module.css';
import StoryScenes from '@/components/ui/status/StoryScenes';

const VARIANTS = [
  { id: 'story', number: '01', name: 'סיפור קטן', short: 'איור עם אישיות', description: 'איור חי, צבעים רכים ותחושה אנושית. דמויות שזזות, ממצמצות ומגיבות למגע.', stamp: 'LITTLE STORIES' },
  { id: 'pop', number: '02', name: 'בועות של אופי', short: 'גדול, קופצני וצבעוני', description: 'מספרים שהופכים לדמויות, צבעוניות מודגשת ובועות עם קפיצה קטנה משלהן.', stamp: 'BUBBLE CLUB' },
  { id: 'world', number: '03', name: 'עולם קטן', short: 'הרפתקה מאוירת', description: 'עולם שלם בתוך איור: דלת בגינה, אי צף וסדנת תיקונים. פרטים קטנים ותנועות שאפשר לגלות.', stamp: 'TINY WORLDS', fresh: true },
  { id: 'friends', number: '04', name: 'חברים בדרך', short: 'אף פעם לא לבד', description: 'צוות קטן עם לב גדול: עמדת קבלה, מסע חיפוש והפסקת תה. סצנות עשירות, חמימות וקצת שובבות.', stamp: 'LITTLE HELPERS', fresh: true },
];

const STORY_COPY = {
  world: {
    403: { title: 'מאחורי הדלת מחכה עולם שלם.', eyebrow: 'צריך רק את המפתח המתאים', caption: 'דפיקה קטנה. הרשאה נכונה. והדלת נפתחת.', tag: 'הגינה הסודית', detail: 'המפתח בידיים הנכונות', hint: 'לחצו על האיור · הציצו מעבר לדלת' },
    404: { title: 'העמוד קצת הרחיק לכת.', eyebrow: 'בין כאן לאי־שם', caption: 'יש עוד המון דרכים טובות להגיע הביתה.', tag: 'האי של העמודים האבודים', detail: 'יש דרך חזרה', hint: 'לחצו על האיור · יוצאים לסיבוב מעל האי' },
    500: { title: 'פלונטר קטן. ארגז כלים גדול.', eyebrow: 'לפעמים גם לשרת צריך לעזור', caption: 'קצת סבלנות, מפתח ברגים וחבר טוב.', tag: 'סדנת התיקונים', detail: 'אפשר לנסות שוב בעוד רגע', hint: 'לחצו על האיור · העירו את הסדנה' },
  },
  friends: {
    403: { title: 'רגע, יש לך כרטיס כניסה?', eyebrow: 'ברוכים הבאים. כמעט.', caption: 'החיוך עלינו. ההרשאה אצל מנהל המערכת.', tag: 'קבלה עם חיוך', detail: 'החבר הקטן שומר על הכניסה', hint: 'לחצו על האיור · אמרו שלום לשומר' },
    404: { title: 'איבדנו עמוד. מצאנו צוות חיפוש.', eyebrow: 'אפילו הגדולים לפעמים הולכים לאיבוד', caption: 'זכוכית מגדלת, חבר קטן, וכבר פחות לבד.', tag: 'בלשים בקליק', detail: 'מחפשים כיוון חדש', hint: 'לחצו על האיור · תנו לבלשים רמז' },
    500: { title: 'השרת לוקח נשימה קטנה.', eyebrow: 'גם למחשבים מגיע רגע', caption: 'לגימה קטנה, נשימה עמוקה, ועוד ניסיון.', tag: 'הפסקה קטנה בדרך', detail: 'כשהעניינים מסתבכים, מתחילים שוב', hint: 'לחצו על האיור · שימו מים לקפה' },
  },
};

const CONTENT = {
  403: {
    label: 'אין הרשאה', eyebrow: 'רק עוד מפתח קטן', title: 'הדלת הזאת צריכה הרשאה.',
    altTitle: 'יש דלתות שצריכות מפתח.',
    description: 'הגעת למקום הנכון, אבל התפקיד שלך עדיין לא מאפשר להיכנס למסך הזה.',
    tip: 'לקבלת גישה, פנו למפקד המחנה או למנהל המערכת.',
    icon: 'shield', chip: 'הכניסה לבעלי הרשאה', action: 'למי פונים לקבלת גישה?',
    feedback: 'מפקד המחנה או מנהל המערכת יכולים לבדוק את התפקיד וההרשאות שהוגדרו לך.',
    doodle: 'יש מקום לכולם. רק עם המפתח הנכון.',
  },
  404: {
    label: 'העמוד לא נמצא', eyebrow: 'פנייה קטנה בדרך', title: 'נראה שהעמוד יצא לטיול.',
    altTitle: 'אופס. לקחנו פנייה לא נכונה.',
    description: 'הכתובת הזאת לא מובילה למסך מוכר. אולי הקישור השתנה, ואולי נפלה טעות קטנה בדרך.',
    tip: 'המסך הראשי הוא תמיד נקודת התחלה טובה.',
    icon: 'search', chip: 'יצאנו לחפש את העמוד', action: 'לבדוק את הכתובת',
    feedback: 'כתובת לדוגמה: /requests/old-link — כדאי לבדוק שאין טעות בהקלדה או לפתוח קישור עדכני.',
    doodle: 'לא כל מי שהלך לאיבוד, באמת אבוד.',
  },
  500: {
    label: 'תקלה זמנית', eyebrow: 'רגע קטן להתאפס', title: 'גם לשרת יש רגעים כאלה.',
    altTitle: 'נתקלנו בפלונטר קטן.',
    description: 'משהו השתבש בצד שלנו ולא הצלחנו להציג את המסך. אפשר לנסות שוב בעוד רגע.',
    tip: 'אם התקלה נמשכת, פנו למנהל המערכת.',
    icon: 'sync', chip: 'תקלה זמנית בשרת', action: 'לנסות שוב',
    feedback: 'זו הדגמה של ניסיון חוזר בלבד. בדף האמיתי הכפתור יטען מחדש את הפעולה שנכשלה.',
    doodle: 'עוד נשימה. עוד ניסיון. ממשיכים.',
  },
};

function Face({ x, y, smile = false }) {
  return <g transform={`translate(${x} ${y})`}>
    <g className={styles.eyes}><ellipse cx="-13" rx="3.5" ry="6" /><ellipse cx="13" rx="3.5" ry="6" /></g>
    <path d={smile ? 'M-9 15Q0 24 9 15' : 'M-7 19Q0 14 7 19'} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    <ellipse cx="-24" cy="10" rx="8" ry="4" fill="#e99ba1" opacity=".65" /><ellipse cx="24" cy="10" rx="8" ry="4" fill="#e99ba1" opacity=".65" />
  </g>;
}

function Spark({ x, y, size = 12 }) {
  return <path className={styles.spark} d={`M${x} ${y - size}Q${x} ${y} ${x + size} ${y}Q${x} ${y} ${x} ${y + size}Q${x} ${y} ${x - size} ${y}Q${x} ${y} ${x} ${y - size}`} fill="currentColor" />;
}

function Illustration({ code }) {
  return <svg viewBox="0 0 460 370" className={styles.illustration} aria-hidden="true" fill="none">
    <ellipse cx="230" cy="323" rx="133" ry="13" fill="#3d314a18" className={styles.shadow} />
    <circle cx="225" cy="177" r="134" fill="var(--scene-soft)" />
    <circle cx="82" cy="117" r="14" fill="var(--scene-mid)" className={styles.orbit} />
    <circle cx="375" cy="252" r="8" fill="#e7bc67" className={styles.orbitSlow} />
    <g style={{ color: 'var(--scene-strong)' }}><Spark x={350} y={91} /><Spark x={103} y={266} size={8} /><Spark x={307} y={306} size={6} /></g>
    {code === 403 && <>
      <g className={styles.float}>
        <rect x="139" y="91" width="171" height="217" rx="76" fill="#fffaf0" stroke="currentColor" strokeWidth="3" />
        <rect x="152" y="104" width="145" height="192" rx="65" fill="#e7d7bd" />
        <path d="M176 212V162a48 48 0 0 1 96 0v50" stroke="currentColor" strokeWidth="14" />
        <path d="M176 212V162a48 48 0 0 1 96 0v50" stroke="#f8e9ca" strokeWidth="8" />
        <rect x="165" y="184" width="118" height="102" rx="31" fill="#edb76b" stroke="currentColor" strokeWidth="3" />
        <path d="M179 202h84" stroke="#fff4cf" strokeWidth="5" strokeLinecap="round" />
        <g fill="currentColor"><Face x={224} y={226} smile /></g>
        <path d="M188 286l-9 22m82-22 10 22" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
      </g>
      <g transform="translate(310 215)"><g className={styles.key}>
        <circle r="24" fill="#d3c5ee" stroke="currentColor" strokeWidth="3" /><circle r="9" stroke="currentColor" strokeWidth="3" />
        <path d="M17 17l42 42m-9-9 9-9m-20-2 9-9" stroke="currentColor" strokeWidth="11" strokeLinecap="round" />
        <path d="M17 17l42 42m-9-9 9-9m-20-2 9-9" stroke="#d3c5ee" strokeWidth="6" strokeLinecap="round" />
      </g></g>
    </>}
    {code === 404 && <>
      <path d="M75 307c85 0 59-70 130-70s61 70 161 70" stroke="currentColor" opacity=".3" strokeWidth="3" strokeDasharray="5 9" />
      <g className={styles.float}>
        <path d="M147 115q0-21 22-21h99l44 44v145q0 22-22 22H169q-22 0-22-22z" fill="#fffdf8" stroke="currentColor" strokeWidth="3" />
        <path d="M268 94v27q0 17 17 17h27" fill="#c8e2da" stroke="currentColor" strokeWidth="3" />
        <path d="M169 123h48m-48 13h29" stroke="#c8e2da" strokeWidth="6" strokeLinecap="round" />
        <g fill="currentColor"><Face x={222} y={205} /></g>
        <path d="M170 283h30m15 0h14m15 0h30" stroke="#c8e2da" strokeWidth="5" strokeLinecap="round" />
        <path d="M147 239l-27 13m192-13 23 12" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
      </g>
      <g className={styles.magnifier}>
        <path d="M300 209l38 41" stroke="currentColor" strokeWidth="16" strokeLinecap="round" />
        <path d="M300 209l38 41" stroke="#e7b976" strokeWidth="10" strokeLinecap="round" />
        <circle cx="277" cy="179" r="44" fill="#d9e8f2" fillOpacity=".8" stroke="currentColor" strokeWidth="4" />
        <path d="M253 165q7-15 21-15" stroke="white" strokeWidth="6" strokeLinecap="round" />
        <text x="277" y="192" fill="currentColor" stroke="none" textAnchor="middle" fontSize="38" fontWeight="700">?</text>
      </g>
    </>}
    {code === 500 && <>
      <g className={styles.float}>
        <rect x="142" y="106" width="176" height="191" rx="38" fill="#fffaf7" stroke="currentColor" strokeWidth="3" />
        {[125, 178, 231].map((y, i) => <g key={y}>
          <rect x="157" y={y} width="146" height="48" rx="15" fill={i === 1 ? '#efbaab' : '#efe5de'} />
          <circle className={styles.led} cx="283" cy={y + 24} r="5" fill={i === 1 ? '#bc5d53' : '#3e8372'} style={{ animationDelay: `${i * .5}s` }} />
          {i !== 1 && <path d={`M172 ${y + 21}h31m-31 8h19`} stroke="currentColor" opacity=".3" strokeWidth="3" strokeLinecap="round" />}
        </g>)}
        <g fill="currentColor"><Face x={220} y={191} /></g>
        <path d="M166 298l-7 12m133-12 7 12" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
      </g>
      <g className={styles.plug}>
        <path d="M115 179C77 179 85 246 111 261" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
        <rect x="92" y="145" width="41" height="38" rx="10" fill="#c9bee0" stroke="currentColor" strokeWidth="3" />
        <path d="M102 145v-14m21 14v-14" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
      </g>
      <path className={styles.spark} d="M328 146l13-12m-9 28h17m-29-27 2-17" stroke="#d4a348" strokeWidth="4" strokeLinecap="round" />
    </>}
    <g fill="currentColor" opacity=".4"><circle cx="108" cy="193" r="2" /><circle cx="345" cy="292" r="3" /><circle cx="305" cy="57" r="2" /></g>
  </svg>;
}

function BubbleNumbers({ code }) {
  return <div className={styles.numbers} dir="ltr" aria-hidden="true">
    {String(code).split('').map((digit, i) => <div className={styles.numberWrap} key={i} style={{ '--i': i }}>
      <div className={styles.number}>{digit}<span className={styles.numberEyes}><i /><i /></span></div>
      <span className={styles.numberShadow} />
    </div>)}
    <span className={styles.sticker}><Icon name={CONTENT[code].icon} /></span>
    <span className={styles.tinyStar}>✦</span><span className={styles.tinyRing} />
  </div>;
}

export default function StatusPlayground() {
  const [code, setCode] = useState(403);
  const [variant, setVariant] = useState('story');
  const [replay, setReplay] = useState(0);
  const [paused, setPaused] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [message, setMessage] = useState('');
  const [playing, setPlaying] = useState(false);
  const data = CONTENT[code];
  const selectedVariant = VARIANTS.find((item) => item.id === variant);
  const storyCopy = STORY_COPY[variant]?.[code];

  function choose(nextCode, nextVariant = variant) {
    setCode(nextCode);
    setVariant(nextVariant);
    setMessage('');
    setPlaying(false);
  }

  function demoAction() {
    setMessage(data.feedback);
    setPlaying((value) => !value);
  }

  return <main className={styles.lab}>
    <header className={styles.header}>
      <a className={styles.brand} href="/"><img src="/icons/srvonclick-loading.svg" width="32" height="32" alt="" />שירות בקליק<span>מעבדת עיצוב</span></a>
      <span className={styles.previewTag}><i />תצוגה בלבד · הדפים הקיימים לא השתנו</span>
    </header>

    <section className={styles.intro} aria-labelledby="lab-title">
      <div><span className={styles.overline}>A LITTLE OOPS. A LOT OF PERSONALITY.</span><h1 id="lab-title">גם כשמשהו משתבש,<br /><em>אפשר להעלות חיוך.</em></h1></div>
      <p>אותה מערכת, קצת יותר אופי.<br />עוד שני עולמות חדשים בהשראת ״סיפור קטן״.<br /><b>בחרו קוד, החליפו סגנון ושחקו קצת.</b></p>
    </section>

    <div className={styles.controls}>
      <div className={styles.codePicker} aria-label="קוד שגיאה">{Object.entries(CONTENT).map(([value, item]) => <button key={value} type="button" aria-pressed={code === Number(value)} onClick={() => choose(Number(value))}><b>{value}</b><span>{item.label}</span></button>)}</div>
      <div className={styles.tools}>
        <button type="button" onClick={() => setReplay(replay + 1)} aria-label="ניגון האנימציה מחדש" title="ניגון מחדש"><Icon name="sync" /></button>
        <button type="button" aria-pressed={paused} onClick={() => setPaused(!paused)} title={paused ? 'הפעלת תנועה' : 'השהיית תנועה'} aria-label={paused ? 'הפעלת תנועה' : 'השהיית תנועה'}>{paused ? '▶' : 'Ⅱ'}</button>
        <button type="button" aria-pressed={mobile} onClick={() => setMobile(!mobile)} title="תצוגת טלפון" aria-label="תצוגת טלפון"><Icon name="phone" /></button>
      </div>
    </div>

    <div className={styles.variantBar}>
      <div className={styles.variantPicker} aria-label="סגנון עיצוב">
        {VARIANTS.map((item) => <button key={item.id} type="button" aria-pressed={variant === item.id} onClick={() => choose(code, item.id)}><span>{item.number}</span>{item.name}<small>{item.short}</small>{item.fresh && <i className={styles.newTag}>חדש</i>}</button>)}
      </div>
      <span className={styles.tryHint}>✧ {storyCopy?.hint || 'העבירו עכבר על האיור. לחצו לגלות עוד.'}</span>
    </div>

    <div className={`${styles.viewport} ${mobile ? styles.mobile : ''}`} data-paused={paused || undefined} data-code={code}>
      <div className={styles.browserBar}><span className={styles.browserDots}><i /><i /><i /></span><span dir="ltr">service-on-click / {code}</span><span className={styles.browserLabel}>תצוגה מקדימה</span></div>
      <section key={`${code}-${variant}-${replay}`} className={`${styles.canvas} ${styles[variant]}`} aria-label={`דוגמת ${code} — ${selectedVariant.name}`}>
        <div className={styles.sceneBrand}><img src="/icons/srvonclick-loading.svg" width="25" height="25" alt="" />שירות בקליק<span>כאן כדי לעזור.</span></div>
        {storyCopy && <div className={styles.chapter}><span dir="ltr">{selectedVariant.stamp} / {code}</span><span><i />{storyCopy.tag}</span></div>}
        <div className={styles.sceneLayout}>
          <div className={styles.copy}>
            <span className={styles.eyebrow}><span />{storyCopy?.eyebrow || data.eyebrow}</span>
            <span className={styles.errorCode} dir="ltr">ERROR / {code}</span>
            <h2>{storyCopy?.title || (variant === 'story' ? data.title : data.altTitle)}</h2>
            <p className={styles.description}>{data.description}</p>
            <div className={styles.context}><Icon name={data.icon} /><div><b>{storyCopy?.detail || (code === 403 ? 'ההרשאה היא לפי התפקיד שלך' : code === 404 ? 'לפעמים כל מה שצריך הוא קישור חדש' : 'אפשר לתת לזה עוד ניסיון')}</b><p>{data.tip}</p></div></div>
            <div className={styles.actions}><button type="button" className={styles.primary} onClick={() => setMessage('בתצוגה המקדימה נשארים כאן. בדף האמיתי הכפתור יחזיר למסך הראשי.')}><Icon name="home" />חזרה למסך הראשי<Icon name="left" /></button><button type="button" className={styles.secondary} onClick={demoAction}><Icon name={data.icon} />{data.action}</button></div>
            <p className={styles.message} role="status">{message || 'זו רק עצירה קטנה בדרך. ממשיכים מכאן ביחד.'}</p>
          </div>
          <div className={styles.artColumn}>
            <button type="button" className={styles.artButton} data-playing={playing || undefined} onClick={() => setPlaying(!playing)} aria-label="הפעלת אינטראקציה באיור" aria-pressed={playing}>
              {storyCopy ? <StoryScenes code={code} variant={variant} /> : variant === 'story' ? <Illustration code={code} /> : <BubbleNumbers code={code} />}
              <span className={styles.artBadge}><span />{data.chip}<Icon name={data.icon} /></span>
            </button>
            <span className={styles.doodle}>{storyCopy?.caption || data.doodle}<svg viewBox="0 0 60 25" aria-hidden="true"><path d="M3 8q20 20 49 0m-8-1 10-2-3 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></span>
            {storyCopy && <span className={styles.sceneHint}>{storyCopy.hint}</span>}
          </div>
        </div>
        <div className={styles.sceneFoot}><span>שירות בקליק. גם ברגעים הקטנים.</span><span dir="ltr">{code} · {selectedVariant.stamp}</span></div>
        <span className={styles.decorCircle} aria-hidden="true" /><span className={styles.decorDots} aria-hidden="true">···<br />···<br />···</span>
      </section>
    </div>

    <footer className={styles.labFoot}><span><b>{selectedVariant.number} / {selectedVariant.name}</b>{selectedVariant.description}</span><span>3 דפים × 4 סגנונות<span className={styles.six}>12</span></span></footer>
  </main>;
}
