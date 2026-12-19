import { useState } from 'react';
import type { CEFRLevel, SyllabusIndex } from '../types/curriculum';
import type { UserProgressState } from '../lib/storageService';
import { isUnitAvailable } from '../data/curriculumLoader';

interface UnitMapProps {
  syllabus: SyllabusIndex;
  progress: UserProgressState;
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

export function UnitMap({ syllabus, progress, onSelectUnit }: UnitMapProps) {
  const [selectedLevel, setSelectedLevel] = useState<CEFRLevel | 'ALL'>('ALL');

  const visibleLevels =
    selectedLevel === 'ALL'
      ? syllabus.levels
      : syllabus.levels.filter((lvl) => lvl.level === selectedLevel);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-semibold tracking-tight text-[#F3EFEA]">
            Curriculum
          </h2>
          <p className="text-xs text-[#A89F94]">
            48 units from first sounds to fluency — A0 unlocked with all 30 letters and 102 guided items
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_OPTIONS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setSelectedLevel(lvl)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all active:scale-[0.98] ${
                selectedLevel === lvl
                  ? 'bg-[#F3EFEA] text-[#0B0A09]'
                  : 'border border-[#26221E] bg-[#141210] text-[#A89F94] hover:border-[#3D362F] hover:text-[#F3EFEA]'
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
          const completedCount = levelUnits.filter(
            (u) => Boolean(progress.completedUnits[u.unit_id])
          ).length;

          return (
            <div key={lvl.level} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#26221E] pb-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-md border border-[#26221E] bg-[#141210] px-2 py-0.5 font-mono text-xs font-medium text-[#D4714A]">
                    {lvl.level}
                  </span>
                  <h3 className="font-serif text-base font-semibold text-[#F3EFEA]">
                    {lvl.name}
                  </h3>
                </div>
                <span className="text-xs text-[#A89F94]">
                  {completedCount} of {levelUnits.length} completed
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#A89F94]">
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
                      className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                        playable
                          ? completion
                            ? 'border-[#6FB587]/45 bg-[#141210] active:scale-[0.99] hover:border-[#6FB587]'
                            : 'border-[#26221E] bg-[#141210] active:scale-[0.99] hover:border-[#D4714A]/65 hover:bg-[#1B1815]'
                          : 'cursor-not-allowed border-[#1D1A17] bg-[#0F0E0C] opacity-60'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-medium text-[#736B62]">
                            {unit.unit_id}
                          </span>
                          {playable ? (
                            completion ? (
                              <span className="text-[11px] font-medium text-[#6FB587]">
                                Completed, {completion.bestAccuracy}%
                              </span>
                            ) : (
                              <span className="text-[11px] text-[#A89F94]">
                                {unit.unit_id === 'A0-U01'
                                  ? `${unit.item_count ?? 30} letters`
                                  : `${unit.item_count ?? 18} words`}
                              </span>
                            )
                          ) : (
                            <span className="text-[11px] text-[#736B62]">
                              Planned
                            </span>
                          )}
                        </div>
                        <h4 className="mt-2 font-serif text-[15px] font-semibold text-[#F3EFEA]">
                          {unit.title}
                        </h4>
                        <p className="mt-1 text-xs leading-relaxed text-[#A89F94]">
                          {unit.subtitle}
                        </p>
                      </div>

                      {playable && (
                        <div className="mt-4 flex items-center justify-between border-t border-[#26221E] pt-3 text-xs">
                          <span className="inline-flex items-center gap-1 font-medium text-[#F3EFEA] group-hover:text-[#D4714A]">
                            <span>
                              {completion ? 'Practice again' : 'Open unit'}
                            </span>
                            <span className="transition-transform group-hover:translate-x-0.5">
                              →
                            </span>
                          </span>
                          <span className="text-[11px] text-[#736B62]">
                            Listen, speak, type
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
