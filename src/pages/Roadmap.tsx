import { useMemo } from 'react';
import type { ScriptMode, SyllabusIndex } from '../types/curriculum';
import {
  computeLevelPercentages,
  type UserProgressState,
} from '../lib/storageService';
import { LevelProgressChart } from '../components/LevelProgressChart';
import { UnitMap } from '../components/UnitMap';

interface RoadmapProps {
  syllabus: SyllabusIndex;
  progress: UserProgressState;
  scriptMode: ScriptMode;
  isGuest: boolean;
  enforceSequentialLock?: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  onSelectUnit: (unitId: string) => void;
  onBackToToday: () => void;
}

export function Roadmap({
  syllabus,
  progress,
  scriptMode,
  isGuest,
  enforceSequentialLock = false,
  syncStatus,
  onSelectUnit,
  onBackToToday,
}: RoadmapProps) {
  const { levels, overallPercentage } = useMemo(
    () => computeLevelPercentages(syllabus, progress),
    [syllabus, progress]
  );

  return (
    <main className="slovo-fade-up mx-auto max-w-4xl space-y-6 px-4 py-6 pb-24 sm:py-8 sm:pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#F59E0B]">A0–C1 Roadmap</p>
          <h1 className="mt-0.5 font-display text-2xl font-extrabold tracking-tight text-[#FFFFFF]">
            Complete Serbian Path
          </h1>
        </div>
        <button
          type="button"
          onClick={onBackToToday}
          className="min-h-[44px] rounded-xl border border-[#262626] bg-[#0D0D0D] px-4 text-xs font-semibold text-[#FFFFFF] transition-colors hover:border-[#404040] hover:bg-[#161616]"
        >
          ← Back to Today
        </button>
      </div>

      <LevelProgressChart
        levels={levels}
        overallPercentage={overallPercentage}
        isGuest={isGuest}
        syncStatus={syncStatus}
      />

      <UnitMap
        syllabus={syllabus}
        progress={progress}
        scriptMode={scriptMode}
        enforceSequentialLock={enforceSequentialLock}
        onSelectUnit={onSelectUnit}
      />
    </main>
  );
}
