export const MAX_SEARCH_DIGITS = 9;

const PATH_CHARS = /[/\\?#%]/g;

// `identifier`: the search with its spaces left out - what the 9-digit check reads.
// `query`: what the server is asked for ("כל המשתמשים"): the words, one space between them. A server that matches
//          word by word uses them; one that does not drops the spaces itself, as it always did.
// `words`: what the role holders - all loaded already - are filtered by here, word by word.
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

// Any part counts, not only the start: every word typed is somewhere in the name, in any order - or, for a word of
// digits, inside the personal number or the ID number; or the whole search, spaces left out, is inside the name with
// its spaces left out. "חיים מססה" finds "נתן חיים מססה"; "0738" and "107" find 99810738.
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
