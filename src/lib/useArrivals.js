'use client';

import { useState } from 'react';

export function useArrivals(keys) {
  const signature = keys.join('|');
  const [seen, setSeen] = useState({ signature: null, keys: null, arrived: new Set() });

  if (seen.signature !== signature) {
    const arrived = seen.keys ? new Set(keys.filter((key) => !seen.keys.has(key))) : new Set();
    setSeen({ signature, keys: new Set(keys), arrived });
    return arrived;
  }
  return seen.arrived;
}
