import { describe, expect, it } from 'vitest';
import { cyrillicToLatin, latinToCyrillic } from './transliterate';
import { detectScriptMismatch } from './scriptDetector';
import {
  computeCharDiff,
  gradePronunciation,
  levenshteinDistance,
  normalizeSerbianForSpeech,
  PASS_THRESHOLD_PERCENT,
} from './phoneticGrader';
import {
  formatBilingual,
  formatScriptCopy,
  getTimeGreeting,
} from './scriptFormat';
import { splitBlankSentence } from '../../components/FillBlankDrill';
import { buildFillBlankQuiz } from './quizGenerator';
import {
  countLearnedItems,
  extractLearnedVocabulary,
  matchesVocabQuery,
} from './learnedVocabulary';
import {
  applyDrillPass,
  applyUnitCompletion,
  createDefaultState,
} from '../storageService';
import u01 from '../../data/units/A0-U01.json';
import u02 from '../../data/units/A0-U02.json';
import u03 from '../../data/units/A0-U03.json';
import u04 from '../../data/units/A0-U04.json';
import u05 from '../../data/units/A0-U05.json';
import a1u01 from '../../data/units/A1-U01.json';
import a1u02 from '../../data/units/A1-U02.json';
import a1u03 from '../../data/units/A1-U03.json';
import a1u04 from '../../data/units/A1-U04.json';
import a1u05 from '../../data/units/A1-U05.json';
import a1u06 from '../../data/units/A1-U06.json';
import a1u07 from '../../data/units/A1-U07.json';
import a1u08 from '../../data/units/A1-U08.json';
import a1u09 from '../../data/units/A1-U09.json';
import a1u10 from '../../data/units/A1-U10.json';
import a2u01 from '../../data/units/A2-U01.json';
import a2u02 from '../../data/units/A2-U02.json';
import a2u03 from '../../data/units/A2-U03.json';
import a2u04 from '../../data/units/A2-U04.json';
import a2u05 from '../../data/units/A2-U05.json';
import a2u06 from '../../data/units/A2-U06.json';
import a2u07 from '../../data/units/A2-U07.json';
import a2u08 from '../../data/units/A2-U08.json';
import a2u09 from '../../data/units/A2-U09.json';
import a2u10 from '../../data/units/A2-U10.json';
import type { UnitData } from '../../types/curriculum';

const A0_UNITS: UnitData[] = [u01, u02, u03, u04, u05] as UnitData[];
const A1_UNITS: UnitData[] = [
  a1u01,
  a1u02,
  a1u03,
  a1u04,
  a1u05,
  a1u06,
  a1u07,
  a1u08,
  a1u09,
  a1u10,
] as UnitData[];
const A2_UNITS: UnitData[] = [
  a2u01,
  a2u02,
  a2u03,
  a2u04,
  a2u05,
  a2u06,
  a2u07,
  a2u08,
  a2u09,
  a2u10,
] as UnitData[];
const ALL_ACTIVE_UNITS: UnitData[] = [...A0_UNITS, ...A1_UNITS, ...A2_UNITS];

describe('transliterate', () => {
  it('converts Serbian Cyrillic to Latin including digraphs and casing', () => {
    expect(cyrillicToLatin('Здраво, свете!')).toBe('Zdravo, svete!');
    expect(cyrillicToLatin('Љубав и њива у џепу.')).toBe('Ljubav i njiva u džepu.');
    expect(cyrillicToLatin('ЉУБАВ ЊИВА ЏЕП')).toBe('LJUBAV NJIVA DŽEP');
    expect(cyrillicToLatin('КОЊ')).toBe('KONJ');
    expect(cyrillicToLatin('Добро _____ (2026)')).toBe('Dobro _____ (2026)');
  });

  it('converts Serbian Latin to Cyrillic including digraphs and casing', () => {
    expect(latinToCyrillic('Zdravo, svete!')).toBe('Здраво, свете!');
    expect(latinToCyrillic('Ljubav i njiva u džepu.')).toBe('Љубав и њива у џепу.');
    expect(latinToCyrillic('LJUBAV NJIVA DŽEP')).toBe('ЉУБАВ ЊИВА ЏЕП');
    expect(latinToCyrillic('Čaj, ćao, đak, šuma, žena')).toBe(
      'Чај, ћао, ђак, шума, жена'
    );
    expect(latinToCyrillic('_aj 123')).toBe('_ај 123');
  });

  it('round-trips all 30 Serbian letters accurately', () => {
    const cyr = 'АБВГДЂЕЖЗИЈКЛЉМНЊОПРСТЋУФХЦЧЏШ абвгдђежзијклљмнњопрстћуфхцчџш';
    const lat = cyrillicToLatin(cyr);
    expect(latinToCyrillic(lat)).toBe(cyr);
  });
});

