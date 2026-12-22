import type { LetterSpec, UnitData } from '../../types/curriculum';
import type { UserProgressState } from '../storageService';
import { cyrillicToLatin } from './transliterate';
import { getWordVisual } from './wordVisuals';

export interface LearnedLetterEntry {
  id: string;
  unitId: string;
  letter: LetterSpec;
  learned: boolean;
  primaryAudioKey: string;
  primaryWordCyrillic: string;
  primaryWordLatin: string;
  primaryWordEnglish: string;
  primaryVoice: 'male' | 'female';
  practiceCount: number;
}

export interface LearnedWordEntry {
  serial: number;
  id: string;
  unitId: string;
  level: string;
  cyrillic: string;
  latin: string;
  english: string;
  visual: string;
  audioKey: string;
  imageKey: string;
  voice: 'male' | 'female';
  practiceCount: number;
}

export interface LearnedVocabularyResult {
  letters: LearnedLetterEntry[];
  allLetters: LearnedLetterEntry[];
  words: LearnedWordEntry[];
  totalAzbukaLetters: number;
}

function stripDiacritics(input: string): string {
  return input
    .toLowerCase()
    .replace(/đ/g, 'dj')
    .replace(/č/g, 'c')
    .replace(/ć/g, 'c')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function normalizeWordKey(cyrillic: string): string {
  return cyrillic
    .trim()
    .toLowerCase()
    .replace(/[.?!,;:]+$/g, '');
}

/**
 * Extracts every unique learned Serbian word (with 1-based serial numbers,
 * zero duplicates) and the full 30-letter Azbuka progress state.
 */
export function extractLearnedVocabulary(
  units: UnitData[],
  progress: UserProgressState
): LearnedVocabularyResult {
  const allLetters: LearnedLetterEntry[] = [];
  const wordMap = new Map<string, Omit<LearnedWordEntry, 'serial'>>();

  for (const unit of units) {
    const unitCompleted = Boolean(progress.completedUnits[unit.unit_id]);

    for (const item of unit.items) {
      const recordedCount = progress.completedItems[item.id] ?? 0;
      const practiceCount =
        recordedCount > 0 ? recordedCount : unitCompleted ? 1 : 0;
      const learned = practiceCount > 0;

      if (item.letter) {
        const firstEx = item.letter.examples[0];
        allLetters.push({
          id: item.id,
          unitId: unit.unit_id,
          letter: item.letter,
          learned,
          primaryAudioKey: firstEx?.audio_key ?? item.audio_key,
          primaryWordCyrillic: firstEx?.cyrillic ?? item.text.cyrillic,
          primaryWordLatin: firstEx?.latin ?? item.text.latin,
          primaryWordEnglish: firstEx?.english ?? item.text.english,
          primaryVoice: firstEx?.voice ?? item.voice,
          practiceCount,
        });
      }

      if (!learned) continue;

      if (item.letter) {
        for (const ex of item.letter.examples) {
          const dedupeKey = normalizeWordKey(ex.cyrillic);
          const existing = wordMap.get(dedupeKey);
          if (existing) {
            existing.practiceCount = Math.max(
              existing.practiceCount,
              practiceCount
            );
          } else {
            wordMap.set(dedupeKey, {
              id: `${item.id}-${ex.audio_key}`,
              unitId: unit.unit_id,
              level: unit.level,
              cyrillic: ex.cyrillic,
              latin: ex.latin,
              english: ex.english,
              visual: getWordVisual(ex.cyrillic),
              audioKey: ex.audio_key,
              imageKey: ex.audio_key,
              voice: ex.voice,
              practiceCount,
            });
          }
        }
      } else {
        const dedupeKey = normalizeWordKey(item.text.cyrillic);
        const existing = wordMap.get(dedupeKey);
        if (existing) {
          existing.practiceCount = Math.max(
            existing.practiceCount,
            practiceCount
          );
        } else {
          wordMap.set(dedupeKey, {
            id: item.id,
            unitId: unit.unit_id,
            level: unit.level,
            cyrillic: item.text.cyrillic,
            latin: item.text.latin,
            english: item.text.english,
            visual: getWordVisual(item.text.cyrillic),
            audioKey: item.audio_key,
            imageKey: item.image_key ?? item.audio_key,
            voice: item.voice,
            practiceCount,
          });
        }
      }
    }
  }

  allLetters.sort((a, b) => a.letter.index - b.letter.index);
  const letters = allLetters.filter((l) => l.learned);

  // Assign strict 1..N serial numbers — one unique number per unique word
  const words: LearnedWordEntry[] = Array.from(wordMap.values()).map(
    (entry, idx) => ({
      ...entry,
      serial: idx + 1,
    })
  );

  return {
    letters,
    allLetters,
    words,
    totalAzbukaLetters: 30,
  };
}

/**
 * Counts how many unique items a learner has learned (sync-friendly for nav badges).
 */
export function countLearnedItems(
  progress: UserProgressState,
  unitItemCounts: Record<string, number>
): number {
  const uniqueIds = new Set<string>(
    Object.entries(progress.completedItems)
      .filter(([, count]) => count > 0)
      .map(([id]) => id)
  );

  for (const unitId of Object.keys(progress.completedUnits)) {
    const cap = unitItemCounts[unitId] ?? 18;
    for (let i = 1; i <= cap; i++) {
      uniqueIds.add(`${unitId}-${String(i).padStart(2, '0')}`);
    }
  }
  return uniqueIds.size;
}

/**
 * Matches search text across Cyrillic, Latin (diacritic-insensitive), and English.
 */
export function matchesVocabQuery(
  rawQuery: string,
  fields: { cyrillic: string; latin: string; english: string; extra?: string }
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;

  const qFolded = stripDiacritics(cyrillicToLatin(q));
  const haystackRaw = `${fields.cyrillic} ${fields.latin} ${fields.english} ${fields.extra ?? ''}`.toLowerCase();
  if (haystackRaw.includes(q)) return true;

  const haystackFolded = stripDiacritics(
    `${cyrillicToLatin(fields.cyrillic)} ${fields.latin} ${fields.english} ${fields.extra ?? ''}`
  );
  return haystackFolded.includes(qFolded);
}
