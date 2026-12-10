'use client';

import { useLayoutEffect, useId, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { supportKnowledge, supportSummary } from './knowledge';
import s from './support.module.css';

function BotAvatar({ large = false }) {
  return <span className={`${s.avatar}${large ? ` ${s.avatarLarge}` : ''}`} aria-hidden="true"><svg viewBox="0 0 64 64" fill="none"><path d="M32 14V8" stroke="#51405e" strokeWidth="2.5" /><circle cx="32" cy="7" r="3" fill="#dfbb79" stroke="#51405e" strokeWidth="1.5" /><rect x="10" y="16" width="44" height="35" rx="15" fill="#e7daef" stroke="#51405e" strokeWidth="2" /><rect x="15" y="22" width="34" height="22" rx="9" fill="#fff9e9" /><g className={s.eyes}><ellipse cx="25" cy="31" rx="2.7" ry="4" fill="#51405e" /><ellipse cx="40" cy="31" rx="2.7" ry="4" fill="#51405e" /></g><path d="M28 38q4 4 9 0" stroke="#51405e" strokeWidth="2" strokeLinecap="round" /><path d="M6 29v10m52-10v10M23 52l-3 5m24-5 3 5" stroke="#51405e" strokeWidth="3" strokeLinecap="round" /><circle cx="20" cy="37" r="3" fill="#e6b1a1" /><circle cx="45" cy="37" r="3" fill="#e6b1a1" /></svg></span>;
}

function GreetingAvatar() {
  const root = useRef(null);
  const animations = useRef([]);
  useLayoutEffect(() => () => animations.current.forEach((animation) => animation.cancel()), []);
  function greet() {
    // Repeated presses keep the current greeting flowing instead of snapping back.
    if (animations.current.some((animation) => animation.playState === 'running')) return;
    animations.current.forEach((animation) => animation.cancel());
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const node = root.current;
    const styles = getComputedStyle(node);
    const out = styles.getPropertyValue('--ease-out').trim() || 'cubic-bezier(0.23, 1, 0.32, 1)';
    const flowing = styles.getPropertyValue('--ease-in-out').trim() || 'cubic-bezier(0.77, 0, 0.175, 1)';
    animations.current = [
      node.querySelector('[data-greeting-body]').animate([
        { transform: 'translate(0, 0) rotate(0deg)', easing: out },
        { transform: 'translate(-1px, -12px) rotate(-2deg)', offset: .18, easing: flowing },
        { transform: 'translate(0, -13px) rotate(1deg)', offset: .4, easing: flowing },
        { transform: 'translate(-1px, -12px) rotate(-1deg)', offset: .64, easing: flowing },
        { transform: 'translate(0, -12px) rotate(0deg)', offset: .8, easing: flowing },
        { transform: 'translate(0, 0) rotate(0deg)' },
      ], { duration: 3200, easing: 'linear' }),
      node.querySelector('[data-greeting-hand]').animate([
        { opacity: 0, transform: 'translateY(17px) rotate(-45deg)' },
        { opacity: 0, transform: 'translateY(17px) rotate(-45deg)', offset: .14, easing: out },
        { opacity: 1, transform: 'translateY(0) rotate(-18deg)', offset: .28, easing: flowing },
        { opacity: 1, transform: 'translateY(0) rotate(22deg)', offset: .4, easing: flowing },
        { opacity: 1, transform: 'translateY(0) rotate(-18deg)', offset: .52, easing: flowing },
        { opacity: 1, transform: 'translateY(0) rotate(22deg)', offset: .64, easing: flowing },
        { opacity: 1, transform: 'translateY(0) rotate(-12deg)', offset: .76, easing: flowing },
        { opacity: 0, transform: 'translateY(17px) rotate(-45deg)', offset: .9 },
        { opacity: 0, transform: 'translateY(17px) rotate(-45deg)' },
      ], { duration: 3200, easing: 'linear' }),
    ];
  }
  return <button ref={root} type="button" className={s.greetingAvatar} onClick={greet} aria-label="קליקי מנופף לשלום"><span className={s.avatarWindow}><span data-greeting-body className={s.greetingBody}><BotAvatar /><svg data-greeting-hand className={s.greetingHand} viewBox="0 0 26 34" fill="none" aria-hidden="true"><path d="M10 30 5 20Q3 16 6 15L10 19 8 6Q8 3 11 4L14 15 14 3Q15 0 17 3L18 15 21 7Q23 5 24 8L22 23Q21 30 16 31Z" fill="#e7daef" stroke="#51405e" strokeWidth="1.6" strokeLinejoin="round" /></svg></span></span></button>;
}

function Crossfade({ active, before, after, className = '' }) {
  return <span className={s.crossfade + ' ' + className} aria-hidden="true"><span data-visible={!active}>{before}</span><span data-visible={active}>{after}</span></span>;
}

function RelatedQuestions({ children }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return <div className={s.related}><button type="button" className={s.textButton} aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded((value) => !value)}>אולי גם זה רלוונטי<Icon name={expanded ? 'up' : 'down'} /></button><div id={id} className={s.relatedContent} data-expanded={expanded} inert={!expanded}><div>{children}</div></div></div>;
}

