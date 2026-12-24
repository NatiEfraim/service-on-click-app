'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatedText } from './AnimatedText';
import { Checkbox } from './Checkbox';
import { Reveal } from './Reveal';
import { Icon } from './Icon';
import { MENU_EXIT_MS } from '@/lib/motion';

export const searchKey = (text) =>
  String(text ?? '')
    .replace(/["'״׳“”]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export const splitValues = (value) => String(value ?? '').split(',').filter(Boolean);

/** The comma list after one option was ticked or cleared, in the options' own order; '' (the "all" row) clears it. */
export function toggleValue(value, key, keys) {
  if (key === '') return '';
  const picked = new Set(splitValues(value));
  if (!picked.delete(key)) picked.add(key);
  return keys.filter((item) => picked.has(item)).join(',');
}

/** What the closed button says: "all", the one that is picked, or the first and how many more. */
export const pickedText = (labels, all) => (labels.length === 0 ? all : labels.length === 1 ? labels[0] : `${labels[0]} +${labels.length - 1}`);

const SEARCH_FROM = 9; // a multiple list shorter than this needs no search box

/**
 * A list in a popup with a search box.
 * multiple: rows are checkboxes, the list stays open while they are ticked, and value / onChange are a comma list;
 * all: its first row and the button's text while nothing is ticked. summary(labels): other words for what is ticked.
 * searchable: with a search box or without, whatever the length of the list.
 */
export function SearchSelect({
  value,
  multiple = false,
  all,
  summary = pickedText,
  searchable: withSearch,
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

  // what was ticked and has not come back as the value yet: shown at once, and the next tick builds on it
  const [draft, setDraft] = useState(null);
  const [seenValue, setSeenValue] = useState(value);
  if (value !== seenValue) {
    setSeenValue(value);
    if (!open || value === draft) setDraft(null);
  }
  const picks = draft ?? value;
  const pickedKeys = multiple ? splitValues(picks) : [];
  const pickedLabels = multiple ? options.filter((item) => pickedKeys.includes(String(optionValue(item)))).map(optionLabel) : [];
  const searchable = withSearch ?? (!multiple || options.length >= SEARCH_FROM);
  const buttonText = multiple ? summary(pickedLabels, all ?? placeholder) : null;

  const selected = multiple ? null : options.find((item) => String(optionValue(item)) === String(value)) ?? null;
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
  }, [open, place, shown.length, active, draft]);

  function toggle(key) {
    const next = toggleValue(picks, key, options.map((item) => String(optionValue(item))));
    setDraft(next);
    onChange(next);
  }

  function pick(item) {
    if (multiple) {
      toggle(String(optionValue(item)));
      return;
    }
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
      requestAnimationFrame(() => (search.current ?? popover.current?.querySelector('input'))?.focus());
    }
  }

  function onKeyDown(event) {
    if (!multiple && event.target !== search.current) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setHintAway(false);
      if (multiple && event.target !== search.current) {
        // on the checkboxes themselves the focus moves, and the highlight follows it
        const boxes = [...popover.current.querySelectorAll('input[type="checkbox"]:not(:disabled)')];
        boxes[boxes.indexOf(event.target) + step]?.focus();
        return;
      }
      setActive((at) => Math.min(Math.max(at + step, 0), Math.max(shown.length - 1, 0)));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (multiple && event.target !== search.current) event.target.click();
      else if (shown[active] && !optionDisabled(shown[active])) pick(shown[active]);
    }
  }

  return (
    <>
      <button
        type="button"
        className={['input search-select', className].filter(Boolean).join(' ')}
        ref={button}
        disabled={disabled}
        aria-haspopup={multiple ? 'dialog' : 'listbox'}
        title={pickedLabels.length > 1 ? pickedLabels.join(', ') : undefined}
        aria-expanded={open}
        aria-controls={listId}
        onPointerDown={() => (wasOpen.current = popover.current?.matches(':popover-open') ?? false)}
        onClick={() => {
          if (wasOpen.current) popover.current?.hidePopover();
          else popover.current?.togglePopover();
          wasOpen.current = false;
        }}
        {...buttonProps}
        aria-label={multiple && buttonProps['aria-label'] ? `${buttonProps['aria-label']}: ${buttonText}` : buttonProps['aria-label']}
      >
        {multiple ? (
          <span className="search-select-value"><AnimatedText>{buttonText}</AnimatedText></span>
        ) : (
          <span className={selected ? 'search-select-value' : 'search-select-value muted'}>{selected ? optionLabel(selected) : placeholder}</span>
        )}
        <span className="search-select-icon" aria-hidden="true">▼</span>
      </button>
      <div ref={popover} popover="auto" className="search-select-pop" onToggle={onToggle} onKeyDown={onKeyDown}>
        {searchable ? <label className="search search-select-search">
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
          />
        </label> : null}
        <div id={listId} role={multiple ? 'group' : 'listbox'} aria-label={multiple ? buttonProps['aria-label'] : undefined} className="search-select-list">
          {multiple && all !== undefined && !query ? (
            <Checkbox className="search-select-option" checked={pickedKeys.length === 0} onFocus={() => setActive(-1)} onChange={() => toggle('')}>{all}</Checkbox>
          ) : null}
          {shown.length === 0 ? <p className="search-select-empty">{emptyText}</p> : null}
          {shown.map((item, index) => {
            const key = String(optionValue(item));
            const isSelected = selected !== null && key === String(optionValue(selected));
            const off = Boolean(optionDisabled(item));
            if (multiple) {
              return (
                <Checkbox
                  key={key}
                  className={['search-select-option', index === active ? 'is-active' : ''].filter(Boolean).join(' ')}
                  checked={pickedKeys.includes(key)}
                  disabled={off}
                  onMouseEnter={() => setActive(index)}
                  onFocus={() => setActive(index)}
                  onChange={() => toggle(key)}
                >
                  {optionLabel(item)}
                </Checkbox>
              );
            }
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