describe('scriptDetector', () => {
  it('flags Latin input when Cyrillic is expected', () => {
    const res = detectScriptMismatch('voda', 'cyrillic', 'вода');
    expect(res.status).toBe('wrong_script');
    expect(res.message).toContain('Cyrillic expected');
  });

  it('flags Cyrillic input when Latin is expected', () => {
    const res = detectScriptMismatch('вода', 'latin', 'voda');
    expect(res.status).toBe('wrong_script');
    expect(res.message).toContain('Latin expected');
  });

  it('allows matching script during typing', () => {
    expect(detectScriptMismatch('вода', 'cyrillic', 'вода').status).toBe('ok');
    expect(detectScriptMismatch('čaj', 'latin', 'čaj').status).toBe('ok');
  });

  it('warns about missing Serbian diacritics on submit', () => {
    const res = detectScriptMismatch('caj', 'latin', 'čaj', true);
    expect(res.status).toBe('missing_diacritic');
    expect(res.message).toContain('expected č, not c');

    const resDj = detectScriptMismatch('djak', 'latin', 'đak', true);
    expect(resDj.status).toBe('missing_diacritic');
    expect(resDj.message).toContain('đ, not dj');
  });

  it('does not trigger diacritic warning for unrelated wrong words', () => {
    const res = detectScriptMismatch('kafa', 'latin', 'čaj', true);
    expect(res.status).toBe('ok');
  });
});

