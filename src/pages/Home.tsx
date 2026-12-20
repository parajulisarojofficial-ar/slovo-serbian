import { useMemo } from 'react';
import type { ScriptMode, SyllabusIndex } from '../types/curriculum';
import {
  computeLevelPercentages,
  getTodayXp,
  type UserProgressState,
} from '../lib/storageService';
import {
  formatBilingual,
  formatScriptCopy,
  getTimeOfDayGreeting,
} from '../lib/serbian/scriptFormat';

interface HomeProps {
  syllabus: SyllabusIndex;
  progress: UserProgressState;
  scriptMode: ScriptMode;
  learnedCount: number;
  userEmail: string | null;
  userDisplayName?: string | null;
  isGuest: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  onSelectUnit: (
    unitId: string,
    resumeFromItemIndex?: number,
    autoStart?: boolean
  ) => void;
  onOpenLearned: () => void;
  onOpenRoadmap: () => void;
  onOpenAuthModal: () => void;
}

export function Home({
  syllabus,
  progress,
  scriptMode,
  learnedCount,
  userEmail,
  userDisplayName,
  isGuest,
  syncStatus,
  onSelectUnit,
  onOpenLearned,
  onOpenRoadmap,
  onOpenAuthModal,
}: HomeProps) {
  const a0Units = useMemo(
    () => syllabus.units.filter((u) => u.level === 'A0' && u.status === 'active'),
    [syllabus.units]
  );

  const completedA0Count = useMemo(
    () => a0Units.filter((u) => Boolean(progress.completedUnits[u.unit_id])).length,
    [a0Units, progress.completedUnits]
  );

  const { levels } = useMemo(
    () => computeLevelPercentages(syllabus, progress),
    [syllabus, progress]
  );

  const a0Summary = levels.find((l) => l.level === 'A0');
  const a0Percentage = a0Summary?.percentage ?? 0;
  const todayXp = getTodayXp(progress);

  // Determine the single "Up Next" active unit for calm daily focus
  const upNextUnit = useMemo(() => {
    if (progress.lastUnitId) {
      const last = a0Units.find((u) => u.unit_id === progress.lastUnitId);
      if (last && (!progress.completedUnits[last.unit_id] || progress.lastItemIndex > 0)) {
        return last;
      }
    }
    const firstIncomplete = a0Units.find((u) => !progress.completedUnits[u.unit_id]);
    return firstIncomplete ?? a0Units[0];
  }, [a0Units, progress.completedUnits, progress.lastItemIndex, progress.lastUnitId]);

  const upNextTotal = upNextUnit?.item_count ?? 18;
  const upNextPrefix = upNextUnit ? `${upNextUnit.unit_id}-` : '';
  const upNextCompletedItems = useMemo(() => {
    if (!upNextUnit) return 0;
    if (progress.completedUnits[upNextUnit.unit_id]) return upNextTotal;
    const uniqueDone = Object.keys(progress.completedItems).filter((id) =>
      id.startsWith(upNextPrefix)
    ).length;
    return Math.min(upNextTotal, uniqueDone);
  }, [
    progress.completedItems,
    progress.completedUnits,
    upNextPrefix,
    upNextTotal,
    upNextUnit,
  ]);

  const resumeIndex =
    upNextUnit && progress.lastUnitId === upNextUnit.unit_id
      ? Math.min(progress.lastItemIndex, Math.max(0, upNextTotal - 1))
      : upNextCompletedItems > 0 && upNextCompletedItems < upNextTotal
        ? upNextCompletedItems
        : 0;

  const isStarted =
    upNextCompletedItems > 0 ||
    (upNextUnit && progress.lastUnitId === upNextUnit.unit_id && resumeIndex > 0);
  const currentStepDisplay = Math.min(
    upNextTotal,
    Math.max(upNextCompletedItems, resumeIndex)
  );
  const upNextPercent =
    upNextTotal > 0 ? Math.round((currentStepDisplay / upNextTotal) * 100) : 0;
  const estimatedMinutes = Math.max(
    2,
    Math.round(((upNextTotal - currentStepDisplay) / 5) || 4)
  );

  const greeting = getTimeOfDayGreeting();
  const serbianGreeting = formatBilingual(
    greeting.cyrillic,
    greeting.latin,
    scriptMode
  );
  const firstName = userDisplayName?.trim().split(/\s+/)[0] ?? null;

  // Logged-in users always see a clear Continue CTA; guests see Resume/Start
  const primaryCtaLabel = userEmail
    ? isStarted
      ? `Continue ${upNextUnit?.unit_id ?? 'Lesson'} →`
      : 'Continue Learning →'
    : isStarted
      ? 'Resume Lesson →'
      : 'Start Lesson →';

  return (
    <main className="slovo-fade-up mx-auto max-w-4xl space-y-6 px-4 py-6 pb-24 sm:py-8 sm:pb-12">
      {isGuest && !userEmail && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#F59E0B]/40 bg-[#0D0D0D] p-4 sm:flex-row sm:items-center">
          <div className="space-y-0.5 text-xs">
            <p className="font-semibold text-[#F59E0B]">
              Guest mode — progress is not saved
            </p>
            <p className="text-[#B3B3B3]">
              Log in or verify an account to sync XP, learned words, and checkpoints across devices.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="min-h-[44px] w-full shrink-0 rounded-xl bg-[#F59E0B] px-4 text-xs font-bold text-[#000000] transition-colors hover:bg-[#FBBF24] sm:w-auto"
          >
            Log In / Sign Up
          </button>
        </div>
      )}

      {/* Compact Greeting + Minimal Daily Pills */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#F59E0B]">
            {greeting.english}
            {firstName ? `, ${firstName}` : ''}
          </p>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-[#FFFFFF] sm:text-3xl">
            {serbianGreeting}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className="rounded-xl border border-[#262626] bg-[#0D0D0D] px-3 py-1.5 font-medium text-[#FFFFFF]"
            title="Current practice streak"
          >
            {progress.streakDays}d streak
          </span>
          <span
            className="rounded-xl border border-[#262626] bg-[#0D0D0D] px-3 py-1.5 font-medium text-[#FFFFFF]"
            title={`Total XP: ${progress.xp}`}
          >
            {todayXp > 0 ? `${todayXp} XP today` : `${progress.xp} XP`}
          </span>
          <span
            className="rounded-xl border border-[#F59E0B]/40 bg-[#0D0D0D] px-3 py-1.5 font-mono font-semibold text-[#F59E0B]"
            title="A0 Foundations mastery"
          >
            A0 {a0Percentage}%
          </span>
        </div>
      </section>

      {/* Single-Focus "Up Next / Continue" Hero Card */}
      {upNextUnit && (
        <section
          aria-label="Up Next Lesson"
          className={`rounded-2xl border bg-[#0D0D0D] p-5 sm:p-7 ${
            userEmail ? 'border-[#10B981]/45' : 'border-[#262626]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#F59E0B] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#000000]">
                {userEmail ? 'Continue' : 'Up Next'}
              </span>
              <span className="font-mono text-xs font-semibold text-[#FFFFFF]">
                {upNextUnit.unit_id}
              </span>
              {userEmail && (
                <span className="rounded-md border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-0.5 text-[11px] font-medium text-[#34D399]">
                  {syncStatus === 'syncing'
                    ? 'Saving...'
                    : syncStatus === 'error'
                      ? 'Sync pending'
                      : `Synced · ${firstName || userEmail}`}
                </span>
              )}
            </div>
            <span className="font-mono text-xs text-[#B3B3B3]">
              ~{isStarted ? estimatedMinutes : 4} min
            </span>
          </div>

          <h2 className="mt-4 font-serif text-2xl font-semibold tracking-tight text-[#FFFFFF] sm:text-[26px]">
            {formatScriptCopy(upNextUnit.title, scriptMode)}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#B3B3B3]">
            {formatScriptCopy(upNextUnit.subtitle, scriptMode)}
          </p>

          {/* Step progress bar */}
          <div className="mt-5 space-y-2">
            <div className="flex items-center justify-between text-xs text-[#B3B3B3]">
              <span>
                Step {currentStepDisplay} of {upNextTotal}
              </span>
              <span className="font-mono text-[#FFFFFF]">{upNextPercent}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#161616] ring-1 ring-[#262626]">
              <div
                className="h-full rounded-full bg-[#F59E0B] transition-all duration-500 ease-out"
                style={{ width: `${Math.max(upNextPercent, isStarted ? 4 : 0)}%` }}
              />
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() =>
                onSelectUnit(upNextUnit.unit_id, resumeIndex, Boolean(isStarted))
              }
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#F59E0B] px-6 text-sm font-bold text-[#000000] transition-all active:scale-[0.985] hover:bg-[#FBBF24] sm:w-auto"
            >
              <span>{primaryCtaLabel}</span>
            </button>

            <button
              type="button"
              onClick={onOpenRoadmap}
              className="inline-flex min-h-[52px] w-full items-center justify-center rounded-xl border border-[#262626] bg-[#161616] px-5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:border-[#404040] hover:bg-[#1F1F1F] sm:w-auto"
            >
              View Full A0–C1 Roadmap
            </button>
          </div>
        </section>
      )}

      {/* Learned Letters & Words Quick-Access Card */}
      <section aria-label="Learned Letters and Words">
        <button
          type="button"
          onClick={onOpenLearned}
          className="group flex min-h-[76px] w-full items-center justify-between gap-4 rounded-2xl border border-[#262626] bg-[#0D0D0D] p-4 text-left transition-all active:scale-[0.995] hover:border-[#F59E0B]/70 hover:bg-[#161616] sm:px-5"
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]">
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
              </svg>
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-base font-semibold text-[#FFFFFF]">
                  Learned Letters &amp; Words
                </h2>
                <span className="rounded-md bg-[#161616] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#F59E0B]">
                  {learnedCount} {learnedCount === 1 ? 'item' : 'items'}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#B3B3B3]">
                Review everything you&apos;ve learned in Cyrillic, Latin &amp; English with native Serbian audio
              </p>
            </div>
          </div>

          <span className="shrink-0 text-xs font-semibold text-[#FFFFFF] group-hover:text-[#F59E0B]">
            <span className="hidden sm:inline">Open </span>→
          </span>
        </button>
      </section>

      {/* Linear Current-Level Path (A0 Foundations) */}
      <section aria-label="A0 Foundations Path" className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <h2 className="font-serif text-lg font-semibold tracking-tight text-[#FFFFFF]">
              A0 Foundations
            </h2>
            <p className="text-xs text-[#B3B3B3]">
              5 guided units — complete in order at your own pace
            </p>
          </div>
          <span className="font-mono text-xs text-[#B3B3B3]">
            {completedA0Count}/{a0Units.length} done
          </span>
        </div>

        <ol className="space-y-2.5">
          {a0Units.map((unit, idx) => {
            const completion = progress.completedUnits[unit.unit_id];
            const isCurrent = upNextUnit?.unit_id === unit.unit_id;
            const itemLabel =
              unit.unit_id === 'A0-U01'
                ? `${unit.item_count ?? 30} letters`
                : `${unit.item_count ?? 18} words`;

            return (
              <li key={unit.unit_id}>
                <button
                  type="button"
                  onClick={() =>
                    onSelectUnit(
                      unit.unit_id,
                      unit.unit_id === progress.lastUnitId
                        ? progress.lastItemIndex
                        : 0,
                      false
                    )
                  }
                  className={`group flex min-h-[72px] w-full items-center gap-4 rounded-2xl border p-4 text-left transition-all active:scale-[0.995] ${
                    completion
                      ? 'border-[#10B981]/45 bg-[#0D0D0D] hover:border-[#10B981]'
                      : isCurrent
                        ? 'border-[#F59E0B]/60 bg-[#0D0D0D] hover:border-[#F59E0B] hover:bg-[#161616]'
                        : 'border-[#262626] bg-[#0D0D0D] hover:border-[#404040] hover:bg-[#161616]'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border font-mono text-xs font-bold ${
                      completion
                        ? 'border-[#10B981]/50 bg-[#10B981]/15 text-[#34D399]'
                        : isCurrent
                          ? 'border-[#F59E0B] bg-[#F59E0B] text-[#000000]'
                          : 'border-[#262626] bg-[#161616] text-[#B3B3B3]'
                    }`}
                  >
                    {completion ? '✓' : idx + 1}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-medium text-[#B3B3B3]">
                        {unit.unit_id}
                      </span>
                      {isCurrent && !completion && (
                        <span className="rounded bg-[#F59E0B]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#F59E0B]">
                          Current
                        </span>
                      )}
                    </div>
                    <h3 className="mt-0.5 font-serif text-base font-semibold text-[#FFFFFF]">
                      {formatScriptCopy(unit.title, scriptMode)}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#B3B3B3]">
                      {formatScriptCopy(unit.subtitle, scriptMode)}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1 text-right">
                    {completion ? (
                      <span className="text-xs font-semibold text-[#34D399]">
                        {completion.bestAccuracy}%
                      </span>
                    ) : (
                      <span className="text-xs text-[#B3B3B3]">{itemLabel}</span>
                    )}
                    <span className="text-sm font-semibold text-[#B3B3B3] transition-transform group-hover:translate-x-0.5 group-hover:text-[#F59E0B]">
                      →
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </section>
    </main>
  );
}
