import { useState } from 'react';
import type { CEFRLevel, ScriptMode, SyllabusIndex } from '../types/curriculum';
import type { UserProgressState } from '../lib/storageService';
import { isUnitAvailable } from '../data/curriculumLoader';
import { formatScriptCopy } from '../lib/serbian/scriptFormat';

interface UnitMapProps {
  syllabus: SyllabusIndex;
  progress: UserProgressState;
  scriptMode: ScriptMode;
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
  onSelectUnit,
}: UnitMapProps) {
  const [selectedLevel, setSelectedLevel] = useState<CEFRLevel | 'ALL'>('ALL');

  const visibleLevels =
    selectedLevel === 'ALL'
      ? syllabus.levels
      : syllabus.levels.filter((lvl) => lvl.level === selectedLevel);

  return (
    <section aria-label="Full A0 to C1 Syllabus" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold tracking-tight text-[#FFFFFF]">
            Full Syllabus
          </h2>
          <p className="text-xs text-[#B3B3B3]">
            48 units from first sounds to fluency — A0 unlocked with 102 guided items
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
              onClick={() => setSelectedLevel(lvl)}
              aria-pressed={selectedLevel === lvl}
              className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold transition-colors ${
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

      <div className="space-y-8">
        {visibleLevels.map((lvl) => {
          const levelUnits = syllabus.units.filter((u) => u.level === lvl.level);
          const completedCount = levelUnits.filter((u) =>
            Boolean(progress.completedUnits[u.unit_id])
          ).length;

          return (
            <div key={lvl.level} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#262626] pb-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-md border border-[#262626] bg-[#161616] px-2 py-0.5 font-mono text-xs font-semibold text-[#F59E0B]">
                    {lvl.level}
                  </span>
                  <h3 className="font-serif text-base font-semibold text-[#FFFFFF]">
                    {lvl.name}
                  </h3>
                </div>
                <span className="text-xs text-[#B3B3B3]">
                  {completedCount} of {levelUnits.length} completed
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#B3B3B3]">
                {lvl.description}
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {levelUnits.map((unit) => {
                  const playable =
                    unit.status === 'active' && isUnitAvailable(unit.unit_id);
                  const completion = progress.completedUnits[unit.unit_id];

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
                          : 'cursor-not-allowed border-[#1A1A1A] bg-[#080808] opacity-65'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-medium text-[#B3B3B3]">
                            {unit.unit_id}
                          </span>
                          {playable ? (
                            completion ? (
                              <span className="text-[11px] font-semibold text-[#34D399]">
                                Completed · {completion.bestAccuracy}%
                              </span>
                            ) : (
                              <span className="text-[11px] text-[#B3B3B3]">
                                {unit.unit_id === 'A0-U01'
                                  ? `${unit.item_count ?? 30} letters`
                                  : `${unit.item_count ?? 18} words`}
                              </span>
                            )
                          ) : (
                            <span className="text-[11px] text-[#8A8A8A]">
                              Planned
                            </span>
                          )}
                        </div>
                        <h4 className="mt-2 font-serif text-[15px] font-semibold text-[#FFFFFF]">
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
                              {completion ? 'Practice again' : 'Open unit'}
                            </span>
                            <span className="transition-transform group-hover:translate-x-0.5">
                              →
                            </span>
                          </span>
                          <span className="text-[11px] text-[#B3B3B3]">
                            Listen · Speak · Quiz
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
