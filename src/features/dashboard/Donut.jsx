'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { useChartTooltip } from '@/components/ui/ChartTooltip';
import { EmptyState } from '@/components/ui/Feedback';
import { arrange, donutSlices, INNER, OUTER, SIZE, slicePath } from './donutLayout';

const GAP = 2;

/**
 * Requests as a circle: a slice per item, its name and number beside it, the total in the middle. Under a narrow circle the
 * names are a list. items: [{ id, label, count, color }], as in Columns. caption = what the total counts, of = "of" it.
 */
export function Donut({ items, name, caption = 'פתוחות', of = 'מהפתוחות', empty = 'אין קריאות פתוחות', onPick }) {
  const tip = useChartTooltip();
  const box = useRef(null);
  const [plan, setPlan] = useState(null);
  const [pointed, setPointed] = useState(null);
  const total = items.reduce((sum, item) => sum + item.count, 0);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    const names = [...element.querySelectorAll('.donut-name')];
    const heightsOf = (width, oneLine) => {
      element.style.setProperty('--donut-name', `${width}px`);
      element.toggleAttribute('data-one-line', oneLine);
      return new Map(names.map((item) => [item.dataset.id, item.offsetHeight]));
    };
    const measure = () => setPlan(arrange(items, { width: element.clientWidth, height: element.clientHeight, heightsOf }));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [items]);

  if (!total) return <EmptyState title={empty} />;

  // a plan of other items (the ones before) is not theirs: until the new one is measured they are drawn without it
  const same = (slice) => items.some((item) => item.id === slice.id && item.count === slice.count);
  const places = plan && plan.slices.length === items.length && plan.slices.every(same) ? plan : null;
  const slices = places ? places.slices : donutSlices(items);

  const pointing = (slice) => {
    const one = slice.count === 1;
    const show = tip.bind({
      color: slice.color,
      title: slice.label,
      value: slice.count,
      unit: one ? 'קריאה' : 'קריאות',
      sub: `${name} · ${Math.round((slice.count / total) * 100) || 'פחות מ-1'}% ${of} · לחיצה פותחת ${one ? 'אותה' : 'אותן'}`,
    });
    const both = (event, id, act) => { setPointed(id); act(event); };
    return {
      onClick: () => onPick(slice),
      onMouseEnter: (event) => both(event, slice.id, show.onMouseEnter),
      onMouseMove: show.onMouseMove,
      onMouseLeave: (event) => both(event, null, show.onMouseLeave),
      onFocus: (event) => both(event, slice.id, show.onFocus),
      onBlur: (event) => both(event, null, show.onBlur),
    };
  };
  const sliceClass = (slice) => `donut-slice${slice.id === pointed ? ' on' : ''}`;
  const nameStyle = (index) => {
    if (!places) return undefined;
    const { side, top, from } = places.places[index];
    return { top, [side === 1 ? 'left' : 'right']: `calc(50% + ${from}px)` };
  };

  return (
    <div ref={box} className="donut-wrap" data-around={places ? '' : undefined}>
      {places ? (
        <svg className="donut-lines" aria-hidden="true">
          {slices.map((slice, index) => (
            <polyline key={slice.id} points={places.places[index].line.map((point) => point.map((n) => n.toFixed(1)).join(',')).join(' ')} stroke={slice.color} />
          ))}
        </svg>
      ) : null}
      {/* the names beside it say the same to the keyboard and to a screen reader */}
      <svg className="donut" viewBox={`0 0 ${SIZE} ${SIZE}`} style={places ? { height: (places.r * SIZE) / OUTER, maxHeight: 'none' } : undefined} aria-hidden="true">
        {slices.length === 1 ? (
          <circle cx={SIZE / 2} cy={SIZE / 2} r={(OUTER + INNER) / 2} fill="none" stroke={slices[0].color} strokeWidth={OUTER - INNER} className={sliceClass(slices[0])} {...pointing(slices[0])} />
        ) : (
          slices.map((slice) => (
            <path key={slice.id} d={slicePath(slice.start, slice.end)} fill={slice.color} stroke="var(--surface)" strokeWidth={GAP} className={sliceClass(slice)} {...pointing(slice)} />
          ))
        )}
        <text x={SIZE / 2} y={SIZE / 2 - 4} textAnchor="middle" className="donut-total">{total}</text>
        <text x={SIZE / 2} y={SIZE / 2 + 18} textAnchor="middle" className="donut-cap">{caption}</text>
      </svg>
      <div className="donut-names" role="group" aria-label={`${name}: ${total} ${caption}`}>
        {slices.map((slice, index) => (
          <button
            key={slice.id}
            type="button"
            className={`donut-name${slice.id === pointed ? ' on' : ''}`}
            data-id={slice.id}
            data-side={places ? (places.places[index].side === 1 ? 'right' : 'left') : undefined}
            style={nameStyle(index)}
            aria-label={`${slice.label}: ${slice.count} ${slice.count === 1 ? 'קריאה' : 'קריאות'}`}
            {...pointing(slice)}
          >
            <i style={{ background: slice.color }} aria-hidden="true" />
            {/* no break before the number: it never stands alone on a line */}
            <span>{slice.label}</span>{'\u00a0'}<b>{slice.count}</b>
          </button>
        ))}
      </div>
      {tip.node}
    </div>
  );
}