const WELCOME = { kind: 'welcome' };

function SupportConversation({ knowledge, defaultOpen }) {
  const { topics: TOPICS, questions: QUESTIONS, questionById, search: searchAnswers } = knowledge;
  const [open, setOpen] = useState(defaultOpen);
  const [messages, setMessages] = useState([WELCOME]);
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const scroll = useRef(null), launcher = useRef(null), input = useRef(null);
  const titleId = useId();
  const motion = useRef(null);

  useLayoutEffect(() => {
    const node = scroll.current;
    if (!node) return;
    const last = node.lastElementChild;
    // Keep the beginning of long answers visible, rather than jumping to their end.
    node.scrollTop = last ? Math.max(0, last.offsetTop - node.offsetTop - 16) : 0;
    motion.current?.cancel();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const easing = getComputedStyle(node).getPropertyValue('--ease-out').trim() || 'cubic-bezier(0.23, 1, 0.32, 1)';
    motion.current = last?.animate([{ opacity: 0, transform: reduced ? 'none' : 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: reduced ? 80 : 220, easing });
    return () => motion.current?.cancel();
  }, [messages]);

  function close() { setOpen(false); launcher.current?.focus({ preventScroll: true }); }
  function append(user, reply) { setMessages((previous) => [...previous, { kind: 'user', text: user }, reply]); setOpen(true); setCopied(false); setCopyFailed(false); }
  function reset() { setMessages([{ ...WELCOME }]); setQuery(''); setCopied(false); setCopyFailed(false); }

  function topic(id) { const item = TOPICS.find((entry) => entry.id === id); if (!item) return; append(item.label, { kind: 'topic', topic: id }); }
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
    return <div className={s.choices}>{items.filter(Boolean).map((item) => <button type="button" key={item.id} onClick={() => answer(item.id)}>{item.title}<Icon name="left" /></button>)}</div>;
  }

  function reply(message, isLast) {
    const question = questionById(message.question);
    if (message.kind === 'welcome') return <><b>היי, אני קליקי 👋</b><p>כאן כדי לעזור לעשות סדר. באיזה נושא אפשר לעזור לך?</p>{isLast && <div className={s.topicChoices}>{TOPICS.map((item) => <button type="button" key={item.id} onClick={() => topic(item.id)}><Icon name={item.icon} />{item.label}</button>)}</div>}<small className={s.subtle}>אני מדריך עזרה, לא AI ולא נציג אנושי.</small></>;
    if (message.kind === 'topic') return <><b>{TOPICS.find((item) => item.id === message.topic).label}</b><p>איזו מהשאלות מתארת את מה שקרה?</p>{isLast && choices(QUESTIONS.filter((item) => item.topic === message.topic))}</>;
    if (message.kind === 'search') return <><b>{message.results.length ? 'אלה התשובות שמצאתי במדריך:' : 'לא מצאתי תשובה מוכנה שמתאימה לחיפוש הזה.'}</b><p>{message.results.length ? 'בחרו את השאלה הכי קרובה לבעיה שלכם.' : 'אפשר לנסות מילים קצרות יותר, כמו ״הרשאות״ או ״חיבור״, או לבחור נושא מהרשימה.'}</p>{isLast && choices(message.results.map(questionById))}<button className={s.textButton} type="button" onClick={home}>לכל הנושאים<Icon name="layers" /></button></>;
    if (['answer', 'handoff'].includes(message.kind) && !question) return null;
    if (message.kind === 'answer') return <><span className={s.answerTag}><Icon name="file" />מתוך מדריך העזרה</span><b>{question.title}</b><p>{question.answer}</p><ol className={s.steps}>{question.steps.map((step) => <li key={step}>{step}</li>)}</ol>{question.note && <div className={s.answerNote}><Icon name="info" /><span>{question.note}</span></div>}{isLast && <><div className={s.feedback}><span>זה עזר לפתור את הבעיה?</span><div><button type="button" onClick={() => feedback(question.id, true)}><Icon name="check" />כן, תודה</button><button type="button" onClick={() => feedback(question.id, false)}>עדיין לא</button></div></div>{question.related?.length > 0 && <RelatedQuestions>{choices(question.related.map(questionById))}</RelatedQuestions>}</>}</>;
    if (message.kind === 'resolved') return <><span className={s.successIcon}><Icon name="check" /></span><b>יופי, שמח שהצלחנו לעשות סדר.</b><p>אם יש עוד משהו, אני כאן.</p><button type="button" className={s.textButton} onClick={home}>יש לי שאלה נוספת<Icon name="left" /></button></>;
    if (message.kind === 'handoff') return <><b>נראה שכדאי לערב תמיכה.</b><p>פנו למפקד המחנה או למנהל המערכת עם המסך, הודעת השגיאה ומספר הקריאה, אם יש. אפשר להעתיק סיכום של שלבי הבדיקה שהצעתי.</p><button type="button" className={s.copyButton} aria-label={copied ? 'הסיכום הועתק' : 'העתקת סיכום לתמיכה'} onClick={() => copySummary(question)}><Crossfade active={copied} before={<Icon name="file" />} after={<Icon name="check" />} /><Crossfade active={copied} before="העתקת סיכום לתמיכה" after="הסיכום הועתק" /></button><small className={s.subtle}>לא נפתחה פנייה ולא נשלח מידע לאף גורם.</small>{copyFailed && <textarea className={s.summary} readOnly aria-label="סיכום להעתקה ידנית" value={supportSummary(question)} onFocus={(event) => event.target.select()} />}<button type="button" className={s.textButton} onClick={home}>בחירת נושא אחר<Icon name="left" /></button></>;
    return null;
  }

  return <div className={s.widget} dir="rtl">
    <section id={titleId + '-panel'} className={s.chat} data-open={open} inert={!open} aria-hidden={!open} role="dialog" aria-modal="false" aria-labelledby={titleId} onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); close(); } }}>
      <header className={s.chatHeader}><GreetingAvatar /><div><h2 id={titleId}>קליקי כאן לעזור</h2><span>מדריך התמיכה שלכם</span></div><button type="button" title="שיחה חדשה" aria-label="התחלת שיחה חדשה" onClick={reset}><Icon name="sync" /></button><button type="button" aria-label="סגירת העוזר" onClick={close}><Icon name="x" /></button></header>
      <div ref={scroll} className={s.transcript} role="log" aria-label="שיחת התמיכה" aria-live="polite" aria-relevant="additions">{messages.map((message, i) => message.kind === 'user' ? <div key={i} className={s.userMessage}>{message.text}</div> : <div key={i} className={s.botRow}><span className={s.miniAvatar}><BotAvatar /></span><div className={s.botMessage}>{reply(message, i === messages.length - 1)}</div></div>)}</div>
      <form className={s.search} onSubmit={search}><Icon name="search" /><input ref={input} aria-label="חיפוש במדריך העזרה" placeholder="חפשו שאלה: הרשאות, קריאה, חיבור..." value={query} maxLength={180} onChange={(event) => setQuery(event.target.value)} /><button type="submit" disabled={!query.trim()} aria-label="חיפוש תשובה"><Icon name="left" /></button></form>
      <footer className={s.chatFooter}><span>השיחה נשארת בלשונית הזו בלבד.</span><button type="button" onClick={home}>כל הנושאים<Icon name="layers" /></button></footer>
    </section>
    <button ref={launcher} className={s.launcher} data-open={open} type="button" aria-label={open ? 'מזעור עוזר התמיכה קליקי' : 'פתיחת עוזר התמיכה קליקי'} aria-expanded={open} aria-controls={titleId + '-panel'} onClick={() => open ? close() : setOpen(true)}><Crossfade active={open} before={<BotAvatar />} after={<Icon name="down" />} className={s.launcherIcon} /><Crossfade active={open} before="צריכים עזרה?" after="מזעור" /><i aria-hidden="true" /></button>
  </div>;
}

export default function SupportBot({ me, requester = false, defaultOpen = false }) {
  const knowledge = supportKnowledge(me, { requester });
  if (!knowledge.questions.length) return null;
  const accessKey = requester + ':' + knowledge.questions.map((question) => question.id).join(',');
  return <SupportConversation key={accessKey} knowledge={knowledge} defaultOpen={defaultOpen} />;
}