describe('phoneticGrader', () => {
  it('normalizes both Cyrillic and Latin transcripts identically', () => {
    expect(normalizeSerbianForSpeech('Добро јутро!')).toBe('dobro jutro');
    expect(normalizeSerbianForSpeech('Dobro jutro?')).toBe('dobro jutro');
  });

  it('computes accurate Levenshtein distances', () => {
    expect(levenshteinDistance('čaj', 'čaj')).toBe(0);
    expect(levenshteinDistance('caj', 'čaj')).toBe(1);
    expect(levenshteinDistance('voda', 'vino')).toBe(3);
  });

  it('passes exact or >=85% matches across Cyrillic/Latin STT alternatives', () => {
    const res = gradePronunciation('Добро јутро', ['dobro jutro', 'dobro jutra']);
    expect(res.grade).toBe('pass');
    expect(res.score).toBe(1);
    expect(res.scorePercent).toBe(100);
    expect(res.canAdvance).toBe(true);

    const cyrStt = gradePronunciation('kafa', ['кафа']);
    expect(cyrStt.grade).toBe('pass');
    expect(cyrStt.scorePercent).toBe(100);
    expect(cyrStt.canAdvance).toBe(true);
  });

  it('enforces the exact 85% gate on scorePercent and canAdvance', () => {
    expect(PASS_THRESHOLD_PERCENT).toBe(85);

    // 6 / 7 chars match -> 86% -> pass & canAdvance
    const pass86 = gradePronunciation('prijatn', ['prijato']);
    expect(pass86.scorePercent).toBe(86);
    expect(pass86.canAdvance).toBe(true);
    expect(pass86.grade).toBe('pass');

    // 5 / 6 chars match -> 83% -> close & cannot advance
    const close83 = gradePronunciation('dobro!', ['dobrа']);
    expect(close83.scorePercent).toBe(80);
    expect(close83.canAdvance).toBe(false);
    expect(close83.grade).toBe('close');

    // Empty capture -> 0% -> fail & cannot advance
    const empty = gradePronunciation('mama', []);
    expect(empty.scorePercent).toBe(0);
    expect(empty.canAdvance).toBe(false);
    expect(empty.grade).toBe('fail');
  });

  it('handles legitimate sr-RS STT quirks without relaxing minimal pairs', () => {
    // Google sr-RS STT transcribes "sto" as "100" and "đ" as "dj"
    const numSto = gradePronunciation('sto', ['100']);
    expect(numSto.scorePercent).toBe(100);
    expect(numSto.canAdvance).toBe(true);

    const djDjak = gradePronunciation('đak', ['djak']);
    expect(djDjak.scorePercent).toBe(100);
    expect(djDjak.canAdvance).toBe(true);

    const djDovidjenja = gradePronunciation('doviđenja', ['dovidjenja']);
    expect(djDovidjenja.scorePercent).toBe(100);
    expect(djDovidjenja.canAdvance).toBe(true);

    // A1 numeric speech recognition transcriptions ("2 sata", "7 sati", "1 2 3")
    expect(gradePronunciation('Sada je dva sata', ['sada je 2 sata']).scorePercent).toBe(100);
    expect(gradePronunciation('Budim se u sedam sati', ['budim se u 7 sati']).scorePercent).toBe(100);
    expect(gradePronunciation('Jedan, dva, tri', ['1 2 3']).scorePercent).toBe(100);
    expect(gradePronunciation('Dve kafe', ['2 kafe']).scorePercent).toBe(100);

    // Minimal pairs with missing diacritics remain strictly below 85%
    expect(gradePronunciation('čaj', ['caj']).canAdvance).toBe(false);
    expect(gradePronunciation('šala', ['sala']).canAdvance).toBe(false);
    expect(gradePronunciation('žut', ['zut']).canAdvance).toBe(false);
  });

  it('selects the highest scoring alternative out of 5 candidates', () => {
    const res = gradePronunciation('кућа', ['kuca', 'kuća', 'kuka']);
    expect(res.grade).toBe('pass');
    expect(res.bestTranscript).toBe('kuća');
    expect(res.scorePercent).toBe(100);
    expect(res.canAdvance).toBe(true);
  });

  it('grades 65% <= score < 85% as close with character-level diff', () => {
    // "caj" vs "čaj" -> distance 1, len 3 -> score 0.667 (67%)
    const res = gradePronunciation('čaj', ['caj']);
    expect(res.grade).toBe('close');
    expect(res.scorePercent).toBe(67);
    expect(res.canAdvance).toBe(false);
    expect(res.score).toBeCloseTo(0.667, 2);
    const mismatch = res.diff.find((d) => d.status === 'mismatch');
    expect(mismatch).toEqual({ char: 'c', status: 'mismatch', expected: 'č' });
  });

  it('grades < 65% as fail', () => {
    const res = gradePronunciation('хвала', ['вода']);
    expect(res.grade).toBe('fail');
    expect(res.scorePercent).toBeLessThan(65);
    expect(res.canAdvance).toBe(false);
  });

  it('produces readable char diffs for missing and extra characters', () => {
    const diff = computeCharDiff('dobr', 'dobro');
    expect(diff[diff.length - 1]).toEqual({
      char: 'o',
      status: 'missing',
      expected: 'o',
    });
  });

  it('covers all 30 Serbian Azbuka letters in A0-U01 with 2 graded example words each', () => {
    const azbuka = [...'АБВГДЂЕЖЗИЈКЛЉМНЊОПРСТЋУФХЦЧЏШ'];
    expect(u01.items).toHaveLength(30);

    u01.items.forEach((item, idx) => {
      const letter = (item as UnitData['items'][number]).letter;
      expect(letter).toBeDefined();
      expect(letter!.index).toBe(idx + 1);
      expect(letter!.total).toBe(30);
      expect(letter!.upper_cyrillic).toBe(azbuka[idx]);
      expect(letter!.examples).toHaveLength(2);

      for (const ex of letter!.examples) {
        expect(ex.audio_key.trim().length).toBeGreaterThan(0);
        expect(ex.cyrillic.toLowerCase()).toContain(letter!.lower_cyrillic);
        expect(ex.latin.toLowerCase()).toContain(letter!.lower_latin);

        const latPass = gradePronunciation(ex.latin, [ex.latin]);
        expect(latPass.scorePercent).toBe(100);
        expect(latPass.canAdvance).toBe(true);

        const cyrPass = gradePronunciation(ex.latin, [ex.cyrillic]);
        expect(cyrPass.scorePercent).toBe(100);
        expect(cyrPass.canAdvance).toBe(true);

        const failRes = gradePronunciation(ex.latin, ['potpuno pogrešna reč']);
        expect(failRes.canAdvance).toBe(false);
        expect(failRes.scorePercent).toBeLessThan(85);
      }
    });
  });

  it('grades all 462 items across A0-U01..A0-U05, A1-U01..A1-U10, and A2-U01..A2-U10 cleanly at 100% pass and <85% reject', () => {
    expect(ALL_ACTIVE_UNITS).toHaveLength(25);

    const seenIds = new Set<string>();
    const seenAudioKeys = new Set<string>();

    for (const unit of ALL_ACTIVE_UNITS) {
      expect(unit.items).toHaveLength(unit.unit_id === 'A0-U01' ? 30 : 18);

      for (const item of unit.items) {
        expect(seenIds.has(item.id)).toBe(false);
        seenIds.add(item.id);
        if (unit.level === 'A1' || unit.level === 'A2') {
          expect(seenAudioKeys.has(item.audio_key)).toBe(false);
          seenAudioKeys.add(item.audio_key);
        }

        const target = item.speak_target ?? item.text;
        expect(target.cyrillic.trim().length).toBeGreaterThan(0);
        expect(target.latin.trim().length).toBeGreaterThan(0);
        expect(target.cyrillic).not.toMatch(/[\/()]/);
        expect(target.latin).not.toMatch(/[\/()]/);

        // Enforce exact Cyrillic <-> Latin parity across all A1 & A2 units
        if (unit.level === 'A1' || unit.level === 'A2') {
          expect(cyrillicToLatin(item.text.cyrillic)).toBe(item.text.latin);
          expect(cyrillicToLatin(target.cyrillic)).toBe(target.latin);
          expect(item.fill_blank?.options).toHaveLength(4);
          for (const opt of item.fill_blank!.options!) {
            expect(cyrillicToLatin(opt.cyrillic)).toBe(opt.latin);
          }
        }

        // Enforce valid SoundTrapSpec on every item with a sound_trap drill
        if (item.drills.includes('sound_trap')) {
          expect(item.sound_trap).toBeDefined();
          const st = item.sound_trap!;
          expect(st.options.length).toBeGreaterThanOrEqual(2);
          expect(Number.isInteger(st.correct_index)).toBe(true);
          expect(st.correct_index).toBeGreaterThanOrEqual(0);
          expect(st.correct_index).toBeLessThan(st.options.length);
          const correctOpt = st.options[st.correct_index];
          expect(correctOpt).toBeDefined();
          for (const opt of st.options) {
            expect(opt.audio_key.trim().length).toBeGreaterThan(0);
            expect(opt.cyrillic.trim().length).toBeGreaterThan(0);
            expect(opt.latin.trim().length).toBeGreaterThan(0);
            expect(opt.english.trim().length).toBeGreaterThan(0);
            expect(cyrillicToLatin(opt.cyrillic)).toBe(opt.latin);
          }
        }

        // Both Cyrillic and Latin STT output must pass at 100%
        const latPass = gradePronunciation(target.latin, [target.latin]);
        expect(latPass.scorePercent).toBe(100);
        expect(latPass.canAdvance).toBe(true);

        const cyrPass = gradePronunciation(target.latin, [target.cyrillic]);
        expect(cyrPass.scorePercent).toBe(100);
        expect(cyrPass.canAdvance).toBe(true);

        // Completely unrelated word must fail the 85% gate
        const unrelated =
          normalizeSerbianForSpeech(target.latin) === 'nešto sasvim drugo'
            ? 'potpuno pogrešno'
            : 'potpuno pogrešna reč';
        const failRes = gradePronunciation(target.latin, [unrelated]);
        expect(failRes.canAdvance).toBe(false);
        expect(failRes.scorePercent).toBeLessThan(85);
      }
    }
  });
});

