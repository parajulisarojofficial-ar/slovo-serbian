import { describe, expect, it } from 'vitest';
import syllabusRaw from '../data/syllabus_index.json';
import type { SyllabusIndex } from '../types/curriculum';
import {
  applyCheckpoint,
  applyDrillPass,
  applyPreferences,
  applyUnitCompletion,
  applyWeakItem,
  areUnitDrillsComplete,
  computeLevelPercentages,
  createDefaultState,
  getActiveFrontierUnit,
  getTodayXp,
  getUnitLockInfo,
  getUnitResumeIndex,
  isLevelUnlockedForUser,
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

  it('preserves per-unit resume checkpoints when visiting another unit and derives resume from completedItems across devices', () => {
    let state = createDefaultState();

    // User completes A0-U01, then works partway through A0-U02 (items 1..7)
    state = applyUnitCompletion(state, 'A0-U01', 92);
    for (let i = 1; i <= 7; i++) {
      state = applyDrillPass(state, `A0-U02-${String(i).padStart(2, '0')}`, 10);
    }
    state = applyCheckpoint(state, 'A0-U02', 7);
    expect(getUnitResumeIndex('A0-U02', 18, state)).toBe(7);

    // User revisits completed A0-U01 for review -> MUST NOT lose A0-U02 career or checkpoint!
    state = applyCheckpoint(state, 'A0-U01', 3);
    expect(state.lastUnitId).toBe('A0-U02');
    expect(state.lastItemIndex).toBe(7);
    expect(getUnitResumeIndex('A0-U02', 18, state)).toBe(7);
    expect(getUnitResumeIndex('A0-U01', 30, state)).toBe(3);
    expect(getActiveFrontierUnit(syllabus, state)?.unit_id).toBe('A0-U02');

    // Simulate logging in on a brand-new device with no local unitCheckpoints (only synced completedItems)
    const syncedOnly = {
      ...state,
      lastUnitId: null,
      lastItemIndex: 0,
      unitCheckpoints: {},
    };
    expect(getUnitResumeIndex('A0-U02', 18, syncedOnly)).toBe(7);
  });

  it('enforces strict sequential locking for logged-in learners and unlocks each next chapter only after passing', () => {
    let state = createDefaultState();

    // Brand-new logged-in user: ONLY A0-U01 is unlocked; A0-U02..A2-U10 are locked
    expect(getUnitLockInfo(syllabus, state, 'A0-U01', true).unlocked).toBe(true);
    const lockU02 = getUnitLockInfo(syllabus, state, 'A0-U02', true);
    expect(lockU02.unlocked).toBe(false);
    expect(lockU02.requiredUnit?.unit_id).toBe('A0-U01');

    const lockA1 = getUnitLockInfo(syllabus, state, 'A1-U01', true);
    expect(lockA1.unlocked).toBe(false);
    expect(lockA1.requiredUnit?.unit_id).toBe('A0-U01');
    expect(isLevelUnlockedForUser(syllabus, state, 'A0', true)).toBe(true);
    expect(isLevelUnlockedForUser(syllabus, state, 'A1', true)).toBe(false);
    expect(isLevelUnlockedForUser(syllabus, state, 'A2', true)).toBe(false);

    // Unauthenticated preview/crawler mode (enforceLock = false) stays accessible
    expect(getUnitLockInfo(syllabus, state, 'A2-U01', false).unlocked).toBe(true);

    // Practicing all 30 items of A0-U01 unlocks the Mastery Quiz, NOT A0-U02 yet
    for (let i = 1; i <= 30; i++) {
      state = applyDrillPass(state, `A0-U01-${String(i).padStart(2, '0')}`, 5);
    }
    expect(areUnitDrillsComplete('A0-U01', 30, state)).toBe(true);
    expect(getUnitLockInfo(syllabus, state, 'A0-U02', true).unlocked).toBe(false);

    // Passing A0-U01 Mastery Quiz marks A0-U01 complete -> unlocks A0-U02 (A0-U03 stays locked!)
    state = applyUnitCompletion(state, 'A0-U01', 92);
    expect(getUnitLockInfo(syllabus, state, 'A0-U01', true).unlocked).toBe(true);
    expect(getUnitLockInfo(syllabus, state, 'A0-U02', true).unlocked).toBe(true);
    expect(getUnitLockInfo(syllabus, state, 'A0-U03', true).unlocked).toBe(false);
    expect(getUnitLockInfo(syllabus, state, 'A0-U03', true).requiredUnit?.unit_id).toBe('A0-U02');

    // Passing A0-U02..A0-U05 unlocks A1-U01 (and A1 tab!), while A2 remains locked
    for (const uid of ['A0-U02', 'A0-U03', 'A0-U04', 'A0-U05']) {
      state = applyUnitCompletion(state, uid, 90);
    }
    expect(isLevelUnlockedForUser(syllabus, state, 'A1', true)).toBe(true);
    expect(getUnitLockInfo(syllabus, state, 'A1-U01', true).unlocked).toBe(true);
    expect(getUnitLockInfo(syllabus, state, 'A1-U02', true).unlocked).toBe(false);
    expect(isLevelUnlockedForUser(syllabus, state, 'A2', true)).toBe(false);
  });
});
