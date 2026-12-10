'use client';
import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import SupportBot from '@/features/support/SupportBot';
import { TOPICS, QUESTIONS } from './knowledge';
import s from './support.module.css';
function BotAvatar({ large = false }) {
  return <span className={`${s.avatar}${large ? ` ${s.avatarLarge}` : ''}`} aria-hidden="true"><svg viewBox="0 0 64 64" fill="none"><path d="M32 14V8" stroke="#51405e" strokeWidth="2.5" /><circle cx="32" cy="7" r="3" fill="#dfbb79" stroke="#51405e" strokeWidth="1.5" /><rect x="10" y="16" width="44" height="35" rx="15" fill="#e7daef" stroke="#51405e" strokeWidth="2" /><rect x="15" y="22" width="34" height="22" rx="9" fill="#fff9e9" /><g className={s.eyes}><ellipse cx="25" cy="31" rx="2.7" ry="4" fill="#51405e" /><ellipse cx="40" cy="31" rx="2.7" ry="4" fill="#51405e" /></g><path d="M28 38q4 4 9 0" stroke="#51405e" strokeWidth="2" strokeLinecap="round" /><path d="M6 29v10m52-10v10M23 52l-3 5m24-5 3 5" stroke="#51405e" strokeWidth="3" strokeLinecap="round" /><circle cx="20" cy="37" r="3" fill="#e6b1a1" /><circle cx="45" cy="37" r="3" fill="#e6b1a1" /></svg></span>;
}


const PREVIEW_USER = { is_super_admin: true, capabilities: { 'sync.operate': true } };
export default function SupportDemo() {
 const [preview, setPreview] = useState(0);
 return <main className={s.page}>
    <header className={s.pageHeader}><a className={s.brand} href="/"><img src="/icons/srvonclick-loading.svg" width="33" height="33" alt="" />שירות בקליק<span>מעבדת התמיכה</span></a><span className={s.demoLabel}><i />הדגמה בלבד · ללא חיבור לבאק</span></header>
    <section className={s.hero}><div><span className={s.overline}>A LITTLE HELP GOES A LONG WAY.</span><h1>לא חייבים לדעת הכול.<br /><em>רק את מי לשאול.</em></h1><p>הכירו את קליקי, מדריך התמיכה הקטן של המערכת.<br />בוחרים שאלה, מקבלים תשובה ברורה וממשיכים הלאה.</p><button type="button" className={s.heroButton} onClick={() => setPreview((value) => value + 1)}><BotAvatar />בואו נדבר<Icon name="left" /></button><div className={s.capabilities}><span><Icon name="check" />תשובות מוכנות</span><span><Icon name="shield" />הכול בדפדפן</span><span><Icon name="layers" />מסלולי פתרון</span></div></div><div className={s.heroArt} aria-hidden="true"><span className={s.artRing} /><span className={s.artSpark}>✦</span><BotAvatar large /><span className={s.artBubble}>אפשר לעזור? <span>☺</span></span><span className={s.artBadge}><Icon name="check" />נמצא את הכיוון ביחד</span></div></section>
    <section className={s.helpSection} aria-labelledby="help-topics"><div className={s.sectionHeader}><h2 id="help-topics">על מה מדברים היום?</h2><span>{QUESTIONS.length} תשובות מוכנות · 6 נושאים</span></div><div className={s.cards}>{TOPICS.map((item) => <button key={item.id} type="button" onClick={() => setPreview((value) => value + 1)}><span className={s.cardIcon} style={{ background: item.color }}><Icon name={item.icon} /></span><b>{item.label}</b><p>{item.hint}</p><span className={s.cardLink}>לשאלות הנפוצות<Icon name="left" /></span></button>)}</div></section>
    <aside className={s.explanation}><Icon name="info" /><p><b>איך זה עובד בלי באק?</b> השאלות, התשובות והחיפוש נמצאים בקוד האתר. אין מפתח API, אין קריאה למודל ואין שליחת הודעות לשרת. המדריך מסביר פעולות, אבל לא קורא חשבונות ולא משנה נתונים.</p></aside>

<SupportBot key={preview} me={PREVIEW_USER} defaultOpen />
</main>;
}
