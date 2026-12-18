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

function getSerbianGreeting(): { serbian: string; english: string } {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) {
    return { serbian: 'Добро јутро', english: 'Good morning' };
  }
  if (hour >= 11 && hour < 18) {
    return { serbian: 'Добар дан', english: 'Good afternoon' };
  }
  if (hour >= 18 && hour < 23) {
    return { serbian: 'Добро вече', english: 'Good evening' };
  }
  return { serbian: 'Лаку ноћ', english: 'Quiet night for practice' };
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

  const greeting = getSerbianGreeting();
  const firstName = userDisplayName?.trim().split(/\s+/)[0] ?? null;

  return (
    <main className="slovo-fade-up mx-auto max-w-3xl space-y-6 px-4 py-7 sm:py-8">
      {isGuest && !userEmail && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#D9A14A]/35 bg-[#D9A14A]/8 p-4 sm:flex-row sm:items-center">
          <div className="space-y-0.5 text-xs">
            <p className="font-semibold text-[#E8C078]">
              Guest session — progress is not saved
            </p>
            <p className="text-[#A89F94]">
              Log in or verify an account to keep your XP, streak, and unit checkpoints across devices.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="shrink-0 rounded-xl bg-[#F3EFEA] px-4 py-2 text-xs font-semibold text-[#0B0A09] transition-colors active:scale-[0.985] hover:bg-white"
          >
            Log In / Sign Up
          </button>
        </div>
      )}

      {userEmail && resumeUnit && (
        <section className="group flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#6FB587]/40 bg-[#141210] p-5 transition-colors hover:border-[#6FB587]/70 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 text-xs">
              <span className="font-medium text-[#6FB587]">
                Continue where you left off
              </span>
              <span className="font-mono text-[#A89F94]">
                {resumeUnit.unit_id}
                {progress.lastItemIndex > 0
                  ? `, item ${progress.lastItemIndex + 1}`
                  : ''}
              </span>
            </div>
            <h2 className="font-serif text-lg font-semibold text-[#F3EFEA]">
              {resumeUnit.title}
            </h2>
            <p className="text-xs text-[#A89F94]">
              Synced for {userDisplayName || userEmail}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              onSelectUnit(resumeUnit.unit_id, progress.lastItemIndex)
            }
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#F3EFEA] px-5 py-2.5 text-xs font-semibold text-[#0B0A09] transition-all active:scale-[0.985] hover:bg-white"
          >
            <span>Resume lesson</span>
            <span className="transition-transform group-hover:translate-x-0.5">
              →
            </span>
          </button>
        </section>
      )}

      <section className="rounded-2xl border border-[#26221E] bg-[#141210] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#D4714A]">
              {greeting.english}
              {firstName ? `, ${firstName}` : ''}
            </p>
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-[#F3EFEA] sm:text-[28px] sm:leading-snug">
              {greeting.serbian}. Listen, speak, and write Serbian by hand.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-[#A89F94]">
              Native recordings at full and 0.7x speed, spoken check-ins, and real Serbian Cyrillic and Latin typing on your own keyboard.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenKeyboardModal}
            className="shrink-0 rounded-xl border border-[#26221E] bg-[#0B0A09] px-4 py-2.5 text-xs font-medium text-[#F3EFEA] transition-colors active:scale-[0.985] hover:border-[#3D362F] hover:bg-[#1B1815]"
          >
            Keyboard guide
          </button>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3 border-t border-[#26221E] pt-4 text-center sm:text-left">
          <div className="rounded-xl border border-[#26221E] bg-[#0B0A09] px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[#736B62]">A0 units</p>
            <p className="mt-0.5 text-base font-semibold text-[#F3EFEA]">
              {completedA0} of {activeA0Units.length} done
            </p>
          </div>
          <div className="rounded-xl border border-[#26221E] bg-[#0B0A09] px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[#736B62]">
              Streak and XP
            </p>
            <p className="mt-0.5 text-base font-semibold text-[#F3EFEA]">
              {progress.streakDays}d, {progress.xp} XP
            </p>
          </div>
          <div className="rounded-xl border border-[#26221E] bg-[#0B0A09] px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[#736B62]">
              Review queue
            </p>
            <p className="mt-0.5 text-base font-semibold text-[#F3EFEA]">
              {weakCount} {weakCount === 1 ? 'item' : 'items'}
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

      <footer className="border-t border-[#26221E] pt-4 text-center text-[11px] text-[#736B62]">
        Audio via ElevenLabs
      </footer>
    </main>
  );
}
