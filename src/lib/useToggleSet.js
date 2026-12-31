'use client';

import { useState } from 'react';

export function useToggleSet(initial = []) {
  const [set, setSet] = useState(() => new Set(typeof initial === 'function' ? initial() : initial));
  const toggle = (id) =>
    setSet((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return [set, toggle, setSet];
}
