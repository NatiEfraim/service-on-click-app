'use client';

import { useQuery } from '@tanstack/react-query';
import { SerialTitle } from '@/components/booking/SerialTitle';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DrawerStepper } from './DrawerStepper';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorNotice, Loading } from '@/components/ui/Feedback';
import { bookingsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { Body } from './BookingBody';
import { isBookingKey } from './useBookingDrawer';
import { DrawerDecisionContext, placeInList, useDrawerList } from './drawerList';
import { useRecentBookings } from './useRecentBookings';

const SWAP_OUT_MS = 90;

export function BookingDrawer({ bookingKey, onClose, onGo }) {
  const [decidedKey, setDecidedKey] = useState(null);
  const closing = decidedKey === bookingKey;
  const query = useQuery({
    queryKey: keys.bookingDetail(bookingKey),
    queryFn: ({ signal }) => bookingsApi.get(bookingKey, signal),
    staleTime: 5_000,
    retry: false,
    enabled: !closing,
    refetchInterval: (current) => (current.state.data?.stage_due_at ? 60_000 : false),
  });

  const ready = query.isSuccess ? query.data : null;
  const recent = useRecentBookings();
  const { record, forget } = recent;
  const readySerial = ready?.serial_number ?? null;
  useEffect(() => {
    if (ready) record(ready);
  }, [readySerial]); // eslint-disable-line react-hooks/exhaustive-deps -- once per opened request
  const deniedHere = query.isError && Boolean(query.error?.denied);
  useEffect(() => {
    if (deniedHere) forget(bookingKey);
  }, [deniedHere, bookingKey, forget]);
  const [shown, setShown] = useState(ready);
  const [leaving, setLeaving] = useState(false);
  const leftAt = useRef(0);
  const switching = shown !== null && !isBookingKey(shown, bookingKey);
  useEffect(() => {
    if (!switching) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- drawer swap state machine, timed against SWAP_OUT_MS
      if (ready && ready !== shown && (shown === null || ready.serial_number === shown.serial_number)) setShown(ready);
      setLeaving(false);
      return undefined;
    }
    if (!leaving) {
      leftAt.current = performance.now();
      setLeaving(true);
    }
    if (!ready) return undefined;
    const timer = setTimeout(() => {
      setShown(ready);
      setLeaving(false);
    }, Math.max(0, SWAP_OUT_MS - (performance.now() - leftAt.current)));
    return () => clearTimeout(timer);
  }, [switching, ready, shown, leaving]);

  // After a decision (not a hold) the drawer moves on to the next booking of the list it was opened from,
  // read before the list refreshes and drops the decided row. Opened from anywhere else, it stays put.
  const list = useDrawerList();
  const placeRef = useRef(null);
  const place = placeInList(list, bookingKey);
  useLayoutEffect(() => {
    placeRef.current = place;
  });
  const afterDecision = useCallback(
    ({ hold } = {}) => {
      const next = placeRef.current?.next;
      if (!hold && next) onGo(next);
    },
    [onGo],
  );

  const onDecision = () => {
    setDecidedKey(bookingKey);
    onClose();
  };

  const lostAccess = query.isError && Boolean(query.error?.denied) && isBookingKey(shown, bookingKey);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- close once when access is lost, as before
    if (lostAccess) onDecision();
  }, [lostAccess]); // eslint-disable-line react-hooks/exhaustive-deps

  if (closing) return null;
  const number = isBookingKey(ready, bookingKey) ? ready.serial_number : isBookingKey(shown, bookingKey) ? shown.serial_number : /^\d+$/.test(bookingKey) ? bookingKey : '';

  return (
    <Drawer
      label={`קריאה ${number}`}
      onClose={onClose}
      scrollKey={shown?.uuid ?? shown?.serial_number ?? bookingKey}
      tools={<DrawerStepper bookingKey={bookingKey} onGo={onGo} />}
      title={
        <>
          <SerialTitle serial={number} />
        </>
      }
    >
      {query.isError ? (
        <ErrorNotice animate error={query.error} title="לא ניתן להציג את הקריאה." onRetry={() => void query.refetch()} />
      ) : shown === null ? (
        <Loading rows={10} />
      ) : (
        <div key={shown.uuid ?? shown.serial_number} className={`drawer-swap${leaving ? ' out' : ''}`} aria-busy={leaving || undefined}>
          <DrawerDecisionContext.Provider value={afterDecision}>
            <Body booking={shown} />
          </DrawerDecisionContext.Provider>
        </div>
      )}
      {query.isFetching && !query.isPending ? (
        <span className="sr" role="status">
          מרענן…
        </span>
      ) : null}
    </Drawer>
  );
}
