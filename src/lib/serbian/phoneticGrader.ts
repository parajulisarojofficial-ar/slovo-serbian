import { cyrillicToLatin } from './transliterate';

export const PASS_THRESHOLD_PERCENT = 85;
export const CLOSE_THRESHOLD_PERCENT = 65;

export type PhoneticGrade = 'pass' | 'close' | 'fail';

export interface DiffToken {
  char: string;
  status: 'match' | 'mismatch' | 'missing' | 'extra';
  expected?: string;
}

export interface PhoneticGradeResult {
  grade: PhoneticGrade;
  score: number;
  scorePercent: number;
  canAdvance: boolean;
  passThreshold: number;
  feedbackTip: string;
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

const SERBIAN_DIGIT_WORDS: Array<[RegExp, string, RegExp]> = [
  [/\b1000\b/g, 'hiljadu', /\bhiljadu\b/],
  [/\b100\b/g, 'sto', /\bsto\b/],
  [/\b50\b/g, 'pedeset', /\bpedeset\b/],
  [/\b20\b/g, 'dvadeset', /\bdvadeset\b/],
  [/\b12\b/g, 'dvanaest', /\bdvanaest\b/],
  [/\b11\b/g, 'jedanaest', /\bjedanaest\b/],
  [/\b10\b/g, 'deset', /\bdeset\b/],
  [/\b9\b/g, 'devet', /\bdevet\b/],
  [/\b8\b/g, 'osam', /\bosam\b/],
  [/\b7\b/g, 'sedam', /\bsedam\b/],
  [/\b6\b/g, 'šest', /\bšest\b/],
  [/\b5\b/g, 'pet', /\bpet\b/],
  [/\b4\b/g, 'četiri', /\bčetiri\b/],
  [/\b3\b/g, 'tri', /\btri\b/],
  [/\b2\b/g, 'dve', /\bdve\b/],
  [/\b2\b/g, 'dva', /\bdva\b/],
  [/\b1\b/g, 'jednu', /\bjednu\b/],
  [/\b1\b/g, 'jedna', /\bjedna\b/],
  [/\b1\b/g, 'jedno', /\bjedno\b/],
  [/\b1\b/g, 'jedan', /\bjedan\b/],
];

/**
 * Normalizes known sr-RS Web Speech API orthographic variations that are
 * phonetically identical to the Serbian target (e.g., "100" -> "sto",
 * "2" -> "dva"/"dve", "7" -> "sedam", "dj" -> "đ").
 */
function normalizeCandidateForTarget(
  normCandidate: string,
  normTarget: string
): string {
  let adjusted = normCandidate;

  for (const [digitRe, word, targetWordRe] of SERBIAN_DIGIT_WORDS) {
    if (targetWordRe.test(normTarget)) {
      adjusted = adjusted.replace(digitRe, word);
    }
  }

  if (normTarget.includes('đ')) {
    adjusted = adjusted.replace(/dj/g, 'đ');
  }

  return adjusted;
}

function buildFeedbackTip(
  scorePercent: number,
  diff: DiffToken[]
): string {
  if (scorePercent === 100) {
    return 'Exact pronunciation match.';
  }
  if (scorePercent >= PASS_THRESHOLD_PERCENT) {
    return 'Clear pronunciation — 85% threshold met.';
  }

  const diacriticMismatch = diff.find(
    (tok) =>
      tok.status === 'mismatch' &&
      tok.expected &&
      /[čćđšž]/.test(tok.expected)
  );
  if (diacriticMismatch && diacriticMismatch.expected) {
    return `Listen for the Serbian “${diacriticMismatch.expected}” sound instead of “${diacriticMismatch.char}”.`;
  }

  const firstMismatch = diff.find((tok) => tok.status === 'mismatch' && tok.expected);
  if (firstMismatch && firstMismatch.expected) {
    return `Articulate “${firstMismatch.expected}” clearly instead of “${firstMismatch.char}” to reach ${PASS_THRESHOLD_PERCENT}%.`;
  }

  const missingChars = diff
    .filter((tok) => tok.status === 'missing')
    .map((tok) => tok.char)
    .join('');
  if (missingChars) {
    return `Pronounce the full word clearly — missed “${missingChars}”.`;
  }

  if (scorePercent >= CLOSE_THRESHOLD_PERCENT) {
    return `Almost there (${scorePercent}%). Play Slow 0.7x audio and repeat clearly to reach ${PASS_THRESHOLD_PERCENT}%.`;
  }

  return `Play Slow 0.7x audio, match each syllable, and score at least ${PASS_THRESHOLD_PERCENT}% to continue.`;
}

/**
 * Evaluates all Web Speech API candidate transcripts against the target
 * Serbian word/phrase and returns the best phonetic score out of 100%.
 */
export function gradePronunciation(
  target: string,
  alternatives: string[]
): PhoneticGradeResult {
  const normalizedTarget = normalizeSerbianForSpeech(target);

  if (!alternatives.length || !normalizedTarget) {
    const diff = computeCharDiff('', normalizedTarget);
    return {
      grade: 'fail',
      score: 0,
      scorePercent: 0,
      canAdvance: false,
      passThreshold: PASS_THRESHOLD_PERCENT,
      feedbackTip: buildFeedbackTip(0, diff),
      bestTranscript: '',
      normalizedTarget,
      normalizedHeard: '',
      diff,
    };
  }

  let bestScore = -1;
  let bestRaw = alternatives[0];
  let bestNormalized = '';

  const targetWords = normalizedTarget.split(' ').filter(Boolean);

  for (const raw of alternatives) {
    const baseNorm = normalizeSerbianForSpeech(raw);
    const norm = normalizeCandidateForTarget(baseNorm, normalizedTarget);

    const maxLen = Math.max(norm.length, normalizedTarget.length);
    const dist = levenshteinDistance(norm, normalizedTarget);
    const fullScore = maxLen === 0 ? 1 : Math.max(0, 1 - dist / maxLen);

    let candidateScore = fullScore;
    let candidateHeard = norm;

    // Allow a lightly penalized window match if STT captured a surrounding filler word
    const candWords = norm.split(' ').filter(Boolean);
    if (candWords.length > targetWords.length && targetWords.length > 0) {
      const extraWords = candWords.length - targetWords.length;
      const extraPenalty = extraWords * 0.08;
      for (let start = 0; start <= candWords.length - targetWords.length; start++) {
        const slice = candWords
          .slice(start, start + targetWords.length)
          .join(' ');
        const sliceMax = Math.max(slice.length, normalizedTarget.length);
        const sliceDist = levenshteinDistance(slice, normalizedTarget);
        const rawSliceScore =
          sliceMax === 0 ? 1 : Math.max(0, 1 - sliceDist / sliceMax);
        const penalized = Math.max(0, rawSliceScore - extraPenalty);
        if (penalized > candidateScore) {
          candidateScore = penalized;
          candidateHeard = slice;
        }
      }
    }

    if (candidateScore > bestScore) {
      bestScore = candidateScore;
      bestRaw = raw;
      bestNormalized = candidateHeard;
    }
  }

  const roundedScore = Math.round(bestScore * 1000) / 1000;
  const scorePercent = Math.max(0, Math.min(100, Math.round(roundedScore * 100)));
  const canAdvance = scorePercent >= PASS_THRESHOLD_PERCENT;

  let grade: PhoneticGrade = 'fail';
  if (canAdvance) {
    grade = 'pass';
  } else if (scorePercent >= CLOSE_THRESHOLD_PERCENT) {
    grade = 'close';
  }

  const diff = computeCharDiff(bestNormalized, normalizedTarget);

  return {
    grade,
    score: roundedScore,
    scorePercent,
    canAdvance,
    passThreshold: PASS_THRESHOLD_PERCENT,
    feedbackTip: buildFeedbackTip(scorePercent, diff),
    bestTranscript: bestRaw,
    normalizedTarget,
    normalizedHeard: bestNormalized,
    diff,
  };
}
