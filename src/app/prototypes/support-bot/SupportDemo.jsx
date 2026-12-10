'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { TOPICS, QUESTIONS, questionById, searchAnswers, supportSummary } from './knowledge';
import s from './support.module.css';

function BotAvatar({ large = false }) {
  return <span className={`${s.avatar}${large ? ` ${s.avatarLarge}` : ''}`} aria-hidden="true"><svg viewBox="0 0 64 64" fill="none"><path d="M32 14V8" stroke="#51405e" strokeWidth="2.5" /><circle cx="32" cy="7" r="3" fill="#dfbb79" stroke="#51405e" strokeWidth="1.5" /><rect x="10" y="16" width="44" height="35" rx="15" fill="#e7daef" stroke="#51405e" strokeWidth="2" /><rect x="15" y="22" width="34" height="22" rx="9" fill="#fff9e9" /><g className={s.eyes}><ellipse cx="25" cy="31" rx="2.7" ry="4" fill="#51405e" /><ellipse cx="40" cy="31" rx="2.7" ry="4" fill="#51405e" /></g><path d="M28 38q4 4 9 0" stroke="#51405e" strokeWidth="2" strokeLinecap="round" /><path d="M6 29v10m52-10v10M23 52l-3 5m24-5 3 5" stroke="#51405e" strokeWidth="3" strokeLinecap="round" /><circle cx="20" cy="37" r="3" fill="#e6b1a1" /><circle cx="45" cy="37" r="3" fill="#e6b1a1" /></svg></span>;
}

const WELCOME = { kind: 'welcome' };

