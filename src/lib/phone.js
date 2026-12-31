import { cleanPhone } from './mobileSync';

const PHONE_DIGITS = 10;
const PHONE = /^(05\d|07[2-9]|0[23489])(\d{1,7})$/;
const NOT_JUST_A_NUMBER = /[^\d\s()+.-]/;

const digitsOf = (value) => String(value ?? '').replace(/\D/g, '');

export const isPhoneKey = (key) => key === 'phone' || key === 'contact_phone' || /טלפון|חמ"ל/.test(key);

export function fmtPhone(value) {
  const text = String(value ?? '').trim();
  if (NOT_JUST_A_NUMBER.test(text)) return text;
  const [, area, number] = PHONE.exec(cleanPhone(text)) ?? [];
  return number?.length === 7 ? `${area}-${number}` : text;
}

export function typedPhone(value) {
  const text = String(value ?? '');
  return /\D/.test(text) ? fmtPhone(text) : text.replace(PHONE, '$1-$2');
}

export function editPhone(text, caret, { before = '', forward = false } = {}) {
  const typed = digitsOf(text);
  const local = typed.length > PHONE_DIGITS ? cleanPhone(typed) : typed;
  const held = digitsOf(before);
  const digits = local.length > PHONE_DIGITS && held.length === PHONE_DIGITS ? held : local.slice(0, PHONE_DIGITS);
  const shown = typedPhone(digits);

  let at = shown.length;
  for (let after = digitsOf(text.slice(caret)).length; after > 0 && at > 0; at -= 1) if (shown[at - 1] !== '-') after -= 1;
  if (!forward && shown[at - 1] === '-') at -= 1;
  return { digits, shown, caret: at };
}
