'use client';

import { useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DIALOG_EXIT_MS } from '@/lib/motion';
import { Button } from './Button';
import { useOverlay } from './overlay';
import { SmoothSize } from './SmoothSize';
import { useExitGhost } from './useExitGhost';
import { useIsClient } from './useIsClient';

const FADE_OUT = [{ opacity: 1 }, { opacity: 0 }];
const DIALOG_OUT = [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 6px' }];

// instant: no open/close motion, for a dialog opened from the keyboard many times a day (the command palette)
function ModalInner({ title, onClose, children, footer, wide, busy, initialFocus, instant = false, className = '' }) {
  const ref = useRef(null);
  const scrimRef = useRef(null);
  const titleId = useId();
  useOverlay(ref, { onEscape: busy ? undefined : onClose, initialFocus });
  const [exitParts] = useState(() => (instant ? [] : [{ ref: scrimRef, frames: FADE_OUT }, { ref, frames: DIALOG_OUT }]));
  useExitGhost(exitParts, { duration: DIALOG_EXIT_MS });
  const [depth] = useState(() => document.querySelectorAll('.modal').length);
  const layer = depth ? { zIndex: 70 + depth * 2 } : undefined;
  const dialogLayer = depth ? { zIndex: 71 + depth * 2 } : undefined;

  return (
    <>
      <div ref={scrimRef} className={`scrim top${depth ? ' stacked' : ''}${instant ? ' instant' : ''}`} style={layer} onClick={busy ? undefined : onClose} />
      <div ref={ref} className={['modal', wide ? 'wide' : '', instant ? 'instant' : '', className].filter(Boolean).join(' ')} role="dialog" aria-modal="true" aria-labelledby={titleId} style={dialogLayer}>
        <header>
          <h3 id={titleId}>{title}</h3>
          <Button size="sm" variant="ghost" icon="x" className="modal-x" aria-label="סגירה" disabled={busy} onClick={onClose} />
        </header>
        {instant ? (
          <div className="mb">{children}</div>
        ) : (
          <SmoothSize>
            <div className="mb">{children}</div>
          </SmoothSize>
        )}
        {footer ? <footer>{footer}</footer> : null}
      </div>
    </>
  );
}

export function Modal(props) {
  const isClient = useIsClient();
  if (!isClient) return null;
  return createPortal(<ModalInner {...props} />, document.body);
}
