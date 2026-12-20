import type { CEFRLevel, ScriptMode, SyllabusIndex } from '../types/curriculum';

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
  completedUnits: Record<string, UnitProgressRecord>;
  completedItems: Record<string, number>;
  weakItems: Record<string, WeakItemRecord>;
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
  return {
    ...state,
    lastUnitId: unitId,
    lastItemIndex: itemIndex,
  };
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

  return {
    ...nextState,
    xp: nextState.xp + bonusXp,
    todayXp: baseTodayXp + bonusXp,
    todayXpDate: today,
    lastUnitId: unitId,
    lastItemIndex: 0,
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
