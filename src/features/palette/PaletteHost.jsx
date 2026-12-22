'use client';

import { useEffect, useState } from 'react';
import { hasOpenOverlay } from '@/components/ui/overlay';
import { canUsePlainHotkey, isPaletteKey, isSlashKey } from '@/lib/hotkeys';
import { useHotkeys } from '@/lib/useHotkeys';
import { CommandPalette } from './CommandPalette';
import { PALETTE_EVENT } from './openPalette';

export function PaletteHost() {
  const [open, setOpen] = useState(false);

  useHotkeys((event) => {
    if (isPaletteKey(event)) {
      if (!open && hasOpenOverlay()) return false;
      setOpen((value) => !value);
      return true;
    }
    if (!open && isSlashKey(event) && canUsePlainHotkey(event, { overlayOpen: hasOpenOverlay() })) {
      setOpen(true);
      return true;
    }
    return false;
  });

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(PALETTE_EVENT, onOpen);
    return () => window.removeEventListener(PALETTE_EVENT, onOpen);
  }, []);

  return open ? <CommandPalette onClose={() => setOpen(false)} /> : null;
}
