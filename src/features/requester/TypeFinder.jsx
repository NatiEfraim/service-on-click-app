'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { TypePicture } from '@/components/booking/TypePicture';
import { EmptyState } from '@/components/ui/Feedback';
import { FadeIn } from '@/components/ui/FadeIn';
import { Icon } from '@/components/ui/Icon';
import { SearchField } from '@/components/ui/SearchField';
import { SmoothSize } from '@/components/ui/SmoothSize';
import { matchTypes, splitHighlight } from '@/lib/typeMatch';

export function HighlightedName({ text, range }) {
  const [before, match, after] = splitHighlight(text, range);
  return match ? <>{before}<mark className="rq-hit-mark">{match}</mark>{after}</> : text;
}

// The search above the topic cards: while there is text it shows the matching types of all topics instead of them.
export function TypeFinder({ topics, onOpenType, children }) {
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();
  const hits = useMemo(() => matchTypes(topics, text), [topics, text]);
  const searching = text.trim() !== '';
  const current = Math.min(active, Math.max(0, hits.length - 1));
  const list = useRef(null);
  // keeps the option picked with the arrows in view inside the scrolling results
  useEffect(() => {
    list.current?.children[current]?.scrollIntoView({ block: 'nearest' });
  }, [current]);
  const hasList = searching && hits.length > 0;
  const onKeyDown = (event) => {
    if (event.key === 'Escape' && text) {
      event.preventDefault();
      setText('');
    } else if (event.key === 'ArrowDown' && hits.length) {
      event.preventDefault();
      setActive((current + 1) % hits.length);
    } else if (event.key === 'ArrowUp' && hits.length) {
      event.preventDefault();
      setActive((current - 1 + hits.length) % hits.length);
    } else if (event.key === 'Enter' && hits[current]) {
      event.preventDefault();
      onOpenType(hits[current].type.id);
    }
  };
  return (
    <div className="rq-finder">
      <SearchField
        className="rq-finder-field"
        value={text}
        onChange={(value) => { setText(value); setActive(0); }}
        onKeyDown={onKeyDown}
        placeholder="חיפוש סוג קריאה בכל הנושאים"
        aria-label="חיפוש סוג קריאה"
        role="combobox"
        aria-expanded={hasList}
        aria-controls={hasList ? listId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={searching && hits[current] ? `${listId}-${hits[current].type.id}` : undefined}
      />
      {/* the cards and the results swap with a fade, and the height between them glides: nothing below jumps */}
      <SmoothSize>
      {searching ? (
        <FadeIn key="hits" rise={false} className="card rq-finder-results">
          <p className="sr" role="status">{hits.length ? `${hits.length} תוצאות` : 'לא נמצאו תוצאות'}</p>
          {hits.length ? (
            <div ref={list} id={listId} role="listbox" aria-label="תוצאות החיפוש" className="rq-types">
              {hits.map((hit, index) => (
                <button
                  key={hit.type.id}
                  id={`${listId}-${hit.type.id}`}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={index === current}
                  className={`rq-type rq-hit${index === current ? ' active' : ''}`}
                  style={{ '--i': Math.min(index, 8) }}
                  onMouseMove={() => index !== current && setActive(index)}
                  onClick={() => onOpenType(hit.type.id)}
                >
                  <TypePicture typeId={hit.type.id} src={hit.type.img} />
                  <span className="txt">
                    <b><HighlightedName text={hit.type.name} range={hit.range} /></b>
                    <span>{hit.path}</span>
                  </span>
                  <Icon name="left" className="go" />
                </button>
              ))}
            </div>
          ) : (
            <EmptyState title="לא נמצא סוג קריאה מתאים">נסו מילה אחרת, או חפשו לפי שם הנושא.</EmptyState>
          )}
        </FadeIn>
      ) : (
        <FadeIn key="cards" rise={false}>
          {children}
        </FadeIn>
      )}
      </SmoothSize>
    </div>
  );
}
