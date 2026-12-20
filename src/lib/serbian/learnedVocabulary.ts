import type { LetterSpec, UnitData } from '../../types/curriculum';
import type { UserProgressState } from '../storageService';
import { cyrillicToLatin } from './transliterate';

export interface LearnedLetterEntry {
  id: string;
  unitId: string;
  letter: LetterSpec;
  note?: string;
  primaryAudioKey: string;
  primaryWordCyrillic: string;
  primaryVoice: 'male' | 'female';
  practiceCount: number;
}

export interface LearnedWordEntry {
  id: string;
  unitId: string;
  unitTitle: string;
  cyrillic: string;
  latin: string;
  english: string;
  ipaHint?: string;
  audioKey: string;
  voice: 'male' | 'female';
  letterTag?: string;
  practiceCount: number;
}

export interface LearnedVocabularyResult {
  letters: LearnedLetterEntry[];
  words: LearnedWordEntry[];
  totalAzbukaLetters: number;
  learnedUnitIds: string[];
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

/**
 * Extracts every letter and word a learner has practiced across all unlocked
 * units (from `completedItems` and `completedUnits`), deduplicating repeated
 * words while keeping canonical Azbuka order for letters.
 */
export function extractLearnedVocabulary(
  units: UnitData[],
  progress: UserProgressState
): LearnedVocabularyResult {
  const letters: LearnedLetterEntry[] = [];
  const wordMap = new Map<string, LearnedWordEntry>();
  const learnedUnitSet = new Set<string>();

  for (const unit of units) {
    const unitCompleted = Boolean(progress.completedUnits[unit.unit_id]);

    for (const item of unit.items) {
      const recordedCount = progress.completedItems[item.id] ?? 0;
      const practiceCount = recordedCount > 0 ? recordedCount : unitCompleted ? 1 : 0;
      if (practiceCount <= 0) continue;

      learnedUnitSet.add(unit.unit_id);

      if (item.letter) {
        const firstEx = item.letter.examples[0];
        letters.push({
          id: item.id,
          unitId: unit.unit_id,
          letter: item.letter,
          note: item.note,
          primaryAudioKey: firstEx?.audio_key ?? item.audio_key,
          primaryWordCyrillic: firstEx?.cyrillic ?? item.text.cyrillic,
          primaryVoice: firstEx?.voice ?? item.voice,
          practiceCount,
        });

        const letterTag = `${item.letter.upper_cyrillic} / ${item.letter.upper_latin}`;
        for (const ex of item.letter.examples) {
          const dedupeKey = ex.cyrillic.trim().toLowerCase();
          const existing = wordMap.get(dedupeKey);
          if (existing) {
            existing.practiceCount = Math.max(existing.practiceCount, practiceCount);
            if (!existing.letterTag) existing.letterTag = letterTag;
          } else {
            wordMap.set(dedupeKey, {
              id: `${item.id}-${ex.audio_key}`,
              unitId: unit.unit_id,
              unitTitle: unit.title,
              cyrillic: ex.cyrillic,
              latin: ex.latin,
              english: ex.english,
              ipaHint: ex.ipa_hint,
              audioKey: ex.audio_key,
              voice: ex.voice,
              letterTag,
              practiceCount,
            });
          }
        }
      } else {
        const dedupeKey = item.text.cyrillic.trim().toLowerCase();
        const existing = wordMap.get(dedupeKey);
        if (existing) {
          existing.practiceCount = Math.max(existing.practiceCount, practiceCount);
        } else {
          wordMap.set(dedupeKey, {
            id: item.id,
            unitId: unit.unit_id,
            unitTitle: unit.title,
            cyrillic: item.text.cyrillic,
            latin: item.text.latin,
            english: item.text.english,
            ipaHint: item.text.ipa_hint,
            audioKey: item.audio_key,
            voice: item.voice,
            practiceCount,
          });
        }
      }
    }
  }

  letters.sort((a, b) => a.letter.index - b.letter.index);

  return {
    letters,
    words: Array.from(wordMap.values()),
    totalAzbukaLetters: 30,
    learnedUnitIds: Array.from(learnedUnitSet),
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
