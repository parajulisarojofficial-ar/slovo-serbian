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
          <h2 className="text-lg font-semibold tracking-tight text-[#F5F5F5]">
            A0–C1 Curriculum Roadmap
          </h2>
          <p className="text-xs text-[#8A8A8A]">
            48 structured units • Phase 1 A0 unlocked (90 audio-first drills)
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_OPTIONS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setSelectedLevel(lvl)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                selectedLevel === lvl
                  ? 'bg-white text-black'
                  : 'border border-[#1F1F1F] bg-[#0D0D0D] text-[#8A8A8A] hover:text-[#F5F5F5]'
              }`}
            >
              {lvl === 'ALL' ? 'All Levels' : lvl}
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
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1F1F1F] pb-2">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-md border border-[#1F1F1F] bg-[#0D0D0D] px-2 py-0.5 font-mono text-xs font-semibold text-white">
                    {lvl.level}
                  </span>
                  <h3 className="text-sm font-semibold text-[#F5F5F5]">
                    {lvl.name}
                  </h3>
                </div>
                <span className="text-xs text-[#8A8A8A]">
                  {completedCount}/{levelUnits.length} completed
                </span>
              </div>
              <p className="text-xs text-[#8A8A8A]">{lvl.description}</p>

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
                      className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition-colors ${
                        playable
                          ? completion
                            ? 'border-[#10B981]/50 bg-[#0D0D0D] hover:border-[#10B981]'
                            : 'border-[#1F1F1F] bg-[#0D0D0D] hover:border-white/50'
                          : 'cursor-not-allowed border-[#141414] bg-[#070707] opacity-60'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold text-[#8A8A8A]">
                            {unit.unit_id}
                          </span>
                          {playable ? (
                            completion ? (
                              <span className="rounded-full bg-[#10B981]/15 px-2 py-0.5 text-[10px] font-semibold text-[#10B981]">
                                Done • {completion.bestAccuracy}%
                              </span>
                            ) : (
                              <span className="rounded-full border border-[#1F1F1F] bg-black px-2 py-0.5 text-[10px] font-medium text-[#F5F5F5]">
                                {unit.item_count ?? 18} items
                              </span>
                            )
                          ) : (
                            <span className="rounded-full border border-[#1F1F1F] px-2 py-0.5 text-[10px] text-[#666666]">
                              Coming soon
                            </span>
                          )}
                        </div>
                        <h4 className="mt-2 text-sm font-semibold text-[#F5F5F5]">
                          {unit.title}
                        </h4>
                        <p className="mt-1 text-xs leading-relaxed text-[#8A8A8A]">
                          {unit.subtitle}
                        </p>
                      </div>

                      {playable && (
                        <div className="mt-4 flex items-center justify-between border-t border-[#1F1F1F] pt-3 text-xs">
                          <span className="font-medium text-white group-hover:underline">
                            {completion ? 'Practice Again →' : 'Start Unit →'}
                          </span>
                          <span className="text-[11px] text-[#8A8A8A]">
                            Audio + Speak + Type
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
