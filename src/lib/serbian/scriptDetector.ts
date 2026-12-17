export type ScriptCheckStatus = 'ok' | 'wrong_script' | 'missing_diacritic';

export interface ScriptCheckResult {
  status: ScriptCheckStatus;
  message?: string;
}

const LATIN_LETTER_RE = /[A-Za-zČčĆćĐđŠšŽž]/;
const CYRILLIC_LETTER_RE = /[\u0400-\u04FF]/;

const DIACRITIC_TO_ASCII: Record<string, string> = {
  č: 'c',
  ć: 'c',
  đ: 'd',
  š: 's',
  ž: 'z',
  Č: 'C',
  Ć: 'C',
  Đ: 'D',
  Š: 'S',
  Ž: 'Z',
};

function stripSerbianDiacritics(text: string): string {
  return Array.from(text)
    .map((ch) => DIACRITIC_TO_ASCII[ch] ?? ch)
    .join('');
}

/**
 * Real-time OS keyboard script-mismatch and diacritic detector.
 *
 * - On every keystroke (isSubmit = false): blocks wrong script without penalizing XP.
 * - On submit (isSubmit = true): additionally checks for missing Serbian Latin diacritics
 *   (e.g., typing "caj" instead of "čaj" or "djak" instead of "đak").
 */
export function detectScriptMismatch(
  input: string,
  expectedScript: 'cyrillic' | 'latin',
  expectedAnswer: string,
  isSubmit = false
): ScriptCheckResult {
  if (!input) {
    return { status: 'ok' };
  }

  if (expectedScript === 'cyrillic' && LATIN_LETTER_RE.test(input)) {
    return {
      status: 'wrong_script',
      message:
        'Cyrillic expected — switch OS keyboard to Serbian Cyrillic (Win+Space / Alt+Shift)',
    };
  }

  if (expectedScript === 'latin' && CYRILLIC_LETTER_RE.test(input)) {
    return {
      status: 'wrong_script',
      message:
        'Latin expected — switch OS keyboard to Serbian Latin (Win+Space / Alt+Shift)',
    };
  }

  if (isSubmit && expectedScript === 'latin') {
    const cleanInput = input.trim().toLowerCase();
    const cleanExpected = expectedAnswer.trim().toLowerCase();

    if (cleanInput !== cleanExpected) {
      const asciiInput = stripSerbianDiacritics(cleanInput);
      const asciiExpected = stripSerbianDiacritics(cleanExpected);
      const djNormalizedInput = asciiInput.replace(/dj/g, 'd');

      if (asciiInput === asciiExpected || djNormalizedInput === asciiExpected) {
        const expectedChars = Array.from(cleanExpected);
        const inputChars = Array.from(cleanInput);
        const mismatches: string[] = [];

        let inIdx = 0;
        for (let expIdx = 0; expIdx < expectedChars.length; expIdx++) {
          const expCh = expectedChars[expIdx];
          const gotCh = inputChars[inIdx];

          if (expCh === 'đ' && gotCh === 'd' && inputChars[inIdx + 1] === 'j') {
            if (!mismatches.includes('đ, not dj')) {
              mismatches.push('đ, not dj');
            }
            inIdx += 2;
            continue;
          }

          if (expCh in DIACRITIC_TO_ASCII && gotCh && gotCh !== expCh) {
            const pair = `${expCh}, not ${gotCh}`;
            if (!mismatches.includes(pair)) {
              mismatches.push(pair);
            }
          }
          inIdx += 1;
        }

        const detail =
          mismatches.length > 0
            ? `Check diacritics: expected ${mismatches.join('; ')}`
            : 'Check Serbian diacritics (č, ć, đ, š, ž)';

        return {
          status: 'missing_diacritic',
          message: detail,
        };
      }
    }
  }

  return { status: 'ok' };
}
