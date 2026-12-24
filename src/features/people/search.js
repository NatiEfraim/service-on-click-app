export const MAX_SEARCH_DIGITS = 9;

const PATH_CHARS = /[/\\?#%]/g;

export function parseSearch(raw) {
  const words = raw.replace(PATH_CHARS, '').trim().split(/\s+/).filter(Boolean);
  const identifier = words.join('');
  const query = words.join(' ');
  if (!identifier) return { kind: 'all', identifier: '', query: '', words: [] };

  if (/^\d+$/.test(identifier)) {
    if (identifier.length > MAX_SEARCH_DIGITS) {
      return { kind: 'invalid', identifier, query, words, message: `מספר אישי או מספר זהות כולל עד ${MAX_SEARCH_DIGITS} ספרות.` };
    }
    return { kind: 'number', identifier, query, words };
  }
  return { kind: 'name', identifier, query, words };
}

const squash = (value) => (value ?? '').replace(/\s+/g, '').toLowerCase();
const isDigits = (word) => /^\d+$/.test(word);

export function matchesSearch(person, search) {
  switch (search.kind) {
    case 'all':
      return true;
    case 'invalid':
      return false;
    default: {
      const name = (person.name ?? '').toLowerCase();
      const numbers = [person.personalNumber, person.personalId].filter(Boolean).map(String);
      const everyWord = search.words.every(
        (word) => name.includes(word.toLowerCase()) || (isDigits(word) && numbers.some((number) => number.includes(word))),
      );
      return everyWord || squash(person.name).includes(search.identifier.toLowerCase());
    }
  }
}
