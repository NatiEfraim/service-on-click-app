import axios, { AxiosError } from 'axios';
import { endViewAs, readViewAs, VIEW_AS_HEADER, viewAsHeader } from '@/lib/viewAs';
import { isTutorialMode, rememberConfig, TUTORIAL_ID_MARK, tutorialAdapter } from '@/lib/tutorialMode';

export const http = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 30_000,
  headers: { Accept: 'application/json' },
});

const HEBREW = /[֐-׿]/;

const FALLBACK_MESSAGE = {
  0: 'אין תקשורת עם השרת. בדקו את החיבור ונסו שוב.',
  400: 'הבקשה אינה תקינה.',
  401: 'פג תוקף ההתחברות. יש להתחבר מחדש.',
  403: 'הבקשה לא ניתנת לביצוע.',
  404: 'הבקשה לא ניתנת לביצוע.',
  405: 'הבקשה לא ניתנת לביצוע.',
  409: 'הנתונים השתנו בינתיים. הם נטענו מחדש - אפשר לנסות שוב.',
  422: 'אחד או יותר מהנתונים שנשלחו אינו תקין.',
  429: 'בקשות מרובות לשרת. נא לנסות שוב מאוחר יותר.',
  500: 'אירעה שגיאה בשרת. נסו שוב מאוחר יותר.',
};

function fallbackFor(status) {
  return FALLBACK_MESSAGE[status] ?? (status >= 500 ? FALLBACK_MESSAGE[500] : 'הפעולה נכשלה.');
}

export class ApiError extends Error {

  constructor(status, message, fieldErrors = {}, retryAfter = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.retryAfter = retryAfter;
  }

  get unauthenticated() {
    return this.status === 401;
  }
  get denied() {
    return this.status === 403 || this.status === 404 || this.status === 405;
  }
  get stale() {
    return this.status === 409;
  }
  get invalid() {
    return this.status === 422;
  }
  get offline() {
    return this.status === 0;
  }
  get throttled() {
    return this.status === 429;
  }
}

const DEFAULT_RETRY_AFTER_S = 60;
const MAX_RETRY_AFTER_MS = 10 * 60_000;

/** How long a 429 asks to wait, in ms: its Retry-After, at least a second, a minute when it gave none, ten minutes at most. */
export function retryAfterMs(seconds) {
  const wait = Number.isFinite(seconds) && seconds >= 0 ? seconds : DEFAULT_RETRY_AFTER_S;
  return Math.min(Math.max(wait, 1) * 1000, MAX_RETRY_AFTER_MS);
}

function firstHebrewFieldError(errors) {
  if (!errors || typeof errors !== 'object') return null;
  for (const list of Object.values(errors)) {
    const first = Array.isArray(list) ? list[0] : list;
    if (typeof first === 'string' && HEBREW.test(first)) return first;
  }
  return null;
}

function normalizeFieldErrors(errors) {
  if (!errors || typeof errors !== 'object') return {};
  const out = {};
  for (const [key, value] of Object.entries(errors)) {
    out[key] = (Array.isArray(value) ? value : [value]).filter((v) => typeof v === 'string');
  }
  return out;
}

export function toApiError(error, fallbackMessage) {
  if (error instanceof ApiError) return error;

  if (!axios.isAxiosError(error)) {
    return new ApiError(0, error instanceof Error && HEBREW.test(error.message) ? error.message : (fallbackMessage ?? FALLBACK_MESSAGE[0]));
  }

  const response = (error).response;
  if (!response) return new ApiError(0, FALLBACK_MESSAGE[0]);

  const { status, data, headers } = response;
  let message = null;

  if (typeof data === 'string') {
    message = HEBREW.test(data) && data.length < 300 ? data.trim() : null;
  } else if (data && typeof data === 'object') {
    const body = data;
    if (typeof body.message === 'string' && HEBREW.test(body.message)) message = body.message;
    message ??= firstHebrewFieldError(body.errors);
  }

  const wait = Number(headers?.['retry-after']);
  return new ApiError(status, message ?? fallbackFor(status), normalizeFieldErrors((data)?.errors), Number.isFinite(wait) && wait >= 0 ? wait : null);
}

http.interceptors.request.use((config) => {
  // tutorial mode: answered locally with dummy data, never sent (lib/tutorialMode.js)
  if (isTutorialMode()) {
    config.adapter = tutorialAdapter();
    return config;
  }
  const body = typeof config.data === 'string' ? config.data : config.data instanceof FormData ? '' : JSON.stringify(config.data ?? {});
  if (`${config.url ?? ''}${JSON.stringify(config.params ?? {})}${body}`.includes(TUTORIAL_ID_MARK)) {
    throw new ApiError(0, 'פעולה ממדריך שהסתיים לא נשלחה.');
  }
  const header = viewAsHeader(readViewAs());
  if (header) config.headers.set(VIEW_AS_HEADER, header);
  return config;
});

let onUnauthorized = null;

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

http.interceptors.response.use(
  (response) => {
    if (response.config) rememberConfig(response.config, response.data); // for the tutorials: they never ask the server
    return response;
  },
  async (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);
    const body = axios.isAxiosError(error) ? error.response?.data : undefined;
    if (typeof Blob !== 'undefined' && body instanceof Blob) {
      try {
        error.response.data = JSON.parse(await body.text());
      } catch {
      }
    }
    const apiError = toApiError(error);
    const url = axios.isAxiosError(error) ? (error.config?.url ?? '') : '';
    if (apiError.unauthenticated && !url.endsWith('/login')) onUnauthorized?.();
    if (axios.isAxiosError(error) && error.response?.data?.code === 'view_as_invalid' && readViewAs()) endViewAs();
    return Promise.reject(apiError);
  },
);

export function cleanParams(params) {
  if (!params) return undefined;
  const out = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '' || value === false) continue;
    if (Array.isArray(value)) {
      if (value.length) out[key] = value.join(',');
    } else if (value === true) {
      out[key] = 1;
    } else {
      out[key] = value;
    }
  }
  return out;
}

export async function getData(url, params, signal) {
  const response = await http.get(url, { params: cleanParams(params), signal });
  return response.data.data;
}

export async function getPage(url, params, signal) {
  const response = await http.get(url, { params: cleanParams(params), signal });
  return response.data;
}

export async function send(
  method,
  url,
  body,
  config,
) {
  const response = await http.request({ method, url, data: body, ...config });
  return response.data && typeof response.data === 'object' ? response.data : ({ data: undefined });
}
