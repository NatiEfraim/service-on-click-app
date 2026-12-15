'use client';

import { useEffect, useState } from 'react';
import { StepperNav, useStepKeys } from '@/components/booking/StepperNav';
import { placeInList, useDrawerList } from './drawerList';

export function DrawerStepper({ bookingKey, onGo }) {
  const list = useDrawerList();
  const place = placeInList(list, bookingKey);
  const [waitingForNext, setWaitingForNext] = useState(false);

  useEffect(() => {
    if (waitingForNext && place?.next) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- go on once the awaited next page has loaded
      setWaitingForNext(false);
      onGo(place.next);
    }
  }, [waitingForNext, place?.next, onGo]);

  const goPrevious = () => {
    if (place?.previous) onGo(place.previous);
  };
  const goNext = () => {
    if (place?.next) onGo(place.next);
    else if (place?.nextNeedsLoad && !waitingForNext) {
      setWaitingForNext(true);
      list.loadMore();
    }
  };

  useStepKeys(Boolean(place), goPrevious, goNext);

  if (!place) return null;

  return (
    <StepperNav
      index={place.index}
      count={place.count}
      onPrevious={goPrevious}
      onNext={goNext}
      canPrevious={Boolean(place.previous)}
      canNext={Boolean(place.next || place.nextNeedsLoad)}
      loadingNext={waitingForNext}
    />
  );
}