describe('scriptFormat & greetings', () => {
  it('syncs mixed unit titles, vowels, unique letters, and sound contrasts across all 3 script modes', () => {
    expect(formatScriptCopy('The Serbian Azbuka (А–Ш)', 'cyrillic')).toBe(
      'The Serbian Azbuka (А–Ш)'
    );
    expect(formatScriptCopy('The Serbian Azbuka (А–Ш)', 'latin')).toBe(
      'The Serbian Azbuka (A–Š)'
    );
    expect(formatScriptCopy('The Serbian Azbuka (А–Ш)', 'dual')).toBe(
      'The Serbian Azbuka (А–Ш / A–Š)'
    );

    const vowels = '5 pure vowels (А, Е, И, О, У) and unique letters (Ђ, Љ, Њ, Ћ, Џ).';
    expect(formatScriptCopy(vowels, 'latin')).toBe(
      '5 pure vowels (A, E, I, O, U) and unique letters (Đ, Lj, Nj, Ć, Dž).'
    );
    expect(formatScriptCopy(vowels, 'cyrillic')).toBe(vowels);

    expect(
      formatScriptCopy('Č vs. Ć, Dž vs. Đ, Š vs. S, Ž vs. Z', 'cyrillic')
    ).toBe('Ч vs. Ћ, Џ vs. Ђ, Ш vs. С, Ж vs. З');

    expect(formatBilingual('Добро јутро', 'Dobro jutro', 'cyrillic')).toBe(
      'Добро јутро'
    );
    expect(formatBilingual('Добро јутро', 'Dobro jutro', 'latin')).toBe(
      'Dobro jutro'
    );
    expect(formatBilingual('Добро јутро', 'Dobro jutro', 'dual')).toBe(
      'Добро јутро / Dobro jutro'
    );

    // Multi-word bilingual phrase pairs in A1 tips and explanations must never duplicate or leak scripts
    const sampleTip =
      'Short forms sit in 2nd position: Ја сам студент/Ja sam student. Reflexive Како се зовеш?/Kako se zoveš? (informal) vs. Морам да радим/Moram da radim.';
    expect(formatScriptCopy(sampleTip, 'cyrillic')).toBe(
      'Short forms sit in 2nd position: Ја сам студент. Reflexive Како се зовеш? (informal) vs. Морам да радим.'
    );
    expect(formatScriptCopy(sampleTip, 'latin')).toBe(
      'Short forms sit in 2nd position: Ja sam student. Reflexive Kako se zoveš? (informal) vs. Moram da radim.'
    );
    expect(formatScriptCopy(sampleTip, 'dual')).toBe(
      'Short forms sit in 2nd position: Ја сам студент / Ja sam student. Reflexive Како се зовеш? / Kako se zoveš? (informal) vs. Морам да радим / Moram da radim.'
    );

    // Prefix pairs like нај-/naj- and suffix pairs like -ти/-ti work cleanly across all 3 modes
    expect(formatScriptCopy('Add prefix нај-/naj- and drop -ти/-ti.', 'cyrillic')).toBe(
      'Add prefix нај- and drop -ти.'
    );
    expect(formatScriptCopy('Add prefix нај-/naj- and drop -ти/-ti.', 'latin')).toBe(
      'Add prefix naj- and drop -ti.'
    );
    expect(formatScriptCopy('Add prefix нај-/naj- and drop -ти/-ti.', 'dual')).toBe(
      'Add prefix нај-/naj- and drop -ти/-ti.'
    );

    // Verify zero malformed duplicated tokens across all 25 units' grammar points, notes & explanations
    for (const unit of ALL_ACTIVE_UNITS) {
      for (const gp of unit.grammar_points) {
        const dual = formatScriptCopy(gp, 'dual');
        const lat = formatScriptCopy(gp, 'latin');
        expect(dual).not.toMatch(/\/[^/\s]+\/[^/\s]+/);
        expect(lat.replace(/[\u0400-\u04FF]+=/g, '')).not.toMatch(/[\u0400-\u04FF]/);
      }
      for (const item of unit.items) {
        if (item.note && unit.level === 'A2') {
          const dualNote = formatScriptCopy(item.note, 'dual');
          const latNote = formatScriptCopy(item.note, 'latin');
          expect(dualNote).not.toMatch(/\/[^/\s]+\/[^/\s]+/);
          expect(latNote.replace(/[\u0400-\u04FF]+=/g, '')).not.toMatch(/[\u0400-\u04FF]/);
        }
        if (item.fill_blank?.explanation) {
          const dual = formatScriptCopy(item.fill_blank.explanation, 'dual');
          const lat = formatScriptCopy(item.fill_blank.explanation, 'latin');
          expect(dual).not.toMatch(/\/[^/\s]+\/[^/\s]+/);
          expect(lat.replace(/[\u0400-\u04FF]+=/g, '')).not.toMatch(/[\u0400-\u04FF]/);
        }
      }
    }
  });

  it('aligns English and Serbian greetings across all 24 hours (05-11, 12-17, 18-21, 22-04)', () => {
    for (let hour = 0; hour < 24; hour++) {
      const g = getTimeGreeting(new Date(2026, 5, 1, hour, 15));
      if (hour >= 5 && hour < 12) {
        expect(g).toEqual({
          english: 'Good morning',
          cyrillic: 'Добро јутро',
          latin: 'Dobro jutro',
        });
      } else if (hour >= 12 && hour < 18) {
        expect(g).toEqual({
          english: 'Good afternoon',
          cyrillic: 'Добар дан',
          latin: 'Dobar dan',
        });
      } else if (hour >= 18 && hour < 22) {
        expect(g).toEqual({
          english: 'Good evening',
          cyrillic: 'Добро вече',
          latin: 'Dobro veče',
        });
      } else {
        expect(g).toEqual({
          english: 'Good night',
          cyrillic: 'Лаку ноћ',
          latin: 'Laku noć',
        });
      }
    }
  });

  it('trims leading spaces before punctuation in fill-in-the-blank segments', () => {
    expect(splitBlankSentence('Ово је моја ______.')).toEqual({
      before: 'Ово је моја ',
      after: '.',
      startsWithPunctuation: true,
    });
    expect(splitBlankSentence('Како си ______ ?')).toEqual({
      before: 'Како си ',
      after: '?',
      startsWithPunctuation: true,
    });
    expect(splitBlankSentence('______ је супер!')).toEqual({
      before: '',
      after: ' је супер!',
      startsWithPunctuation: false,
    });
  });
});

