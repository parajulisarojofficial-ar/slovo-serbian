import { describe, expect, it } from 'vitest';
import { cyrillicToLatin, latinToCyrillic } from './transliterate';
import { detectScriptMismatch } from './scriptDetector';
import {
  computeCharDiff,
  gradePronunciation,
  levenshteinDistance,
  normalizeSerbianForSpeech,
} from './phoneticGrader';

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

  it('passes exact or >=0.85 matches across Cyrillic/Latin STT alternatives', () => {
    const res = gradePronunciation('Добро јутро', ['dobro jutro', 'dobro jutra']);
    expect(res.grade).toBe('pass');
    expect(res.score).toBe(1);

    const cyrStt = gradePronunciation('kafa', ['кафа']);
    expect(cyrStt.grade).toBe('pass');
    expect(cyrStt.score).toBe(1);
  });

  it('selects the highest scoring alternative out of 3 candidates', () => {
    const res = gradePronunciation('кућа', ['kuca', 'kuća', 'kuka']);
    expect(res.grade).toBe('pass');
    expect(res.bestTranscript).toBe('kuća');
    expect(res.score).toBe(1);
  });

  it('grades 0.65 <= score < 0.85 as close with character-level diff', () => {
    // "caj" vs "čaj" -> distance 1, len 3 -> score 0.667
    const res = gradePronunciation('čaj', ['caj']);
    expect(res.grade).toBe('close');
    expect(res.score).toBeCloseTo(0.667, 2);
    const mismatch = res.diff.find((d) => d.status === 'mismatch');
    expect(mismatch).toEqual({ char: 'c', status: 'mismatch', expected: 'č' });
  });

  it('grades < 0.65 as fail', () => {
    const res = gradePronunciation('хвала', ['вода']);
    expect(res.grade).toBe('fail');
    expect(res.score).toBeLessThan(0.65);
  });

  it('produces readable char diffs for missing and extra characters', () => {
    const diff = computeCharDiff('dobr', 'dobro');
    expect(diff[diff.length - 1]).toEqual({
      char: 'o',
      status: 'missing',
      expected: 'o',
    });
  });
});
