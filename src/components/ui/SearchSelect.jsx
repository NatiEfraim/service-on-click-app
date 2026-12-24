'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Reveal } from './Reveal';
import { Icon } from './Icon';
import { MENU_EXIT_MS } from '@/lib/motion';

export const searchKey = (text) =>
  String(text ?? '')
    .replace(/["'״׳“”]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export function SearchSelect({
  value,
  onChange,
  options,
  optionValue = (item) => item.value,
  optionLabel = (item) => item.label,
  optionDisabled = () => false,
  optionHint = () => null,
  placeholder = 'בחרו',
  searchPlaceholder = 'חיפוש',
  emptyText = 'לא נמצאו תוצאות',
  disabled = false,
  className = '',
  ...buttonProps
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const listId = `search-select-${uid}`;
  const button = useRef(null);
  const popover = useRef(null);
  const wasOpen = useRef(false);
  const search = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  // the pointer left the off row: its hint folds away (arrow keys bring it back)
  const [hintAway, setHintAway] = useState(false);

  const selected = options.find((item) => String(optionValue(item)) === String(value)) ?? null;
  const shown = useMemo(() => {
    const wanted = searchKey(query);
    return wanted ? options.filter((item) => searchKey(optionLabel(item)).includes(wanted)) : options;
  }, [options, optionLabel, query]);

  const place = useCallback(() => {
    const trigger = button.current;
    const list = popover.current;
    if (!trigger || !list) return;
    const rect = trigger.getBoundingClientRect();
    const gap = 6;
    const margin = 12;
    const width = Math.min(Math.max(rect.width, 260), window.innerWidth - margin * 2);
    const right = Math.min(Math.max(rect.right, width + margin), window.innerWidth - margin);
    list.style.width = `${width}px`;
    list.style.left = `${right - width}px`;
    const height = list.offsetHeight;
    const below = window.innerHeight - rect.bottom - gap - margin;
    const top = height <= below || rect.top < height + gap + margin ? rect.bottom + gap : rect.top - gap - height;
    list.style.top = `${Math.max(margin, top)}px`;
    list.dataset.placed = 'true';
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, place, shown.length, active]);

  function pick(item) {
    onChange(String(optionValue(item)));
    popover.current?.hidePopover();
  }

  function onToggle(event) {
    const isOpen = event.newState === 'open';
    setOpen(isOpen);
    if (!isOpen) {
      const list = popover.current;
      setTimeout(() => {
        if (list && !list.matches(':popover-open')) delete list.dataset.placed;
      }, MENU_EXIT_MS);
    }
    if (isOpen) {
      setQuery('');
      const at = selected ? options.indexOf(selected) : 0;
      setActive(Math.max(0, at));
      place();
      requestAnimationFrame(() => search.current?.focus());
    }
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setHintAway(false);
      setActive((at) => Math.min(Math.max(at + step, 0), Math.max(shown.length - 1, 0)));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (shown[active] && !optionDisabled(shown[active])) pick(shown[active]);
    }
  }

  return (
    <>
      <button
        type="button"
        className={['input search-select', className].filter(Boolean).join(' ')}
        ref={button}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onPointerDown={() => (wasOpen.current = popover.current?.matches(':popover-open') ?? false)}
        onClick={() => {
          if (wasOpen.current) popover.current?.hidePopover();
          else popover.current?.togglePopover();
          wasOpen.current = false;
        }}
        {...buttonProps}
      >
        <span className={selected ? 'search-select-value' : 'search-select-value muted'}>{selected ? optionLabel(selected) : placeholder}</span>
        <span className="search-select-icon" aria-hidden="true">▾</span>
      </button>
      <div ref={popover} popover="auto" className="search-select-pop" onToggle={onToggle}>
        <label className="search search-select-search">
          <Icon name="search" />
          <input
            ref={search}
            type="search"
            value={query}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            aria-controls={listId}
            autoComplete="off"
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
          />
        </label>
        <div id={listId} role="listbox" className="search-select-list">
          {shown.length === 0 ? <p className="search-select-empty">{emptyText}</p> : null}
          {shown.map((item, index) => {
            const key = String(optionValue(item));
            const isSelected = selected !== null && key === String(optionValue(selected));
            const off = Boolean(optionDisabled(item));
            const hint = off ? optionHint(item) : null;
            const option = (
              <button
                key={key}
                type="button"
                role="option"
                aria-selected={isSelected}
                aria-disabled={off || undefined}
                disabled={off}
                className={['search-select-option', index === active ? 'is-active' : ''].filter(Boolean).join(' ')}
                onMouseEnter={() => setActive(index)}
                onClick={() => (off ? undefined : pick(item))}
              >
                {optionLabel(item)}
              </button>
            );
            if (!off) return option;
            // A disabled button gets no mouse events: the row around it follows the pointer and shows why it is off.
            return (
              <div key={key} className="search-select-off" onMouseEnter={() => { setActive(index); setHintAway(false); }} onMouseLeave={() => setHintAway(true)}>
                {option}
                {hint ? (
                  <Reveal open={index === active && !hintAway}>
                    <div className="search-select-hint">{hint}</div>
                  </Reveal>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
