import type { ScriptMode } from '../../types/curriculum';
import { cyrillicToLatin, latinToCyrillic } from './transliterate';

export interface TimeGreeting {
  english: string;
  cyrillic: string;
  latin: string;
}

/**
 * Derives both English and Serbian time-of-day greetings from the exact same
 * local-hour branches so they never contradict one another:
 * - 05:00–11:59: Good morning / Добро јутро / Dobro jutro
 * - 12:00–17:59: Good afternoon / Добар дан / Dobar dan
 * - 18:00–21:59: Good evening / Добро вече / Dobro veče
 * - 22:00–04:59: Good night / Лаку ноћ / Laku noć
 */
export function getTimeGreeting(date: Date = new Date()): TimeGreeting {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) {
    return {
      english: 'Good morning',
      cyrillic: 'Добро јутро',
      latin: 'Dobro jutro',
    };
  }
  if (hour >= 12 && hour < 18) {
    return {
      english: 'Good afternoon',
      cyrillic: 'Добар дан',
      latin: 'Dobar dan',
    };
  }
  if (hour >= 18 && hour < 22) {
    return {
      english: 'Good evening',
      cyrillic: 'Добро вече',
      latin: 'Dobro veče',
    };
  }
  return {
    english: 'Good night',
    cyrillic: 'Лаку ноћ',
    latin: 'Laku noć',
  };
}

export const getTimeOfDayGreeting = getTimeGreeting;

export function formatBilingual(
  cyrillic: string,
  latin: string,
  mode: ScriptMode
): string {
  if (mode === 'cyrillic') return cyrillic;
  if (mode === 'latin') return latin;
  return cyrillic === latin ? cyrillic : `${cyrillic} / ${latin}`;
}

const CYRILLIC_RANGE_RE = /([\u0400-\u04FF])([–-])([\u0400-\u04FF])/g;
const CYRILLIC_BEFORE_SLASH_RE =
  /(-?[\u0400-\u04FF]+(?:(?:,\s+|\s+|[–—-])-?[\u0400-\u04FF]+)*-?[?!]?)\//g;
const STANDALONE_CYRILLIC_RUN_RE = /[\u0400-\u04FF]+(?:\s+[\u0400-\u04FF]+)*/g;
const CONTRAST_PAIR_RE =
  /(?<![A-Za-zČĆĐŠŽčćđšž])(Dž|Lj|Nj|[ČĆĐŠŽčćđšž])\s+vs\.\s+(Dž|Lj|Nj|[A-Za-zČĆĐŠŽčćđšž]+)(?![A-Za-zČĆĐŠŽčćđšž])/g;

const LATIN_LETTER_RE = /[A-Za-zČĆĐŠŽčćđšž]/;

/**
 * Matches exact single- or multi-word `Cyrillic/Latin` bilingual pairs using
 * deterministic `cyrillicToLatin()` prefix checking so multi-word phrases like
 * `Ја сам студент/Ja sam student` or `Како се зовеш?/Kako se zoveš?` never
 * split mid-phrase or consume trailing English prose.
 */
