import { useState } from 'react';
import type { CEFRLevel, ScriptMode, SyllabusIndex } from '../types/curriculum';
import {
  countUnitCompletedItems,
  getUnitLockInfo,
  type UserProgressState,
} from '../lib/storageService';
import { isUnitAvailable } from '../data/curriculumLoader';
import { formatScriptCopy } from '../lib/serbian/scriptFormat';

interface UnitMapProps {
  syllabus: SyllabusIndex;
  progress: UserProgressState;
  scriptMode: ScriptMode;
  enforceSequentialLock?: boolean;
  onSelectUnit: (unitId: string) => void;
}

const FILTER_OPTIONS: Array<CEFRLevel | 'ALL'> = [
  'ALL',
  'A0',
  'A1',
  'A2',
  'B1',
  'B2',
  'C1',
];

export function UnitMap({
  syllabus,
  progress,
  scriptMode,
  enforceSequentialLock = false,
  onSelectUnit,
}: UnitMapProps) {
  const [selectedLevel, setSelectedLevel] = useState<CEFRLevel | 'ALL'>('ALL');
  const [expandedLevels, setExpandedLevels] = useState<Record<CEFRLevel, boolean>>(
    () => {
      const initial: Record<CEFRLevel, boolean> = {
        A0: true,
        A1: false,
        A2: false,
        B1: false,
        B2: false,
        C1: false,
      };
      for (const lvl of syllabus.levels) {
        const hasActive = syllabus.units.some(
          (u) =>
            u.level === lvl.level &&
            u.status === 'active' &&
            isUnitAvailable(u.unit_id)
        );
        if (hasActive) {
          initial[lvl.level] = true;
        }
      }
      return initial;
    }
  );

  const visibleLevels =
    selectedLevel === 'ALL'
      ? syllabus.levels
      : syllabus.levels.filter((lvl) => lvl.level === selectedLevel);

  const handleSelectFilter = (lvl: CEFRLevel | 'ALL') => {
    setSelectedLevel(lvl);
    if (lvl !== 'ALL') {
      setExpandedLevels((prev) => ({ ...prev, [lvl]: true }));
    }
  };

  const toggleLevel = (lvl: CEFRLevel) => {
    setExpandedLevels((prev) => ({ ...prev, [lvl]: !prev[lvl] }));
  };

  const unlockedUnits = syllabus.units.filter(
    (u) => u.status === 'active' && isUnitAvailable(u.unit_id)
  );
  const uniqueUnlockedLevels = Array.from(
    new Set(unlockedUnits.map((u) => u.level))
  );
  const unlockedLevels =
    uniqueUnlockedLevels.length > 2
      ? `${uniqueUnlockedLevels[0]}–${uniqueUnlockedLevels[uniqueUnlockedLevels.length - 1]}`
      : uniqueUnlockedLevels.join(' & ');
  const unlockedItemsTotal = unlockedUnits.reduce(
    (sum, u) => sum + (u.item_count ?? 18),
    0
  );

  return (
    <section aria-label="Full A0 to C1 Syllabus" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-extrabold tracking-tight text-[#FFFFFF]">
            Full Syllabus
          </h2>
          <p className="text-xs text-[#B3B3B3]">
            {syllabus.units.length} units from first sounds to fluency —{' '}
            {unlockedLevels || 'A0'} unlocked ({unlockedUnits.length} units,{' '}
            {unlockedItemsTotal} guided items)
          </p>
        </div>

        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Filter syllabus by CEFR level"
        >
          {FILTER_OPTIONS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => handleSelectFilter(lvl)}
              aria-pressed={selectedLevel === lvl}
              className={`min-h-[44px] min-w-[44px] rounded-xl px-3 text-xs font-semibold transition-colors ${
                selectedLevel === lvl
                  ? 'bg-[#F59E0B] text-[#000000]'
                  : 'border border-[#262626] bg-[#0D0D0D] text-[#B3B3B3] hover:border-[#404040] hover:text-[#FFFFFF]'
              }`}
            >
              {lvl === 'ALL' ? 'All levels' : lvl}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        {visibleLevels.map((lvl) => {
          const levelUnits = syllabus.units.filter((u) => u.level === lvl.level);
          const activeCount = levelUnits.filter(
            (u) => u.status === 'active' && isUnitAvailable(u.unit_id)
          ).length;
          const completedCount = levelUnits.filter((u) =>
            Boolean(progress.completedUnits[u.unit_id])
          ).length;
          const isExpanded =
            selectedLevel === lvl.level || Boolean(expandedLevels[lvl.level]);
          const panelId = `cefr-panel-${lvl.level}`;

          return (
            <div
              key={lvl.level}
              className="overflow-hidden rounded-2xl border border-[#262626] bg-[#0D0D0D]"
            >
              <button
                type="button"
                onClick={() => toggleLevel(lvl.level)}
                aria-expanded={isExpanded}
                aria-controls={panelId}
                className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#141414] sm:px-5"
              >
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
                  <span className="rounded-lg border border-[#262626] bg-[#161616] px-2.5 py-1 font-mono text-xs font-bold text-[#F59E0B]">
                    {lvl.level}
                  </span>
                  <h3 className="font-display text-base font-extrabold text-[#FFFFFF]">
                    {lvl.name}
                  </h3>
                  {activeCount > 0 ? (
                    <span className="rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-0.5 text-xs font-semibold text-[#34D399]">
                      Unlocked
                    </span>
                  ) : (
                    <span className="rounded-lg border border-[#262626] bg-[#161616] px-2 py-0.5 text-xs font-medium text-[#A3A3A3]">
                      Coming soon
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-xs font-medium text-[#B3B3B3] tabular-nums">
                    {activeCount > 0
                      ? `${completedCount}/${levelUnits.length} done`
                      : `${levelUnits.length} units`}
                  </span>
                  <svg
                    className={`h-4 w-4 text-[#B3B3B3] transition-transform duration-200 ${
                      isExpanded ? 'rotate-180' : 'rotate-0'
                    }`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </div>
              </button>

              {isExpanded && (
                <div
                  id={panelId}
                  className="space-y-4 border-t border-[#262626] bg-[#000000]/40 p-4 sm:p-5"
                >
                  <p className="text-xs leading-relaxed text-[#B3B3B3]">
                    {lvl.description}
                  </p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {levelUnits.map((unit) => {
                      const available =
                        unit.status === 'active' && isUnitAvailable(unit.unit_id);
                      const lockInfo = available
                        ? getUnitLockInfo(
                            syllabus,
                            progress,
                            unit.unit_id,
                            enforceSequentialLock
                          )
                        : { unlocked: false, requiredUnit: null, nextUnit: null };
                      const isLocked = available && !lockInfo.unlocked;
                      const playable = available && lockInfo.unlocked;
                      const completion = progress.completedUnits[unit.unit_id];
                      const unitCap = unit.item_count ?? 18;
                      const unitDone = available
                        ? countUnitCompletedItems(unit.unit_id, unitCap, progress)
                        : 0;

                      return (
                        <button
                          key={unit.unit_id}
                          type="button"
                          disabled={!playable}
                          onClick={() => playable && onSelectUnit(unit.unit_id)}
                          className={`group flex min-h-[124px] flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                            playable
                              ? completion
                                ? 'border-[#10B981]/50 bg-[#0D0D0D] active:scale-[0.99] hover:border-[#10B981]'
                                : 'border-[#262626] bg-[#0D0D0D] active:scale-[0.99] hover:border-[#F59E0B]/70 hover:bg-[#161616]'
                              : 'cursor-not-allowed border-[#1A1A1A] bg-[#080808] opacity-75'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-medium text-[#B3B3B3]">
                                {unit.unit_id}
                              </span>
                              {playable ? (
                                completion ? (
                                  <span className="text-xs font-semibold text-[#34D399]">
                                    Completed · {completion.bestAccuracy}%
                                  </span>
                                ) : unitDone > 0 ? (
                                  <span className="text-xs font-semibold text-[#F59E0B] tabular-nums">
                                    In progress · {unitDone}/{unitCap}
                                  </span>
                                ) : (
                                  <span className="text-xs text-[#B3B3B3]">
                                    {unit.unit_id === 'A0-U01'
                                      ? `${unitCap} letters · 12-Q quiz`
                                      : unit.level === 'A0'
                                        ? `${unitCap} words · 11-Q quiz`
                                        : `${unitCap} phrases`}
                                  </span>
                                )
                              ) : isLocked ? (
                                <span className="text-xs font-semibold text-[#A3A3A3]">
                                  🔒 Pass {lockInfo.requiredUnit?.unit_id ?? 'prev'}
                                </span>
                              ) : (
                                <span className="text-xs text-[#A3A3A3]">
                                  Planned
                                </span>
                              )}
                            </div>
                            <h4
                              className={`mt-2 font-display text-[15px] font-bold ${
                                isLocked ? 'text-[#A3A3A3]' : 'text-[#FFFFFF]'
                              }`}
                            >
                              {formatScriptCopy(unit.title, scriptMode)}
                            </h4>
                            <p className="mt-1 text-xs leading-relaxed text-[#B3B3B3]">
                              {formatScriptCopy(unit.subtitle, scriptMode)}
                            </p>
                          </div>

                          {playable && (
                            <div className="mt-4 flex items-center justify-between border-t border-[#262626] pt-3 text-xs">
                              <span className="inline-flex items-center gap-1 font-semibold text-[#FFFFFF] group-hover:text-[#F59E0B]">
                                <span>
                                  {completion
                                    ? 'Practice again'
                                    : unitDone > 0
                                      ? 'Resume unit'
                                      : 'Open unit'}
                                </span>
                                <span className="transition-transform group-hover:translate-x-0.5">
                                  →
                                </span>
                              </span>
                              <span className="text-xs text-[#B3B3B3]">
                                {unit.level === 'A0'
                                  ? 'Listen · Speak · Quiz'
                                  : 'Listen · Speak · Drill'}
                              </span>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