export default function SupportDemo() {
  const [open, setOpen] = useState(true);
  const [messages, setMessages] = useState([WELCOME]);
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const scroll = useRef(null), launcher = useRef(null), input = useRef(null);
  const titleId = useId();

  useEffect(() => {
    if (open && scroll.current) scroll.current.scrollTo({ top: scroll.current.scrollHeight, behavior: 'instant' });
  }, [messages, open]);

  function close() { setOpen(false); requestAnimationFrame(() => launcher.current?.focus({ preventScroll: true })); }
  function append(user, reply) { setMessages((previous) => [...previous, { kind: 'user', text: user }, reply]); setOpen(true); setCopied(false); setCopyFailed(false); }
  function topic(id) { const item = TOPICS.find((entry) => entry.id === id); append(item.label, { kind: 'topic', topic: id }); }
  function answer(id) { const item = questionById(id); if (item) append(item.title, { kind: 'answer', question: id }); }
  function home() { append('יש לי שאלה בנושא אחר', WELCOME); }
  function search(event) {
    event.preventDefault();
    const text = query.trim();
    if (!text) return;
    append(text, { kind: 'search', results: searchAnswers(text).map((item) => item.id) });
    setQuery('');
  }
  async function copySummary(question) {
    try { await navigator.clipboard.writeText(supportSummary(question)); setCopied(true); setCopyFailed(false); }
    catch { setCopyFailed(true); }
  }
  function feedback(question, resolved) {
    append(resolved ? 'כן, זה עזר לי' : 'זה עדיין לא הסתדר', { kind: resolved ? 'resolved' : 'handoff', question });
  }

  function choices(items) {
    return <div className={s.choices}>{items.map((item) => <button type="button" key={item.id} onClick={() => answer(item.id)}>{item.title}<Icon name="left" /></button>)}</div>;
  }

  function reply(message, isLast) {
    const question = questionById(message.question);
    if (message.kind === 'welcome') return <><b>היי, אני קליק 👋</b><p>כאן כדי לעזור לעשות סדר. באיזה נושא אפשר לעזור לך?</p>{isLast && <div className={s.topicChoices}>{TOPICS.map((item) => <button type="button" key={item.id} onClick={() => topic(item.id)}><Icon name={item.icon} />{item.label}</button>)}</div>}<small className={s.subtle}>אני מדריך עם תשובות מוכנות, לא AI ולא נציג אנושי.</small></>;
    if (message.kind === 'topic') return <><b>{TOPICS.find((item) => item.id === message.topic).label}</b><p>איזו מהשאלות מתארת את מה שקרה?</p>{isLast && choices(QUESTIONS.filter((item) => item.topic === message.topic))}</>;
    if (message.kind === 'search') return <><b>{message.results.length ? 'אלה התשובות שמצאתי במדריך:' : 'לא מצאתי תשובה מוכנה שמתאימה לחיפוש הזה.'}</b><p>{message.results.length ? 'בחרו את השאלה הכי קרובה לבעיה שלכם.' : 'אפשר לנסות מילים קצרות יותר, כמו ״הרשאות״ או ״חיבור״, או לבחור נושא מהרשימה.'}</p>{isLast && choices(message.results.map(questionById))}<button className={s.textButton} type="button" onClick={home}>לכל הנושאים<Icon name="layers" /></button></>;
    if (message.kind === 'answer') return <><span className={s.answerTag}><Icon name="file" />מתוך מדריך העזרה</span><b>{question.title}</b><p>{question.answer}</p><ol className={s.steps}>{question.steps.map((step) => <li key={step}>{step}</li>)}</ol>{question.note && <div className={s.answerNote}><Icon name="info" /><span>{question.note}</span></div>}{isLast && <><div className={s.feedback}><span>זה עזר לפתור את הבעיה?</span><div><button type="button" onClick={() => feedback(question.id, true)}><Icon name="check" />כן, תודה</button><button type="button" onClick={() => feedback(question.id, false)}>עדיין לא</button></div></div>{question.related?.length > 0 && <details className={s.related}><summary>אולי גם זה רלוונטי</summary>{choices(question.related.map(questionById))}</details>}</>}</>;
    if (message.kind === 'resolved') return <><span className={s.successIcon}><Icon name="check" /></span><b>יופי, שמח שהצלחנו לעשות סדר.</b><p>אם יש עוד משהו, אני כאן.</p><button type="button" className={s.textButton} onClick={home}>יש לי שאלה נוספת<Icon name="left" /></button></>;
    if (message.kind === 'handoff') return <><b>נראה שכדאי לערב תמיכה.</b><p>פנו למפקד המחנה או למנהל המערכת עם המסך, הודעת השגיאה ומספר הקריאה, אם יש. אפשר להעתיק סיכום של שלבי הבדיקה שהצעתי.</p><button type="button" className={s.copyButton} onClick={() => copySummary(question)}><Icon name={copied ? 'check' : 'file'} />{copied ? 'הסיכום הועתק' : 'העתקת סיכום לתמיכה'}</button><small className={s.subtle}>לא נפתחה פנייה ולא נשלח מידע לאף גורם.</small>{copyFailed && <textarea className={s.summary} readOnly aria-label="סיכום להעתקה ידנית" value={supportSummary(question)} onFocus={(event) => event.target.select()} />}<button type="button" className={s.textButton} onClick={home}>בחירת נושא אחר<Icon name="left" /></button></>;
    return null;
  }

  return <main className={s.page}>
    <header className={s.pageHeader}><a className={s.brand} href="/"><img src="/icons/srvonclick-loading.svg" width="33" height="33" alt="" />שירות בקליק<span>מעבדת התמיכה</span></a><span className={s.demoLabel}><i />הדגמה בלבד · ללא חיבור לבאק</span></header>
    <section className={s.hero}><div><span className={s.overline}>A LITTLE HELP GOES A LONG WAY.</span><h1>לא חייבים לדעת הכול.<br /><em>רק את מי לשאול.</em></h1><p>הכירו את קליק, מדריך התמיכה הקטן של המערכת.<br />בוחרים שאלה, מקבלים תשובה ברורה וממשיכים הלאה.</p><button type="button" className={s.heroButton} onClick={() => { setOpen(true); input.current?.focus(); }}><BotAvatar />בואו נדבר<Icon name="left" /></button><div className={s.capabilities}><span><Icon name="check" />תשובות מוכנות</span><span><Icon name="shield" />הכול בדפדפן</span><span><Icon name="layers" />מסלולי פתרון</span></div></div><div className={s.heroArt} aria-hidden="true"><span className={s.artRing} /><span className={s.artSpark}>✦</span><BotAvatar large /><span className={s.artBubble}>אפשר לעזור? <span>☺</span></span><span className={s.artBadge}><Icon name="check" />נמצא את הכיוון ביחד</span></div></section>
    <section className={s.helpSection} aria-labelledby="help-topics"><div className={s.sectionHeader}><h2 id="help-topics">על מה מדברים היום?</h2><span>{QUESTIONS.length} תשובות מוכנות · 6 נושאים</span></div><div className={s.cards}>{TOPICS.map((item) => <button key={item.id} type="button" onClick={() => topic(item.id)}><span className={s.cardIcon} style={{ background: item.color }}><Icon name={item.icon} /></span><b>{item.label}</b><p>{item.hint}</p><span className={s.cardLink}>לשאלות הנפוצות<Icon name="left" /></span></button>)}</div></section>
    <aside className={s.explanation}><Icon name="info" /><p><b>איך זה עובד בלי באק?</b> השאלות, התשובות והחיפוש נמצאים בקוד האתר. אין מפתח API, אין קריאה למודל ואין שליחת הודעות לשרת. המדריך מסביר פעולות, אבל לא קורא חשבונות ולא משנה נתונים.</p></aside>

    {open && <section className={s.chat} role="dialog" aria-modal="false" aria-labelledby={titleId} onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); close(); } }}>
      <header className={s.chatHeader}><BotAvatar /><div><h2 id={titleId}>קליק כאן לעזור</h2><span>מדריך תמיכה · תשובות מוכנות</span></div><button type="button" title="שיחה חדשה" aria-label="התחלת שיחה חדשה" onClick={() => { setMessages([WELCOME]); setQuery(''); setCopied(false); setCopyFailed(false); }}><Icon name="sync" /></button><button type="button" aria-label="סגירת העוזר" onClick={close}><Icon name="x" /></button></header>
      <div className={s.chatNotice}><Icon name="shield" />בלי AI. בלי שליחת מידע. רק עזרה ברורה.</div>
      <div ref={scroll} className={s.transcript} role="log" aria-label="שיחת התמיכה" aria-live="polite" aria-relevant="additions">{messages.map((message, i) => message.kind === 'user' ? <div key={i} className={s.userMessage}>{message.text}</div> : <div key={i} className={s.botRow}><span className={s.miniAvatar}><BotAvatar /></span><div className={s.botMessage}>{reply(message, i === messages.length - 1)}</div></div>)}</div>
      <form className={s.search} onSubmit={search}><Icon name="search" /><input ref={input} aria-label="חיפוש בתשובות המוכנות" placeholder="חפשו שאלה: הרשאות, קריאה, חיבור..." value={query} maxLength={180} onChange={(event) => setQuery(event.target.value)} /><button type="submit" disabled={!query.trim()} aria-label="חיפוש תשובה"><Icon name="left" /></button></form>
      <footer className={s.chatFooter}><span>השיחה נשארת בלשונית הזו בלבד.</span><button type="button" onClick={home}>כל הנושאים<Icon name="layers" /></button></footer>
    </section>}
    <button ref={launcher} className={s.launcher} type="button" aria-label={open ? 'סגירת עוזר התמיכה' : 'פתיחת עוזר התמיכה'} aria-expanded={open} onClick={() => open ? close() : setOpen(true)}>{open ? <Icon name="down" /> : <BotAvatar />}<span>{open ? 'מזעור' : 'צריכים עזרה?'}</span>{!open && <i />}</button>
  </main>;
}
