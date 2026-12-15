'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatedText } from './AnimatedText';
import { Icon } from './Icon';
import { usePresence } from './usePresence';
import { toIso, fromIso, show, presets, monthGrid } from './date-range-utils';
import { useOutsideClose } from './useOutsideClose';
import { useOverlay } from './overlay';
import { useWindowMeasure } from './useWindowMeasure';
import { EASE_IN_OUT, prefersReducedMotion } from '@/lib/motion';

const MONTH = new Intl.DateTimeFormat('he', { month: 'long', year: 'numeric' });
const CALENDAR_WIDTH = 296;
const WEEKDAYS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];
const MONTH_TURN_MS = 320;
const CALENDAR_EXIT_MS = 240;

function useMonthSlide(daysRef, month) {
  const shown = useRef(null);
  const copy = useRef(null);
  const playing = useRef(null);
  const key = month.getFullYear() * 12 + month.getMonth();

  const stop = () => {
    if (!playing.current) return;
    playing.current.exit.cancel();
    playing.current.enter.cancel();
    playing.current.old.remove();
    playing.current = null;
  };

  useLayoutEffect(() => {
    const days = daysRef.current;
    const before = shown.current;
    const old = copy.current;
    copy.current = days ? days.cloneNode(true) : null;
    shown.current = days ? key : null;
    if (!days || before === null || before === key || !old || prefersReducedMotion()) return;
    stop();
    const shift = (key > before ? 1 : -1) * (days.offsetWidth + 16);
    old.classList.add('drp-days-old');
    old.setAttribute('aria-hidden', 'true');
    old.inert = true;
    days.parentElement.appendChild(old);
    const timing = { duration: MONTH_TURN_MS, easing: EASE_IN_OUT };
    const exit = old.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${shift}px)` }], { ...timing, fill: 'forwards' });
    const enter = days.animate([{ opacity: 0, transform: `translateX(${-shift}px)` }, { opacity: 1, transform: 'none' }], timing);
    playing.current = { old, exit, enter };
    exit.onfinish = () => old.remove();
  });

  useEffect(() => stop, []);
}

export function DatePicker({ value, onChange, label = 'תאריך', placeholder = 'בחירת תאריך', clearable = true, min, max, isDateDisabled }) {
  return <DateRangePicker single value={{ from: value, to: value }} onChange={(range) => onChange(range.from)} label={label} placeholder={placeholder} clearable={clearable} min={min} max={max} isDateDisabled={isDateDisabled} />;
}

export function MultiDatePicker({ value, onChange, ...props }) {
  return <DateRangePicker {...props} value={{ from: value[0], to: '' }} selectedDays={value} onChange={onChange} />;
}

export function DateRangePicker({ value, onChange, label = 'תאריך', placeholder = 'כל התאריכים', single = false, clearable = true, min, max, isDateDisabled, selectedDays }) {
  const { from, to } = value;
  const multiple = Boolean(selectedDays);
  const [open, setOpen] = useState(false);
  const presence = usePresence(open, CALENDAR_EXIT_MS);
  const [draftStart, setDraftStart] = useState(null);
  const [hover, setHover] = useState(null);
  const [month, setMonth] = useState(() => (from ? fromIso(from) : new Date()));
  const ref = useRef(null);
  const popRef = useRef(null);
  const [place, setPlace] = useState(null);
  const daysRef = useRef(null);
  useMonthSlide(daysRef, month);
  useOverlay(popRef, { enabled: open && Boolean(place), onEscape: () => setOpen(false) });

  useOutsideClose(open, () => setOpen(false), [ref, popRef]);

  useWindowMeasure(presence.mounted, () => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const right = Math.max(8, window.innerWidth - box.right);
    setPlace({ top: box.bottom + 8, right: Math.min(right, window.innerWidth - CALENDAR_WIDTH - 8) });
  }, []);

  const toggle = () => {
    if (!open) {
      setDraftStart(null);
      setMonth(from ? fromIso(from) : new Date());
    }
    setOpen(!open);
  };

  const pickDay = (iso) => {
    if (isDateDisabled?.(iso)) return;
    if (multiple) {
      onChange(selectedDays.includes(iso) ? selectedDays.filter((day) => day !== iso) : [...selectedDays, iso]);
      return;
    }
    if (single) {
      onChange({ from: iso, to: iso });
      setOpen(false);
      return;
    }
    if (!draftStart) {
      setDraftStart(iso);
      return;
    }
    const [start, end] = iso < draftStart ? [iso, draftStart] : [draftStart, iso];
    onChange({ from: start, to: end });
    setDraftStart(null);
    setOpen(false);
  };

  const rangeFrom = draftStart ? (hover && hover < draftStart ? hover : draftStart) : from;
  const rangeTo = draftStart ? (hover && hover > draftStart ? hover : draftStart) : to;
  const todayIso = toIso(new Date());

  const hasValue = multiple ? selectedDays.length > 0 : Boolean(from || to);
  const text = multiple ? (selectedDays.length ? `נבחרו ${selectedDays.length} תאריכים` : placeholder) : from && to ? (from === to ? show(from) : `${show(from)} – ${show(to)}`) : from ? `מ-${show(from)}` : to ? `עד ${show(to)}` : placeholder;
  const outside = (iso) => (min && iso < min) || (max && iso > max);

  return (
    <div className="drp" ref={ref}>
      <button type="button" className={`drp-btn${from || to ? ' set' : ''}`} aria-haspopup="dialog" aria-expanded={open} onClick={toggle}>
        <Icon name="calendar" />
        {label ? <span className="drp-label">{label}:</span> : null}
        <AnimatedText>{text}</AnimatedText>
      </button>

      {presence.mounted && place ? createPortal(
        <div
          ref={popRef}
          className="menu drp-pop"
          role="dialog"
          aria-label={label ? `בחירת ${label}` : 'בחירת תאריך'}
          data-closing={presence.closing || undefined}
          inert={presence.closing || undefined}
          style={{ position: 'fixed', top: place.top, right: place.right, left: 'auto' }}
        >
          {single || multiple ? null : (
          <div className="drp-presets">
            {presets().map((preset) => (
              <button
                key={preset.label}
                type="button"
                aria-pressed={from === preset.from && to === preset.to}
                onClick={() => {
                  onChange({ from: preset.from, to: preset.to });
                  setOpen(false);
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
          )}
          <div className="drp-head">
            <button type="button" className="drp-nav" aria-label="החודש הקודם" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>
              <Icon name="right" />
            </button>
            <b><AnimatedText>{MONTH.format(month)}</AnimatedText></b>
            <button type="button" className="drp-nav" aria-label="החודש הבא" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>
              <Icon name="left" />
            </button>
          </div>
          <div className="drp-grid">
            {WEEKDAYS.map((day) => (
              <span key={day} className="drp-wd">
                {day}
              </span>
            ))}
          </div>
          <div className="drp-days-wrap">
            <div ref={daysRef} className="drp-grid drp-days" onMouseLeave={() => setHover(null)}>
              {monthGrid(month).map((date) => {
                const iso = toIso(date);
                const inRange = !multiple && rangeFrom && rangeTo && iso >= rangeFrom && iso <= rangeTo;
                const edge = multiple ? selectedDays.includes(iso) : iso === rangeFrom || iso === rangeTo;
                return (
                  <button
                    key={iso}
                    type="button"
                    className={['drp-day', date.getMonth() !== month.getMonth() ? 'out' : '', inRange ? 'in' : '', edge ? 'edge' : '', iso === todayIso ? 'today' : ''].filter(Boolean).join(' ')}
                    aria-label={show(iso)}
                    aria-pressed={multiple ? edge : edge || undefined}
                    disabled={outside(iso) || isDateDisabled?.(iso) || undefined}
                    onMouseEnter={() => setHover(iso)}
                    onClick={() => pickDay(iso)}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>
          </div>
          {multiple ? <p className="drp-hint">לחצו על ימים כדי לסמן או לבטל סימון</p> : single ? null : <p className="drp-hint">{draftStart ? `מ-${show(draftStart)}: בחרו את תאריך הסיום` : 'בחרו תאריך התחלה ואז תאריך סיום'}</p>}
          {clearable ? (
            <div className="drp-foot">
              <button
                type="button"
                className="drp-reset"
                disabled={!hasValue && !draftStart}
                onClick={() => {
                  onChange(multiple ? [] : { from: '', to: '' });
                  setDraftStart(null);
                  setOpen(false);
                }}
              >
                ניקוי
              </button>
            </div>
          ) : null}
        </div>,
        document.body,
      ) : null}
    </div>
  );
}
