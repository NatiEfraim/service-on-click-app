export const DEFAULT_TARGET_HOURS = 48;
export const DEFAULT_WARN_RATIO = 0.8;

export const targetHoursOr = (hours) => (hours == null ? DEFAULT_TARGET_HOURS : hours);
