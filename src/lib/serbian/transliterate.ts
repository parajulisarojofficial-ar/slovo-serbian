const CYRILLIC_SINGLE_MAP: Record<string, string> = {
  А: 'A',
  Б: 'B',
  В: 'V',
  Г: 'G',
  Д: 'D',
  Ђ: 'Đ',
  Е: 'E',
  Ж: 'Ž',
  З: 'Z',
  И: 'I',
  Ј: 'J',
  К: 'K',
  Л: 'L',
  М: 'M',
  Н: 'N',
  О: 'O',
  П: 'P',
  Р: 'R',
  С: 'S',
  Т: 'T',
  Ћ: 'Ć',
  У: 'U',
  Ф: 'F',
  Х: 'H',
  Ц: 'C',
  Ч: 'Č',
  Ш: 'Š',
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  ђ: 'đ',
  е: 'e',
  ж: 'ž',
  з: 'z',
  и: 'i',
  ј: 'j',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  ћ: 'ć',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'c',
  ч: 'č',
  ш: 'š',
};

const CYRILLIC_DIGRAPH_LOWER: Record<string, string> = {
  љ: 'lj',
  њ: 'nj',
  џ: 'dž',
};

const CYRILLIC_DIGRAPH_TITLE: Record<string, string> = {
  Љ: 'Lj',
  Њ: 'Nj',
  Џ: 'Dž',
};

const CYRILLIC_DIGRAPH_UPPER: Record<string, string> = {
  Љ: 'LJ',
  Њ: 'NJ',
  Џ: 'DŽ',
};

const UPPER_CYRILLIC_RE = /^[А-ШЂЈЉЊЋЏ]$/;
const LOWER_CYRILLIC_RE = /^[а-шђјљњћџ]$/;

const LATIN_DIGRAPHS: Array<[string, string]> = [
  ['LJ', 'Љ'],
  ['Lj', 'Љ'],
  ['lj', 'љ'],
  ['NJ', 'Њ'],
  ['Nj', 'Њ'],
  ['nj', 'њ'],
  ['DŽ', 'Џ'],
  ['Dž', 'Џ'],
  ['dž', 'џ'],
];

const LATIN_SINGLE_MAP: Record<string, string> = {
  A: 'А',
  B: 'Б',
  V: 'В',
  G: 'Г',
  D: 'Д',
  Đ: 'Ђ',
  E: 'Е',
  Ž: 'Ж',
  Z: 'З',
  I: 'И',
  J: 'Ј',
  K: 'К',
  L: 'Л',
  M: 'М',
  N: 'Н',
  O: 'О',
  P: 'П',
  R: 'Р',
  S: 'С',
  T: 'Т',
  Ć: 'Ћ',
  U: 'У',
  F: 'Ф',
  H: 'Х',
  C: 'Ц',
  Č: 'Ч',
  Š: 'Ш',
  a: 'а',
  b: 'б',
  v: 'в',
  g: 'г',
  d: 'д',
  đ: 'ђ',
  e: 'е',
  ž: 'ж',
  z: 'з',
  i: 'и',
  j: 'ј',
  k: 'к',
  l: 'л',
  m: 'м',
  n: 'н',
  o: 'о',
  p: 'п',
  r: 'р',
  s: 'с',
  t: 'т',
  ć: 'ћ',
  u: 'у',
  f: 'ф',
  h: 'х',
  c: 'ц',
  č: 'ч',
  š: 'ш',
};

/**
 * Deterministically converts Serbian Cyrillic text to Serbian Latin.
 * Handles Lj/LJ, Nj/NJ, Dž/DŽ casing and preserves punctuation, digits, underscores, and whitespace.
 */
export function cyrillicToLatin(text: string): string {
  const chars = Array.from(text);
  let result = '';

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];

    if (ch in CYRILLIC_DIGRAPH_LOWER) {
      result += CYRILLIC_DIGRAPH_LOWER[ch];
      continue;
    }

    if (ch in CYRILLIC_DIGRAPH_UPPER) {
      const prev = i > 0 ? chars[i - 1] : '';
      const next = i < chars.length - 1 ? chars[i + 1] : '';
      const nextIsUpper = UPPER_CYRILLIC_RE.test(next);
      const nextIsLower = LOWER_CYRILLIC_RE.test(next);
      const prevIsUpper = UPPER_CYRILLIC_RE.test(prev);

      if (nextIsUpper || (!nextIsLower && prevIsUpper)) {
        result += CYRILLIC_DIGRAPH_UPPER[ch];
      } else {
        result += CYRILLIC_DIGRAPH_TITLE[ch];
      }
      continue;
    }

    result += CYRILLIC_SINGLE_MAP[ch] ?? ch;
  }

  return result;
}

/**
 * Deterministically converts Serbian Latin text to Serbian Cyrillic.
 * Handles digraphs (Lj/LJ/lj, Nj/NJ/nj, Dž/DŽ/dž) before single letters.
 */
export function latinToCyrillic(text: string): string {
  let result = '';
  let i = 0;

  while (i < text.length) {
    const pair = text.slice(i, i + 2);
    let matchedDigraph = false;

    for (const [lat, cyr] of LATIN_DIGRAPHS) {
      if (pair === lat) {
        result += cyr;
        i += 2;
        matchedDigraph = true;
        break;
      }
    }

    if (matchedDigraph) continue;

    const ch = text[i];
    result += LATIN_SINGLE_MAP[ch] ?? ch;
    i += 1;
  }

  return result;
}
