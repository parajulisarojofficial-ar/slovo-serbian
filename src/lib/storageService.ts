import type { CEFRLevel, ScriptMode, SyllabusIndex } from '../types/curriculum';
import { supabase } from './supabaseClient';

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
  streakDays: number;
  lastPracticeDate: string | null;
  scriptMode: ScriptMode;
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

interface UserProgressRow {
  user_id: string;
  xp: number;
  streak_days: number;
  last_practice_date: string | null;
  script_mode: ScriptMode;
  last_unit_id: string | null;
  last_item_index: number;
  completed_units: Record<string, UnitProgressRecord> | null;
  completed_items: Record<string, number> | null;
  weak_items: Record<string, WeakItemRecord> | null;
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
    streakDays: 0,
    lastPracticeDate: null,
    scriptMode: 'dual',
    lastUnitId: null,
    lastItemIndex: 0,
    completedUnits: {},
    completedItems: {},
    weakItems: {},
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

  return {
    ...nextState,
    xp: nextState.xp + xpEarned,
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
  return {
    ...nextState,
    xp: nextState.xp + bonusXp,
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

function rowToState(row: UserProgressRow): UserProgressState {
  return {
    version: 2,
    xp: row.xp ?? 0,
    streakDays: row.streak_days ?? 0,
    lastPracticeDate: row.last_practice_date ?? null,
    scriptMode: row.script_mode ?? 'dual',
    lastUnitId: row.last_unit_id ?? null,
    lastItemIndex: row.last_item_index ?? 0,
    completedUnits: row.completed_units ?? {},
    completedItems: row.completed_items ?? {},
    weakItems: row.weak_items ?? {},
  };
}

function stateToRow(userId: string, state: UserProgressState): UserProgressRow {
  return {
    user_id: userId,
    xp: state.xp,
    streak_days: state.streakDays,
    last_practice_date: state.lastPracticeDate,
    script_mode: state.scriptMode,
    last_unit_id: state.lastUnitId,
    last_item_index: state.lastItemIndex,
    completed_units: state.completedUnits,
    completed_items: state.completedItems,
    weak_items: state.weakItems,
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
  async loadCloudProgress(userId: string): Promise<UserProgressState> {
    if (!supabase) return createDefaultState();

    const { data, error } = await supabase
      .from('user_progress')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle<UserProgressRow>();

    if (error) {
      console.error('[Slovo] Failed to load cloud progress:', error.message);
      return createDefaultState();
    }

    if (!data) {
      const fresh = createDefaultState();
      await supabase.from('user_progress').upsert(stateToRow(userId, fresh));
      return fresh;
    }

    return rowToState(data);
  },

  async syncCloudProgress(
    userId: string,
    state: UserProgressState
  ): Promise<{ ok: boolean; error?: string }> {
    if (!supabase) return { ok: false, error: 'Supabase not configured' };

    const { error } = await supabase
      .from('user_progress')
      .upsert(stateToRow(userId, state), { onConflict: 'user_id' });

    if (error) {
      console.error('[Slovo] Cloud sync failed:', error.message);
      return { ok: false, error: error.message };
    }

    return { ok: true };
  },
};
