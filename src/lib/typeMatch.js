// Hebrew-friendly search over the request-type catalog: ignores niqqud, geresh / quote marks, final letters,
// case, spaces and dashes. Pure functions only (tested in typeMatch.test.js).

const SKIP = /[֑-ׇ'"`׳״\s\-_.,()/]/;
const FINALS = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };

// The normalised text plus, for each of its characters, the index it came from in the original string.
export function normalizeIndexed(text) {
  const source = String(text ?? '');
  let out = '';
  const map = [];
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (SKIP.test(char)) continue;
    out += (FINALS[char] ?? char).toLowerCase();
    map.push(index);
  }
  return { text: out, map };
}

export const normalize = (text) => normalizeIndexed(text).text;

// Where the query sits in the original string, as [start, end) or null.
function rangeIn(original, query) {
  const { text, map } = normalizeIndexed(original);
  const at = text.indexOf(query);
  if (at < 0) return null;
  return { at, start: map[at], end: map[at + query.length - 1] + 1, length: text.length };
}

const startsWord = (original, start) => start === 0 || /\s|[-/(]/.test(original[start - 1]);

// Lower is better: exact name, name prefix, word inside the name, anywhere in the name, description / keywords, category.
export function scoreType(type, path, query) {
  const name = rangeIn(type.name, query);
  if (name) {
    const score = name.at === 0 ? (name.length === query.length ? 0 : 1) : startsWord(type.name, name.start) ? 2 : 3;
    return { score, range: [name.start, name.end] };
  }
  const extra = [type.description, ...(Array.isArray(type.keywords) ? type.keywords : [])].filter(Boolean);
  if (extra.some((text) => normalize(text).includes(query))) return { score: 4, range: null };
  if (path.some((text) => normalize(text).includes(query))) return { score: 5, range: null };
  return null;
}

// Every type of every topic that matches, best first (ties keep the catalog order).
export function matchTypes(topics, rawQuery) {
  const query = normalize(rawQuery);
  if (!query) return [];
  const hits = [];
  for (const topic of topics ?? []) {
    for (const group of topic.groups ?? []) {
      for (const type of group.types ?? []) {
        const found = scoreType(type, [topic.name, group.name], query);
        if (found) hits.push({ type, topic, group, path: `${topic.name} › ${group.name}`, ...found, order: hits.length });
      }
    }
  }
  return hits.sort((a, b) => a.score - b.score || a.order - b.order);
}

// Splits a name around the matched range, for highlighting: [before, match, after].
export function splitHighlight(text, range) {
  if (!range) return [text, '', ''];
  return [text.slice(0, range[0]), text.slice(range[0], range[1]), text.slice(range[1])];
}
