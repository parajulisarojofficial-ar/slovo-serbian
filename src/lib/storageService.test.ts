import { describe, expect, it } from 'vitest';
import syllabusRaw from '../data/syllabus_index.json';
import type { SyllabusIndex } from '../types/curriculum';
import {
  applyCheckpoint,
  applyDrillPass,
  applyPreferences,
  applyUnitCompletion,
  applyWeakItem,
  computeLevelPercentages,
  createDefaultState,
  getTodayXp,
} from './storageService';

const syllabus = syllabusRaw as SyllabusIndex;

describe('storageService progress & level percentages', () => {
  it('starts at 0% across all CEFR levels', () => {
    const state = createDefaultState();
    const { levels, overallPercentage } = computeLevelPercentages(syllabus, state);
    expect(overallPercentage).toBe(0);
    expect(levels.map((l) => l.level)).toEqual(['A0', 'A1', 'A2', 'B1', 'B2', 'C1']);
    expect(levels.every((l) => l.percentage === 0)).toBe(true);
  });

  it('tracks live item-level percentage mid-unit and 100% when A0 is completed', () => {
    let state = createDefaultState();
    // Pass 9 unique items in A0-U01 (out of 102 total A0 items = 9%)
    for (let i = 1; i <= 9; i++) {
      state = applyDrillPass(state, `A0-U01-${String(i).padStart(2, '0')}`, 10);
    }
    const mid = computeLevelPercentages(syllabus, state);
    const a0Mid = mid.levels.find((l) => l.level === 'A0')!;
    expect(a0Mid.percentage).toBe(9);
    expect(state.xp).toBe(90);

    // Complete all 5 A0 units -> 100% A0
    for (const uid of ['A0-U01', 'A0-U02', 'A0-U03', 'A0-U04', 'A0-U05']) {
      state = applyUnitCompletion(state, uid, 95);
    }
    const done = computeLevelPercentages(syllabus, state);
    const a0Done = done.levels.find((l) => l.level === 'A0')!;
    expect(a0Done.percentage).toBe(100);
    expect(a0Done.completedUnits).toBe(5);
    expect(done.levels.find((l) => l.level === 'A1')!.percentage).toBe(0);
  });

  it('tracks checkpoints and clears weak items after successful passes', () => {
    let state = createDefaultState();
    state = applyCheckpoint(state, 'A0-U02', 7);
    expect(state.lastUnitId).toBe('A0-U02');
    expect(state.lastItemIndex).toBe(7);

    state = applyWeakItem(state, 'A0-U02', 'A0-U02-08');
    expect(state.weakItems['A0-U02-08']?.misses).toBe(1);

    state = applyDrillPass(state, 'A0-U02-08', 15);
    expect(state.weakItems['A0-U02-08']).toBeUndefined();
    expect(getTodayXp(state)).toBe(15);

    state = applyPreferences(state, { quietMode: true, defaultSlowAudio: true });
    expect(state.quietMode).toBe(true);
    expect(state.defaultSlowAudio).toBe(true);
  });
});
