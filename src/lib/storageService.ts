import type {
  CEFRLevel,
  ScriptMode,
  SyllabusIndex,
  SyllabusUnitMeta,
} from '../types/curriculum';

export interface WeakItemRecord {
  itemId: string;
  unitId: string;
  misses: number;
  lastMissedAt: string;
}

export interface UnitProgressRecord {
  unitId: string;
  completedAt: string;
  bestAccuracy: number;
  attempts: number;
}

export interface UserProgressState {
  version: number;
  xp: number;
  todayXp?: number;
  todayXpDate?: string | null;
  streakDays: number;
  lastPracticeDate: string | null;
  scriptMode: ScriptMode;
  quietMode?: boolean;
  defaultSlowAudio?: boolean;
  lastUnitId: string | null;
  lastItemIndex: number;
  unitCheckpoints?: Record<string, number>;
  completedUnits: Record<string, UnitProgressRecord>;
  completedItems: Record<string, number>;
  weakItems: Record<string, WeakItemRecord>;
}

export interface UnitLockInfo {
  unlocked: boolean;
  requiredUnit: SyllabusUnitMeta | null;
  nextUnit: SyllabusUnitMeta | null;
}

export interface LevelProgressSummary {
  level: CEFRLevel;
  name: string;
  percentage: number;
  completedUnits: number;
  totalUnits: number;
  activeUnits: number;
  completedItems: number;
  totalTrackedItems: number;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getYesterdayIso(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function createDefaultState(): UserProgressState {
  return {
    version: 2,
    xp: 0,
    todayXp: 0,
    todayXpDate: null,
    streakDays: 0,
    lastPracticeDate: null,
    scriptMode: 'dual',
    quietMode: false,
    defaultSlowAudio: false,
    lastUnitId: null,
    lastItemIndex: 0,
    unitCheckpoints: {},
    completedUnits: {},
    completedItems: {},
    weakItems: {},
  };
}

export function getTodayXp(state: UserProgressState): number {
  const today = getTodayIso();
  if (state.todayXpDate !== today) return 0;
  return state.todayXp ?? 0;
}

export function applyPreferences(
  state: UserProgressState,
  patch: { quietMode?: boolean; defaultSlowAudio?: boolean }
): UserProgressState {
  return {
    ...state,
    ...patch,
  };
}

function touchStreak(state: UserProgressState): UserProgressState {
  const today = getTodayIso();
  if (state.lastPracticeDate === today) {
    return state;
  }
  const yesterday = getYesterdayIso();
  const nextStreak =
    state.lastPracticeDate === yesterday ? state.streakDays + 1 : 1;
  return {
    ...state,
    streakDays: nextStreak,
    lastPracticeDate: today,
  };
}

export function applyScriptMode(
  state: UserProgressState,
  mode: ScriptMode
): UserProgressState {
  return { ...state, scriptMode: mode };
}

export function applyCheckpoint(
  state: UserProgressState,
  unitId: string,
  itemIndex: number
): UserProgressState {
  const safeIndex = Math.max(0, Math.round(itemIndex));
  const prevCheckpoints = state.unitCheckpoints ?? {};
  const nextCheckpoints = {
    ...prevCheckpoints,
    [unitId]: safeIndex,
  };

  // Preserve the learner's active unfinished career unit if they are merely
  // reviewing an already-completed earlier unit.
  const isReviewingCompleted = Boolean(state.completedUnits[unitId]);
  const hasUnfinishedLastUnit =
    Boolean(state.lastUnitId) &&
    state.lastUnitId !== unitId &&
    !state.completedUnits[state.lastUnitId!];

  if (isReviewingCompleted && hasUnfinishedLastUnit) {
    return {
      ...state,
      unitCheckpoints: nextCheckpoints,
    };
  }

  return {
    ...state,
    lastUnitId: unitId,
    lastItemIndex: safeIndex,
    unitCheckpoints: nextCheckpoints,
  };
}

/**
 * Computes the exact per-unit item index to resume without losing progress when
 * visiting other units. Falls back deterministically to `completedItems` so
 * cross-device Supabase sync always restores the exact next uncompleted item.
 */
export function getUnitResumeIndex(
  unitId: string,
  itemCount: number,
  progress: UserProgressState
): number {
  const cap = Math.max(1, itemCount);

  // If unit is already fully completed, reviewing starts cleanly at item 0
  // unless an explicit mid-review checkpoint exists.
  const saved = progress.unitCheckpoints?.[unitId];
  if (typeof saved === 'number' && Number.isFinite(saved) && saved > 0) {
    return Math.min(Math.round(saved), cap - 1);
  }

  if (
    progress.lastUnitId === unitId &&
    typeof progress.lastItemIndex === 'number' &&
    progress.lastItemIndex > 0
  ) {
    return Math.min(Math.round(progress.lastItemIndex), cap - 1);
  }

  if (progress.completedUnits[unitId]) {
    return 0;
  }

  // Derive the first uncompleted item from synced `completedItems`
  let firstUncompleted = -1;
  let completedAny = false;
  for (let i = 0; i < cap; i++) {
    const itemId = `${unitId}-${String(i + 1).padStart(2, '0')}`;
    if ((progress.completedItems[itemId] ?? 0) > 0) {
      completedAny = true;
    } else if (firstUncompleted === -1) {
      firstUncompleted = i;
    }
  }

  if (!completedAny) return 0;
  if (firstUncompleted === -1) return cap - 1;
  return firstUncompleted;
}

/**
 * Counts how many unique items in a unit have been completed at least once.
 */
export function countUnitCompletedItems(
  unitId: string,
  itemCount: number,
  progress: UserProgressState
): number {
  const cap = Math.max(1, itemCount);
  if (progress.completedUnits[unitId]) return cap;
  const prefix = `${unitId}-`;
  let count = 0;
  for (const [id, hits] of Object.entries(progress.completedItems)) {
    if (hits > 0 && id.startsWith(prefix)) {
      count += 1;
    }
  }
  return Math.min(cap, count);
}

/**
 * Returns true once every item in a unit has been practiced at least once
 * (or the unit is already marked complete), enabling direct entry/retake of
 * the End-of-Unit Mastery Quiz.
 */
export function areUnitDrillsComplete(
  unitId: string,
  itemCount: number,
  progress: UserProgressState
): boolean {
  const cap = Math.max(1, itemCount);
  if (progress.completedUnits[unitId]) return true;
  for (let i = 0; i < cap; i++) {
    const itemId = `${unitId}-${String(i + 1).padStart(2, '0')}`;
    if ((progress.completedItems[itemId] ?? 0) <= 0) {
      return false;
    }
  }
  return true;
}

export function getOrderedActiveUnits(
  syllabus: SyllabusIndex
): SyllabusUnitMeta[] {
  return syllabus.units
    .filter((u) => u.status === 'active')
    .sort((a, b) => a.order - b.order);
}

/**
 * Returns the learner's current sequential frontier unit — the first active
 * unit not yet passed in syllabus order (or the final active unit if all are done).
 */
export function getActiveFrontierUnit(
  syllabus: SyllabusIndex,
  progress: UserProgressState
): SyllabusUnitMeta | null {
  const active = getOrderedActiveUnits(syllabus);
  if (!active.length) return null;
  return (
    active.find((u) => !progress.completedUnits[u.unit_id]) ??
    active[active.length - 1]
  );
}

/**
 * Enforces strict sequential chapter locking for logged-in learners:
 * - A0-U01 is always unlocked.
 * - Each subsequent active unit unlocks ONLY after all preceding units have been passed.
 * - Previously passed units always remain unlocked for review without erasing frontier progress.
 */
export function getUnitLockInfo(
  syllabus: SyllabusIndex,
  progress: UserProgressState,
  unitId: string,
  enforceLock: boolean
): UnitLockInfo {
  const active = getOrderedActiveUnits(syllabus);
  const idx = active.findIndex((u) => u.unit_id === unitId);
  if (idx === -1) {
    return { unlocked: false, requiredUnit: null, nextUnit: null };
  }

  const nextUnit = active[idx + 1] ?? null;

  if (!enforceLock || idx === 0) {
    return { unlocked: true, requiredUnit: null, nextUnit };
  }

  const firstUnpassedIdx = active.findIndex(
    (u) => !progress.completedUnits[u.unit_id]
  );

  // All active units completed -> everything is unlocked
  if (firstUnpassedIdx === -1) {
    return { unlocked: true, requiredUnit: null, nextUnit };
  }

  if (idx <= firstUnpassedIdx) {
    return { unlocked: true, requiredUnit: null, nextUnit };
  }

  return {
    unlocked: false,
    requiredUnit: active[firstUnpassedIdx],
    nextUnit,
  };
}

export function isLevelUnlockedForUser(
  syllabus: SyllabusIndex,
  progress: UserProgressState,
  level: CEFRLevel,
  enforceLock: boolean
): boolean {
  if (!enforceLock) return true;
  const levelUnits = getOrderedActiveUnits(syllabus).filter(
    (u) => u.level === level
  );
  if (!levelUnits.length) return false;
  return getUnitLockInfo(
    syllabus,
    progress,
    levelUnits[0].unit_id,
    enforceLock
  ).unlocked;
}

export function applyDrillPass(
  state: UserProgressState,
  itemId: string,
  xpEarned = 10
): UserProgressState {
  const nextState = touchStreak(state);
  const nextWeak = { ...nextState.weakItems };
  if (nextWeak[itemId]) {
    const remaining = nextWeak[itemId].misses - 1;
    if (remaining <= 0) {
      delete nextWeak[itemId];
    } else {
      nextWeak[itemId] = { ...nextWeak[itemId], misses: remaining };
    }
  }

  const today = getTodayIso();
  const baseTodayXp = nextState.todayXpDate === today ? (nextState.todayXp ?? 0) : 0;

  return {
    ...nextState,
    xp: nextState.xp + xpEarned,
    todayXp: baseTodayXp + xpEarned,
    todayXpDate: today,
    completedItems: {
      ...nextState.completedItems,
      [itemId]: (nextState.completedItems[itemId] ?? 0) + 1,
    },
    weakItems: nextWeak,
  };
}

export function applyWeakItem(
  state: UserProgressState,
  unitId: string,
  itemId: string
): UserProgressState {
  const nextState = touchStreak(state);
  const existing = nextState.weakItems[itemId];
  return {
    ...nextState,
    weakItems: {
      ...nextState.weakItems,
      [itemId]: {
        itemId,
        unitId,
        misses: (existing?.misses ?? 0) + 1,
        lastMissedAt: new Date().toISOString(),
      },
    },
  };
}

export function applyUnitCompletion(
  state: UserProgressState,
  unitId: string,
  accuracyPercent: number,
  bonusXp = 50
): UserProgressState {
  const nextState = touchStreak(state);
  const prev = nextState.completedUnits[unitId];
  const today = getTodayIso();
  const baseTodayXp = nextState.todayXpDate === today ? (nextState.todayXp ?? 0) : 0;

  const nextCheckpoints = { ...(nextState.unitCheckpoints ?? {}) };
  delete nextCheckpoints[unitId];
  const keepExistingLast =
    Boolean(nextState.lastUnitId) &&
    nextState.lastUnitId !== unitId &&
    !nextState.completedUnits[nextState.lastUnitId!];

  return {
    ...nextState,
    xp: nextState.xp + bonusXp,
    todayXp: baseTodayXp + bonusXp,
    todayXpDate: today,
    lastUnitId: keepExistingLast ? nextState.lastUnitId : unitId,
    lastItemIndex: keepExistingLast ? nextState.lastItemIndex : 0,
    unitCheckpoints: nextCheckpoints,
    completedUnits: {
      ...nextState.completedUnits,
      [unitId]: {
        unitId,
        completedAt: new Date().toISOString(),
        bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, accuracyPercent),
        attempts: (prev?.attempts ?? 0) + 1,
      },
    },
  };
}

/**
 * Computes graphical per-level completion percentages (A0–C1).
 * Uses granular item-level completion for active units so the progress chart
 * updates live even mid-unit, and unit-level counts across all 48 units.
 */
export function computeLevelPercentages(
  syllabus: SyllabusIndex,
  progress: UserProgressState
): { levels: LevelProgressSummary[]; overallPercentage: number } {
  const levels: LevelProgressSummary[] = syllabus.levels.map((lvl) => {
    const levelUnits = syllabus.units.filter((u) => u.level === lvl.level);
    const activeUnits = levelUnits.filter((u) => u.status === 'active');
    const completedUnits = levelUnits.filter((u) =>
      Boolean(progress.completedUnits[u.unit_id])
    ).length;

    const totalTrackedItems = levelUnits.reduce(
      (sum, u) => sum + (u.item_count ?? 18),
      0
    );

    let completedItemsCount = 0;
    for (const unit of levelUnits) {
      const unitCapacity = unit.item_count ?? 18;
      if (progress.completedUnits[unit.unit_id]) {
        completedItemsCount += unitCapacity;
      } else {
        const prefix = `${unit.unit_id}-`;
        const uniqueDone = Object.keys(progress.completedItems).filter((id) =>
          id.startsWith(prefix)
        ).length;
        completedItemsCount += Math.min(unitCapacity, uniqueDone);
      }
    }

    const percentage =
      totalTrackedItems > 0
        ? Math.min(100, Math.round((completedItemsCount / totalTrackedItems) * 100))
        : 0;

    return {
      level: lvl.level,
      name: lvl.name,
      percentage,
      completedUnits,
      totalUnits: levelUnits.length,
      activeUnits: activeUnits.length,
      completedItems: completedItemsCount,
      totalTrackedItems,
    };
  });

  const totalItemsAll = levels.reduce((s, l) => s + l.totalTrackedItems, 0);
  const doneItemsAll = levels.reduce((s, l) => s + l.completedItems, 0);
  const overallPercentage =
    totalItemsAll > 0 ? Math.round((doneItemsAll / totalItemsAll) * 100) : 0;

  return { levels, overallPercentage };
}

export const storageService = {
  async loadCloudProgress(): Promise<UserProgressState> {
    try {
      const res = await fetch('/api/slovo-progress', {
        method: 'GET',
        credentials: 'include',
      });
      if (!res.ok) {
        return createDefaultState();
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        progress?: UserProgressState;
      };
      return data.progress ?? createDefaultState();
    } catch (err) {
      console.error('[Slovo] Failed to load cloud progress:', err);
      return createDefaultState();
    }
  },

  async syncCloudProgress(
    state: UserProgressState
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch('/api/slovo-progress', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ progress: state }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        return {
          ok: false,
          error: data.error || `HTTP ${res.status}`,
        };
      }
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error';
      console.error('[Slovo] Cloud sync failed:', msg);
      return { ok: false, error: msg };
    }
  },
};
