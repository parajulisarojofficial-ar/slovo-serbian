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
const PAIRED_SLASH_RE = /([\u0400-\u04FF]+)\/([A-Za-zČĆĐŠŽčćđšž]+)/g;
const STANDALONE_CYRILLIC_RUN_RE = /[\u0400-\u04FF]+(?:\s+[\u0400-\u04FF]+)*/g;
const CONTRAST_PAIR_RE =
  /(?<![A-Za-zČĆĐŠŽčćđšž])(Dž|Lj|Nj|[ČĆĐŠŽčćđšž])\s+vs\.\s+(Dž|Lj|Nj|[A-Za-zČĆĐŠŽčćđšž]+)(?![A-Za-zČĆĐŠŽčćđšž])/g;

/**
 * Adapts mixed English/Serbian UI strings (unit titles, subtitles, grammar points,
 * pronunciation notes) so every Serbian letter, range, contrast, or phrase stays
 * synchronized with the global script switcher (Ћирилица / Latinica / Dual).
 */
export function formatScriptCopy(text: string, mode: ScriptMode): string {
  if (!text) return text;

  // 1. Protect paired notations like Љ/Lj, Ч/Č, А/A using temporary tokens
  const protectedTokens: string[] = [];
  const stash = (rendered: string): string => {
    const id = protectedTokens.length;
    protectedTokens.push(rendered);
    return `\uE000${id}\uE001`;
  };

  let out = text.replace(PAIRED_SLASH_RE, (_m, cyr: string, lat: string) => {
    if (mode === 'cyrillic') return stash(cyr);
    if (mode === 'latin') return stash(lat);
    return stash(`${cyr}/${lat}`);
  });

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
