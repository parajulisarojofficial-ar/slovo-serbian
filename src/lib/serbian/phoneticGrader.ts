import { cyrillicToLatin } from './transliterate';

export type PhoneticGrade = 'pass' | 'close' | 'fail';

export interface DiffToken {
  char: string;
  status: 'match' | 'mismatch' | 'missing' | 'extra';
  expected?: string;
}

export interface PhoneticGradeResult {
  grade: PhoneticGrade;
  score: number;
  bestTranscript: string;
  normalizedTarget: string;
  normalizedHeard: string;
  diff: DiffToken[];
}

export function normalizeSerbianForSpeech(text: string): string {
  return cyrillicToLatin(text)
    .toLowerCase()
    .replace(/[.,!?;:"'()[\]{}«»—–\-_]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;

  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0)
  );

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }

  return dp[m][n];
}

/**
 * Computes character-level alignment between heard transcript and target
 * so the UI can highlight exact character/diacritic differences (e.g., c vs č).
 */
export function computeCharDiff(heard: string, target: string): DiffToken[] {
  const a = Array.from(heard);
  const b = Array.from(target);
  const m = a.length;
  const n = b.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0)
  );

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }

  const tokens: DiffToken[] = [];
  let i = m;
  let j = n;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
      tokens.push({ char: a[i - 1], status: 'match' });
      i--;
      j--;
    } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      tokens.push({ char: a[i - 1], status: 'mismatch', expected: b[j - 1] });
      i--;
      j--;
    } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
      tokens.push({ char: a[i - 1], status: 'extra' });
      i--;
    } else {
      tokens.push({ char: b[j - 1], status: 'missing', expected: b[j - 1] });
      j--;
    }
  }

  return tokens.reverse();
}

/**
 * Evaluates all Web Speech API candidate transcripts (maxAlternatives = 3)
 * against the target Serbian word/phrase and returns the best phonetic score.
 */
export function gradePronunciation(
  target: string,
  alternatives: string[]
): PhoneticGradeResult {
  const normalizedTarget = normalizeSerbianForSpeech(target);

  if (!alternatives.length || !normalizedTarget) {
    return {
      grade: 'fail',
      score: 0,
      bestTranscript: '',
      normalizedTarget,
      normalizedHeard: '',
      diff: computeCharDiff('', normalizedTarget),
    };
  }

  let bestScore = -1;
  let bestRaw = alternatives[0];
  let bestNormalized = '';

  for (const raw of alternatives) {
    const norm = normalizeSerbianForSpeech(raw);
    const maxLen = Math.max(norm.length, normalizedTarget.length);
    const dist = levenshteinDistance(norm, normalizedTarget);
    const score = maxLen === 0 ? 1 : Math.max(0, 1 - dist / maxLen);

    if (score > bestScore) {
      bestScore = score;
      bestRaw = raw;
      bestNormalized = norm;
    }
  }

  const roundedScore = Math.round(bestScore * 1000) / 1000;
  let grade: PhoneticGrade = 'fail';
  if (roundedScore >= 0.85) {
    grade = 'pass';
  } else if (roundedScore >= 0.65) {
    grade = 'close';
  }

  return {
    grade,
    score: roundedScore,
    bestTranscript: bestRaw,
    normalizedTarget,
    normalizedHeard: bestNormalized,
    diff: computeCharDiff(bestNormalized, normalizedTarget),
  };
}