function replacePairedBilingualTokens(
  input: string,
  mode: ScriptMode,
  stash: (rendered: string) => string
): string {
  let out = '';
  let cursor = 0;
  CYRILLIC_BEFORE_SLASH_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = CYRILLIC_BEFORE_SLASH_RE.exec(input)) !== null) {
    const matchStart = match.index;
    const slashPos = matchStart + match[1].length;
    if (matchStart < cursor) continue;

    const cyrChunk = match[1];
    const afterSlash = input.slice(slashPos + 1);

    // Split cyrChunk into candidate suffixes (longest first) so leading standalone
    // Cyrillic words before a single-word pair remain intact if needed.
    const wordStarts: number[] = [0];
    for (let i = 0; i < cyrChunk.length - 1; i++) {
      if (/\s/.test(cyrChunk[i]) && !/\s/.test(cyrChunk[i + 1])) {
        wordStarts.push(i + 1);
      }
    }

    let matchedPair: { prefixCyr: string; pairCyr: string; pairLat: string; endPos: number } | null =
      null;

    for (const startOffset of wordStarts) {
      const candidateCyr = cyrChunk.slice(startOffset);
      const expectedLat = cyrillicToLatin(candidateCyr);
      if (!expectedLat) continue;

      const latSlice = afterSlash.slice(0, expectedLat.length);
      const boundaryChar = afterSlash[expectedLat.length] ?? '';
      if (
        latSlice.toLowerCase() === expectedLat.toLowerCase() &&
        (!boundaryChar || !LATIN_LETTER_RE.test(boundaryChar))
      ) {
        matchedPair = {
          prefixCyr: cyrChunk.slice(0, startOffset),
          pairCyr: candidateCyr,
          pairLat: latSlice,
          endPos: slashPos + 1 + expectedLat.length,
        };
        break;
      }
    }

    if (!matchedPair) {
      continue;
    }

    out += input.slice(cursor, matchStart) + matchedPair.prefixCyr;
    const isMultiWord = /\s/.test(matchedPair.pairCyr);
    if (mode === 'cyrillic') {
      out += stash(matchedPair.pairCyr);
    } else if (mode === 'latin') {
      out += stash(matchedPair.pairLat);
    } else {
      out += stash(
        isMultiWord
          ? `${matchedPair.pairCyr} / ${matchedPair.pairLat}`
          : `${matchedPair.pairCyr}/${matchedPair.pairLat}`
      );
    }
    cursor = matchedPair.endPos;
    CYRILLIC_BEFORE_SLASH_RE.lastIndex = cursor;
  }

  out += input.slice(cursor);
  return out;
}

/**
 * Adapts mixed English/Serbian UI strings (unit titles, subtitles, grammar points,
 * pronunciation notes) so every Serbian letter, range, contrast, or phrase stays
 * synchronized with the global script switcher (Ћирилица / Latinica / Dual).
 */
export function formatScriptCopy(text: string, mode: ScriptMode): string {
  if (!text) return text;

  // 1. Protect paired notations like Љ/Lj, Ч/Č, Ја сам студент/Ja sam student
  const protectedTokens: string[] = [];
  const stash = (rendered: string): string => {
    const id = protectedTokens.length;
    protectedTokens.push(rendered);
    return `\uE000${id}\uE001`;
  };

  let out = replacePairedBilingualTokens(text, mode, stash);

  // 2. Adapt Cyrillic letter ranges like А–Ш
  out = out.replace(
    CYRILLIC_RANGE_RE,
    (_m, start: string, dash: string, end: string) => {
      const cyrRange = `${start}${dash}${end}`;
      const latRange = `${cyrillicToLatin(start)}${dash}${cyrillicToLatin(end)}`;
      if (mode === 'cyrillic') return stash(cyrRange);
      if (mode === 'latin') return stash(latRange);
      return stash(`${cyrRange} / ${latRange}`);
    }
  );

  // 3. Adapt Latin-written sound contrast pairs like "Č vs. Ć", "Dž vs. Đ", "Š vs. S"
  out = out.replace(CONTRAST_PAIR_RE, (_m, left: string, right: string) => {
    const leftCyr = latinToCyrillic(left);
    const rightCyr = latinToCyrillic(right);
    if (mode === 'cyrillic') return stash(`${leftCyr} vs. ${rightCyr}`);
    if (mode === 'latin') return stash(`${left} vs. ${right}`);
    return stash(`${leftCyr}/${left} vs. ${rightCyr}/${right}`);
  });

  // 4. Adapt remaining standalone Cyrillic tokens/phrases (avoiding "В=V" equality mappings)
  out = out.replace(
    STANDALONE_CYRILLIC_RUN_RE,
    (match: string, offset: number, full: string) => {
      const nextChar = full[offset + match.length] ?? '';
      if (mode === 'cyrillic') return match;
      const lat = cyrillicToLatin(match);
      if (mode === 'latin') {
        if (nextChar === '=') return match;
        return lat;
      }
      // Dual mode: show paired form unless already part of an explicit "В=V" mapping
      if (nextChar === '=') return match;
      if (lat.toLowerCase() === match.toLowerCase()) return match;
      return `${match}/${lat}`;
    }
  );

  // 5. Restore protected tokens
  out = out.replace(/\uE000(\d+)\uE001/g, (_m, idx: string) => {
    return protectedTokens[Number(idx)] ?? '';
  });

  return out;
}
