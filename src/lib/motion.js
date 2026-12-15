export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';

export const EASE_IN = 'cubic-bezier(0.4, 0, 1, 1)';

export const CONTENT_FADE_MS = 260;

export const RESIZE_MS = 260;

export const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)';

export const EASE_BACK = 'cubic-bezier(.34, 1.56, .64, 1)';

export const DIALOG_EXIT_MS = 180;

export const EASE_DRAWER = 'cubic-bezier(0.32, 0.72, 0, 1)';
export const DRAWER_EXIT_MS = 240;

export const MENU_HOVER_CLOSE_MS = 180;

export const MENU_EXIT_MS = 150;

export const ROW_STAMP_MS = 280;
export const ROW_SLIDE_MS = 200;
export const ROW_COLLAPSE_MS = 200;
export const ROW_LEAVE_MS = ROW_STAMP_MS + ROW_SLIDE_MS + ROW_COLLAPSE_MS;

export const ROW_ARRIVE_MS = 180;

export const ROW_SORT_MS = 300;

// the user's accessibility view (html[data-a11y]) counts as a request for reduced motion too
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.getAttribute('data-a11y') === 'on');