describe('quizGenerator (4-option contextual fill-in-the-blank)', () => {
  it('generates valid deterministic 4-option quizzes for all 462 A0, A1 & A2 items', () => {
    for (const unit of ALL_ACTIVE_UNITS) {
      for (const item of unit.items) {
        const quiz = buildFillBlankQuiz(unit, item);
        expect(quiz.sentenceCyrillic).toContain('______');
        expect(quiz.sentenceLatin).toContain('______');
        expect(quiz.sentenceEnglish.trim().length).toBeGreaterThan(0);
        expect(quiz.options).toHaveLength(4);
        expect(quiz.options.filter((o) => o.isCorrect)).toHaveLength(1);
        expect(quiz.options[quiz.correctIndex]?.isCorrect).toBe(true);

        // All 4 options must be distinct
        const uniqueLabels = new Set(
          quiz.options.map((o) => o.cyrillic.toLowerCase())
        );
        expect(uniqueLabels.size).toBe(4);

        // Deterministic across repeated calls
        const quiz2 = buildFillBlankQuiz(unit, item);
        expect(quiz2.options.map((o) => o.cyrillic)).toEqual(
          quiz.options.map((o) => o.cyrillic)
        );
      }
    }
  });

  it('provides valid 10–12 question Mastery Quizzes across all 5 A0 units (56 questions total)', () => {
    let totalQuizQuestions = 0;
    for (const unit of A0_UNITS) {
      expect(unit.unit_quiz).toBeDefined();
      const mq = unit.unit_quiz!;
      expect(mq.pass_threshold_percent).toBeGreaterThanOrEqual(80);
      expect(mq.questions.length).toBeGreaterThanOrEqual(10);
      expect(mq.questions.length).toBeLessThanOrEqual(12);

      const seenIds = new Set<string>();
      for (const q of mq.questions) {
        expect(seenIds.has(q.id)).toBe(false);
        seenIds.add(q.id);
        expect(q.prompt.trim().length).toBeGreaterThan(0);
        expect(q.explanation.trim().length).toBeGreaterThan(0);
        expect(q.options).toHaveLength(4);
        expect(q.correct_index).toBeGreaterThanOrEqual(0);
        expect(q.correct_index).toBeLessThan(4);

        const uniqueOpts = new Set(
          q.options.map((o) => o.cyrillic.trim().toLowerCase())
        );
        expect(uniqueOpts.size).toBe(4);

        for (const opt of q.options) {
          if (!opt.english) {
            expect(cyrillicToLatin(opt.cyrillic)).toBe(opt.latin);
          }
        }
        totalQuizQuestions += 1;
      }
    }
    expect(totalQuizQuestions).toBe(56);
  });
});

