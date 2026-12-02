const listeners = new Set();

export function subscribeBookingDecisions(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function notifyBookingDecision(serial, outcome) {
  for (const listener of listeners) listener(serial, outcome);
  return listeners.size > 0;
}
