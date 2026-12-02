'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { subscribeBookingDecisions } from '@/lib/booking-decisions';
import { invalidateWork } from '@/lib/api/keys';

import { ROW_LEAVE_MS } from '@/lib/motion';
import { ActionDialog } from './ActionDialog';

export function useStatusAction({ animateOut = false, onDone } = {}) {
  const client = useQueryClient();
  const [pending, setPending] = useState(null);
  const [outcomes, setOutcomes] = useState({});
  const start = useCallback((booking, action) => setPending({ booking, action }), []);

  const onDecided = useCallback(
    (serial, outcome) => {
      setOutcomes((prev) => ({ ...prev, [serial]: outcome }));
      window.setTimeout(async () => {
        await invalidateWork(client);
        setOutcomes(({ [serial]: _gone, ...rest }) => rest);
      }, ROW_LEAVE_MS);
    },
    [client],
  );

  const decideMany = useCallback(
    (serials, outcome) => {
      if (!serials.length) return invalidateWork(client);
      setOutcomes((prev) => ({ ...prev, ...Object.fromEntries(serials.map((serial) => [serial, outcome])) }));
      return new Promise((resolve) => {
        window.setTimeout(async () => {
          await invalidateWork(client);
          setOutcomes((prev) => Object.fromEntries(Object.entries(prev).filter(([serial]) => !serials.includes(Number(serial)) && !serials.includes(serial))));
          resolve();
        }, ROW_LEAVE_MS);
      });
    },
    [client],
  );

  useEffect(() => {
    if (!animateOut) return;
    return subscribeBookingDecisions(onDecided);
  }, [animateOut, onDecided]);

  const dialog = pending ? (
    <ActionDialog
      booking={pending.booking}
      action={pending.action}
      onClose={() => setPending(null)}
      onDone={onDone}
      onDecided={animateOut ? (outcome) => onDecided(pending.booking.serial_number, outcome) : undefined}
    />
  ) : null;
  return { start, dialog, outcomes, decideMany };
}