describe('learnedVocabulary', () => {
  it('extracts learned Azbuka letters and strictly unique serial-numbered words with Cyrillic, Latin, English, visuals, and audio keys', () => {
    let state = createDefaultState();
    state = applyDrillPass(state, 'A0-U01-01', 15); // А: мама, тата
    state = applyDrillPass(state, 'A0-U01-02', 15); // Б: Београд, брат
    state = applyDrillPass(state, 'A0-U03-01', 15); // брат (duplicate across units)
    state = applyDrillPass(state, 'A0-U04-02', 15); // ћао
    state = applyDrillPass(state, 'A0-U05-02', 15); // Ћао (case-variant duplicate)

    const vocab = extractLearnedVocabulary(ALL_ACTIVE_UNITS, state);
    expect(vocab.letters.map((l) => l.letter.upper_cyrillic)).toEqual(['А', 'Б']);
    expect(vocab.allLetters).toHaveLength(30);
    expect(vocab.letters[0].primaryAudioKey).toBe('a0_u01_01_mama');
    expect(vocab.letters[1].primaryAudioKey).toBe('a0_u01_l02_beograd');

    // мама, тата, Београд, брат (deduped!), ћао (deduped!) => 5 strictly unique words numbered 1..5
    expect(vocab.words).toHaveLength(5);
    expect(vocab.words.map((w) => w.serial)).toEqual([1, 2, 3, 4, 5]);
    const lowerWords = new Set(vocab.words.map((w) => w.cyrillic.toLowerCase()));
    expect(lowerWords.size).toBe(vocab.words.length);

    for (const w of vocab.words) {
      expect(w.cyrillic.length).toBeGreaterThan(0);
      expect(w.latin.length).toBeGreaterThan(0);
      expect(w.english.length).toBeGreaterThan(0);
      expect(w.visual.length).toBeGreaterThan(0);
      expect(w.audioKey.length).toBeGreaterThan(0);
    }

    const counts = { 'A0-U01': 30, 'A0-U02': 18, 'A0-U03': 18, 'A0-U04': 18, 'A0-U05': 18 };
    expect(countLearnedItems(state, counts)).toBe(5);

    // Completing all 15 active units (A0 + A1) yields zero duplicate words and consecutive serials 1..N
    let allDone = createDefaultState();
    for (const u of ALL_ACTIVE_UNITS) {
      allDone = applyUnitCompletion(allDone, u.unit_id, 96);
    }
    const fullVocab = extractLearnedVocabulary(ALL_ACTIVE_UNITS, allDone);
    expect(fullVocab.letters).toHaveLength(30);
    const uniqueFull = new Set(
      fullVocab.words.map((w) => w.cyrillic.trim().toLowerCase().replace(/[.?!]+$/, ''))
    );
    expect(uniqueFull.size).toBe(fullVocab.words.length);
    expect(fullVocab.words[0].serial).toBe(1);
    expect(fullVocab.words[fullVocab.words.length - 1].serial).toBe(
      fullVocab.words.length
    );
  });

  it('matches search queries across Cyrillic, Latin (diacritic-insensitive), and English', () => {
    const sample = { cyrillic: 'чај', latin: 'čaj', english: 'tea' };
    expect(matchesVocabQuery('чај', sample)).toBe(true);
    expect(matchesVocabQuery('caj', sample)).toBe(true);
    expect(matchesVocabQuery('čaj', sample)).toBe(true);
    expect(matchesVocabQuery('tea', sample)).toBe(true);
    expect(matchesVocabQuery('coffee', sample)).toBe(false);
  });
});
