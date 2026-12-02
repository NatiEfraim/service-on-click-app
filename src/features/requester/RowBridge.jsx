'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useWindowMeasure } from '@/components/ui/useWindowMeasure';

const OVERLAP = 10;

export function RowBridge() {
  const [box, setBox] = useState(null);
  useWindowMeasure(true, () => {
    const row = document.querySelector('.rq-row.selected');
    const drawer = document.querySelector('.drawer');
    if (!row || !drawer) return setBox(null);
    const bounds = row.getBoundingClientRect();
    const edge = drawer.getBoundingClientRect().left;
    const next = edge - bounds.right > 0.5 ? { top: bounds.top, height: bounds.height, left: bounds.right - OVERLAP, width: edge - bounds.right + OVERLAP } : null;
    setBox((previous) => (previous && next && Object.keys(next).every((key) => previous[key] === next[key]) ? previous : next));
  }, [], { followMs: 450 });
  if (!box) return null;
  return createPortal(<div className="rq-row-bridge" style={box} aria-hidden="true" />, document.body);
}
