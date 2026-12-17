import { useMemo } from 'react';
import type { SyllabusIndex } from '../types/curriculum';
import {
  computeLevelPercentages,
  type UserProgressState,
} from '../lib/storageService';
import { LevelProgressChart } from '../components/LevelProgressChart';
import { UnitMap } from '../components/UnitMap';

interface HomeProps {
  syllabus: SyllabusIndex;
  progress: UserProgressState;
  userEmail: string | null;
  userDisplayName?: string | null;
  isGuest: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  onSelectUnit: (unitId: string, resumeFromItemIndex?: number) => void;
  onOpenAuthModal: () => void;
  onOpenKeyboardModal: () => void;
}

export function Home({
  syllabus,
  progress,
  userEmail,
  userDisplayName,
  isGuest,
  syncStatus,
  onSelectUnit,
  onOpenAuthModal,
  onOpenKeyboardModal,
}: HomeProps) {
  const activeA0Units = syllabus.units.filter((u) => u.status === 'active');
  const completedA0 = activeA0Units.filter((u) =>
    Boolean(progress.completedUnits[u.unit_id])
  ).length;
  const weakCount = Object.keys(progress.weakItems).length;

  const { levels, overallPercentage } = useMemo(
    () => computeLevelPercentages(syllabus, progress),
    [syllabus, progress]
  );

  const resumeUnit = progress.lastUnitId
    ? syllabus.units.find(
        (u) => u.unit_id === progress.lastUnitId && u.status === 'active'
      )
    : null;

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-7">
      {isGuest && !userEmail && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#F59E0B]/45 bg-[#F59E0B]/10 p-4 sm:flex-row sm:items-center">
          <div className="space-y-0.5 text-xs text-[#FCD34D]">
            <p className="font-semibold">
              Guest Mode — Progress is not tracked or saved
            </p>
            <p className="text-[#FDE68A]/80">
              Log in or create an account to save your XP, streaks, and continue from any device.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="shrink-0 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black hover:opacity-90"
          >
            Log In / Sign Up
          </button>
        </div>
      )}

      {userEmail && resumeUnit && (
        <section className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#10B981]/45 bg-[#0D0D0D] p-5 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[#10B981]/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#10B981]">
                Continue Learning
              </span>
              <span className="font-mono text-xs text-[#8A8A8A]">
                {resumeUnit.unit_id}
                {progress.lastItemIndex > 0
                  ? ` • Item ${progress.lastItemIndex + 1}`
                  : ''}
              </span>
            </div>
            <h2 className="text-base font-semibold text-[#F5F5F5]">
              {resumeUnit.title}
            </h2>
            <p className="text-xs text-[#8A8A8A]">
              Synced for {userDisplayName || userEmail} — pick up right where you left off.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              onSelectUnit(resumeUnit.unit_id, progress.lastItemIndex)
            }
            className="shrink-0 rounded-xl bg-white px-5 py-2.5 text-xs font-semibold text-black transition-opacity hover:opacity-90"
          >
            Resume Lesson →
          </button>
        </section>
      )}

      <section className="rounded-2xl border border-[#1F1F1F] bg-[#0D0D0D] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <p className="font-mono text-xs uppercase tracking-widest text-[#8A8A8A]">
              Слово • Audio-First Serbian
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#F5F5F5]">
              Listen. Speak. Type in both scripts.
            </h1>
            <p className="max-w-xl text-xs leading-relaxed text-[#8A8A8A]">
              Every item pairs native 1.0x and 0.7x audio with live pronunciation checks and native OS Serbian Cyrillic &amp; Latin keyboard drills.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenKeyboardModal}
            className="shrink-0 rounded-xl border border-[#1F1F1F] bg-black px-4 py-2.5 text-xs font-semibold text-[#F5F5F5] transition-colors hover:border-[#3A3A3A]"
          >
            Setup OS Keyboards
          </button>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2.5 border-t border-[#1F1F1F] pt-4 text-center sm:text-left">
          <div className="rounded-xl border border-[#1F1F1F] bg-black px-3 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-[#8A8A8A]">
              A0 Units
            </p>
            <p className="mt-0.5 text-base font-semibold text-[#F5F5F5]">
              {completedA0}/{activeA0Units.length} done
            </p>
          </div>
          <div className="rounded-xl border border-[#1F1F1F] bg-black px-3 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-[#8A8A8A]">
              Streak / XP
            </p>
            <p className="mt-0.5 text-base font-semibold text-[#F5F5F5]">
              {progress.streakDays}d • {progress.xp} XP
            </p>
          </div>
          <div className="rounded-xl border border-[#1F1F1F] bg-black px-3 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-[#8A8A8A]">
              Weak Items
            </p>
            <p className="mt-0.5 text-base font-semibold text-[#F5F5F5]">
              {weakCount}
            </p>
          </div>
        </div>
      </section>

      <LevelProgressChart
        levels={levels}
        overallPercentage={overallPercentage}
        isGuest={isGuest && !userEmail}
        syncStatus={syncStatus}
      />

      <UnitMap
        syllabus={syllabus}
        progress={progress}
        onSelectUnit={(id) => onSelectUnit(id, 0)}
      />
    </main>
  );
}
