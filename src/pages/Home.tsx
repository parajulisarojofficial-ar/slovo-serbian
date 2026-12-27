import { useEffect, useMemo, useState } from 'react';
import type { CEFRLevel, ScriptMode, SyllabusIndex } from '../types/curriculum';
import {
  computeLevelPercentages,
  getTodayXp,
  type UserProgressState,
} from '../lib/storageService';
import {
  formatBilingual,
  formatScriptCopy,
  getTimeGreeting,
} from '../lib/serbian/scriptFormat';
import { getUnitVisual } from '../lib/serbian/wordVisuals';
import { WordImage } from '../components/WordImage';
import { SERBIAN_SEO_FAQ } from '../data/seoFaq';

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

function HeroProgressRing({
  percentage,
  icon,
  imageKey,
  alt,
}: {
  percentage: number;
  icon: string;
  imageKey?: string;
  alt: string;
}) {
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percentage));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex h-[76px] w-[76px] shrink-0 items-center justify-center">
      <svg
        className="h-[76px] w-[76px] -rotate-90"
        viewBox="0 0 72 72"
        aria-hidden="true"
      >
        <circle
          cx="36"
          cy="36"
          r={radius}
          fill="#161616"
          stroke="#262626"
          strokeWidth="4.5"
        />
        <circle
          cx="36"
          cy="36"
          r={radius}
          fill="none"
          stroke={clamped >= 100 ? '#10B981' : '#F59E0B'}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      {imageKey ? (
        <WordImage
          audioKey={imageKey}
          alt={alt}
          size="sm"
          className="absolute !h-11 !w-11 !rounded-full !border-0 !bg-transparent"
          fallback={
            <span className="absolute text-2xl" aria-hidden="true">
              {icon}
            </span>
          }
        />
      ) : (
        <span className="absolute text-2xl" aria-hidden="true">
          {icon}
        </span>
      )}
    </div>
  );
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
  const [guestBannerDismissed, setGuestBannerDismissed] = useState(false);
  const [faqOpen, setFaqOpen] = useState(false);

  const allActiveUnits = useMemo(
    () =>
      syllabus.units
        .filter((u) => u.status === 'active')
        .sort((a, b) => a.order - b.order),
    [syllabus.units]
  );

  const activeLevels = useMemo(() => {
    const seen = new Set<CEFRLevel>();
    const list: CEFRLevel[] = [];
    for (const u of allActiveUnits) {
      if (!seen.has(u.level)) {
        seen.add(u.level);
        list.push(u.level);
      }
    }
    return list;
  }, [allActiveUnits]);

  const upNextUnit = useMemo(() => {
    if (progress.lastUnitId) {
      const last = allActiveUnits.find((u) => u.unit_id === progress.lastUnitId);
      if (
        last &&
        (!progress.completedUnits[last.unit_id] || progress.lastItemIndex > 0)
      ) {
        return last;
      }
    }
    const firstIncomplete = allActiveUnits.find(
      (u) => !progress.completedUnits[u.unit_id]
    );
    return firstIncomplete ?? allActiveUnits[0];
  }, [
    allActiveUnits,
    progress.completedUnits,
    progress.lastItemIndex,
    progress.lastUnitId,
  ]);

  const [selectedPathLevel, setSelectedPathLevel] = useState<CEFRLevel>(
    () => upNextUnit?.level ?? 'A0'
  );

  useEffect(() => {
    if (upNextUnit && activeLevels.includes(upNextUnit.level)) {
      setSelectedPathLevel(upNextUnit.level);
    }
  }, [activeLevels, upNextUnit]);

  const pathUnits = useMemo(
    () => allActiveUnits.filter((u) => u.level === selectedPathLevel),
    [allActiveUnits, selectedPathLevel]
  );

  const completedPathCount = useMemo(
    () =>
      pathUnits.filter((u) => Boolean(progress.completedUnits[u.unit_id])).length,
    [pathUnits, progress.completedUnits]
  );

  const { levels } = useMemo(
    () => computeLevelPercentages(syllabus, progress),
    [syllabus, progress]
  );

  const selectedLevelSummary = levels.find((l) => l.level === selectedPathLevel);
  const selectedLevelPercentage = selectedLevelSummary?.percentage ?? 0;
  const todayXp = getTodayXp(progress);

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

  const greeting = getTimeGreeting();
  const serbianGreeting = formatBilingual(
    greeting.cyrillic,
    greeting.latin,
    scriptMode
  );
  const firstName = userDisplayName?.trim().split(/\s+/)[0] ?? null;

  const primaryCtaLabel = userEmail
    ? isStarted
      ? 'Continue Lesson →'
      : 'Continue Learning →'
    : isStarted
      ? 'Resume Lesson →'
      : 'Start Lesson →';

  const upNextVisual = upNextUnit ? getUnitVisual(upNextUnit.unit_id) : null;

  return (
    <main className="slovo-fade-up mx-auto max-w-4xl space-y-5 px-4 py-6 pb-24 sm:py-8 sm:pb-12">
      {isGuest && !userEmail && !guestBannerDismissed && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#F59E0B]/40 bg-[#0D0D0D] px-4 py-2">
          <p className="text-xs text-[#B3B3B3]">
            <span className="font-bold text-[#F59E0B]">Guest mode</span> — progress is not saved.{' '}
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="inline-flex min-h-[44px] items-center font-semibold text-[#F59E0B] underline underline-offset-4 transition-colors hover:text-[#FBBF24]"
            >
              Log in to save
            </button>
          </p>
          <button
            type="button"
            onClick={() => setGuestBannerDismissed(true)}
            aria-label="Dismiss guest notice"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-base font-semibold text-[#B3B3B3] transition-colors hover:bg-[#161616] hover:text-[#FFFFFF]"
          >
            ×
          </button>
        </div>
      )}

      {/* Friendly Greeting + Graphical Stat Pills */}
      <section className="flex flex-col justify-between gap-3.5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold text-[#F59E0B]">
            {greeting.english}
            {firstName ? `, ${firstName}` : ''}
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-extrabold tracking-tight text-[#FFFFFF] sm:text-3xl">
            {serbianGreeting}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span
            className="inline-flex items-center gap-1.5 rounded-2xl border border-[#262626] bg-[#0D0D0D] px-3.5 py-2 text-[#FFFFFF] tabular-nums"
            title="Daily streak"
          >
            <span aria-hidden="true">🔥</span>
            <span>{progress.streakDays}</span>
          </span>

          <span
            className="inline-flex items-center gap-1.5 rounded-2xl border border-[#262626] bg-[#0D0D0D] px-3.5 py-2 text-[#FFFFFF] tabular-nums"
            title={`Total XP: ${progress.xp}`}
          >
            <span aria-hidden="true">⚡</span>
            <span>{todayXp > 0 ? `${todayXp} XP` : `${progress.xp} XP`}</span>
          </span>

          <span
            className="inline-flex items-center gap-1.5 rounded-2xl border border-[#F59E0B]/40 bg-[#0D0D0D] px-3.5 py-2 text-[#F59E0B] tabular-nums"
            title={`${selectedPathLevel} progress`}
          >
            <span>{selectedPathLevel}</span>
            <span>{selectedLevelPercentage}%</span>
          </span>
        </div>
      </section>

      {/* Single-Focus Graphical Hero Card */}
      {upNextUnit && upNextVisual && (
        <section
          aria-label="Up Next Lesson"
          className={`rounded-3xl border bg-[#0D0D0D] p-5 sm:p-7 ${
            userEmail ? 'border-[#10B981]/50' : 'border-[#262626]'
          }`}
        >
          <div className="flex items-start gap-4">
            <HeroProgressRing
              percentage={upNextPercent}
              icon={upNextVisual.icon}
              imageKey={upNextVisual.imageKey}
              alt={upNextUnit.title}
            />

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-[#F59E0B] px-2 py-0.5 text-xs font-extrabold uppercase tracking-wide text-[#000000]">
                  {userEmail ? 'Continue' : 'Up Next'}
                </span>
                <span className="rounded-lg border border-[#262626] bg-[#161616] px-2 py-0.5 font-mono text-xs font-bold text-[#B3B3B3]">
                  {upNextUnit.unit_id}
                </span>
                {userEmail && (
                  <span className="rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-0.5 text-xs font-semibold text-[#34D399]">
                    {syncStatus === 'syncing' ? 'Saving...' : 'Saved ✓'}
                  </span>
                )}
              </div>

              <h2 className="mt-2 font-display text-2xl font-extrabold leading-tight tracking-tight text-[#FFFFFF]">
                {formatScriptCopy(upNextUnit.title, scriptMode)}
              </h2>

              <div className="mt-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-[#B3B3B3] tabular-nums">
                  <span>
                    {currentStepDisplay} / {upNextTotal}
                  </span>
                  <span className="text-[#FFFFFF]">{upNextPercent}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#161616]">
                  <div
                    className="h-full rounded-full bg-[#F59E0B] transition-all duration-500 ease-out"
                    style={{
                      width: `${Math.max(upNextPercent, isStarted ? 5 : 0)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() =>
                onSelectUnit(upNextUnit.unit_id, resumeIndex, Boolean(isStarted))
              }
              className="slovo-tactile inline-flex min-h-[54px] flex-1 items-center justify-center rounded-2xl border-b-[#B45309] bg-[#F59E0B] px-6 font-display text-base font-extrabold text-[#000000] hover:bg-[#FBBF24]"
            >
              {primaryCtaLabel}
            </button>

            <button
              type="button"
              onClick={onOpenRoadmap}
              className="slovo-tactile inline-flex min-h-[54px] items-center justify-center rounded-2xl border border-[#262626] border-b-[#1A1A1A] bg-[#161616] px-5 text-sm font-bold text-[#FFFFFF] hover:border-[#404040]"
            >
              Roadmap
            </button>
          </div>
        </section>
      )}

      {/* Learned Words Quick Card */}
      <section aria-label="My Learned Words">
        <button
          type="button"
          onClick={onOpenLearned}
          className="group flex min-h-[72px] w-full items-center justify-between gap-4 rounded-3xl border border-[#262626] bg-[#0D0D0D] px-5 py-4 text-left transition-all active:scale-[0.99] hover:border-[#F59E0B]/70 hover:bg-[#141414]"
        >
          <div className="flex items-center gap-3.5">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 text-2xl"
              aria-hidden="true"
            >
              📚
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-extrabold text-[#FFFFFF]">
                  My Words
                </h2>
                <span className="rounded-lg bg-[#F59E0B]/15 px-2 py-0.5 text-xs font-extrabold text-[#F59E0B] tabular-nums">
                  {learnedCount}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#B3B3B3]">
                Cyrillic · Latin · English ·{' '}
                <span className="whitespace-nowrap">🔊 Audio</span>
              </p>
            </div>
          </div>

          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#161616] text-sm font-bold text-[#FFFFFF] transition-colors group-hover:bg-[#F59E0B] group-hover:text-[#000000]">
            →
          </span>
        </button>
      </section>

      {/* Graphical Vertical Stepping Path (Consistent across A0, A1 & A2) */}
      <section aria-label={`${selectedPathLevel} Learning Path`} className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-1">
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-lg font-extrabold text-[#FFFFFF]">
              Your Path
            </h2>
            <span className="text-xs font-bold text-[#B3B3B3] tabular-nums">
              {completedPathCount} / {pathUnits.length}
            </span>
          </div>

          {activeLevels.length > 1 && (
            <div
              role="tablist"
              aria-label="Choose CEFR level path"
              className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-2xl border border-[#262626] bg-[#0D0D0D] p-1"
            >
              {activeLevels.map((lvl) => {
                const isSelected = selectedPathLevel === lvl;
                const lvlSummary = levels.find((l) => l.level === lvl);
                const count = allActiveUnits.filter((u) => u.level === lvl).length;
                return (
                  <button
                    key={lvl}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedPathLevel(lvl)}
                    className={`min-h-[44px] rounded-xl px-3 text-xs font-extrabold transition-colors sm:px-3.5 ${
                      isSelected
                        ? 'bg-[#F59E0B] text-[#000000]'
                        : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {lvl}{' '}
                    <span
                      className={`font-semibold tabular-nums ${
                        isSelected ? 'text-[#000000]/75' : 'text-[#A3A3A3]'
                      }`}
                    >
                      {lvlSummary && lvlSummary.percentage > 0
                        ? `${lvlSummary.percentage}%`
                        : `(${count})`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <ol className="relative space-y-3">
          {pathUnits.map((unit, idx) => {
            const completion = progress.completedUnits[unit.unit_id];
            const isCurrent = upNextUnit?.unit_id === unit.unit_id;
            const visual = getUnitVisual(unit.unit_id);
            const countText =
              unit.unit_id === 'A0-U01'
                ? `${unit.item_count ?? 30} letters`
                : unit.level === 'A0'
                  ? `${unit.item_count ?? 18} words`
                  : `${unit.item_count ?? 18} phrases`;

            return (
              <li key={unit.unit_id} className="relative">
                {idx < pathUnits.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute left-[34px] top-[64px] z-0 h-6 w-0.5 ${
                      completion ? 'bg-[#10B981]/60' : 'bg-[#262626]'
                    }`}
                  />
                )}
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
                  className={`group relative z-10 flex min-h-[76px] w-full items-center gap-4 rounded-3xl border px-4 py-3.5 text-left transition-all active:scale-[0.99] ${
                    completion
                      ? 'border-[#10B981]/50 bg-[#0D0D0D] hover:border-[#10B981]'
                      : isCurrent
                        ? 'border-[#F59E0B] bg-[#0D0D0D] hover:bg-[#141414]'
                        : 'border-[#262626] bg-[#0D0D0D] hover:border-[#404040] hover:bg-[#141414]'
                  }`}
                >
                  {/* Visual Node Circle */}
                  <span
                    className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border text-xl ${
                      completion
                        ? 'border-[#10B981] bg-[#10B981]/15'
                        : isCurrent
                          ? 'border-[#F59E0B] bg-[#F59E0B]/15'
                          : 'border-[#262626] bg-[#161616]'
                    }`}
                    aria-hidden="true"
                  >
                    {visual.imageKey ? (
                      <WordImage
                        audioKey={visual.imageKey}
                        alt=""
                        size="sm"
                        className="!h-10 !w-10 !rounded-xl !border-0 !bg-transparent"
                        fallback={<span>{visual.icon}</span>}
                      />
                    ) : (
                      visual.icon
                    )}
                    <span
                      className={`absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold ${
                        completion
                          ? 'bg-[#10B981] text-[#000000]'
                          : isCurrent
                            ? 'bg-[#F59E0B] text-[#000000]'
                            : 'bg-[#262626] text-[#B3B3B3]'
                      }`}
                    >
                      {completion ? '✓' : idx + 1}
                    </span>
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-semibold text-[#A3A3A3]">
                        {unit.unit_id}
                      </span>
                    </div>
                    <h3 className="mt-0.5 font-display text-base font-extrabold text-[#FFFFFF]">
                      {formatScriptCopy(unit.title, scriptMode)}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#B3B3B3]">
                      {completion ? `Completed · ${completion.bestAccuracy}%` : countText}
                    </p>
                  </div>

                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold transition-colors ${
                      isCurrent
                        ? 'bg-[#F59E0B] text-[#000000]'
                        : 'bg-[#161616] text-[#B3B3B3] group-hover:text-[#FFFFFF]'
                    }`}
                  >
                    →
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Collapsible Serbian Learning Guide & FAQ (matches FAQPage schema, zero clutter) */}
      <section
        aria-label="About Learn Serbian With Ease and FAQ"
        className="overflow-hidden rounded-3xl border border-[#262626] bg-[#0D0D0D]"
      >
        <button
          type="button"
          onClick={() => setFaqOpen((prev) => !prev)}
          aria-expanded={faqOpen}
          aria-controls="slovo-faq-panel"
          className="flex min-h-[60px] w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-[#141414]"
        >
          <div>
            <h2 className="font-display text-base font-extrabold text-[#FFFFFF]">
              About Slovo &amp; Serbian FAQ
            </h2>
            <p className="mt-0.5 text-xs text-[#B3B3B3]">
              A0–A2 Serbian · Cyrillic &amp; Latin · Free native audio · Offline PWA
            </p>
          </div>
          <svg
            className={`h-4 w-4 shrink-0 text-[#B3B3B3] transition-transform duration-200 ${
              faqOpen ? 'rotate-180' : 'rotate-0'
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
        </button>

        {faqOpen && (
          <div
            id="slovo-faq-panel"
            className="space-y-3 border-t border-[#262626] bg-[#000000]/40 p-4 sm:p-5"
          >
            {SERBIAN_SEO_FAQ.map((entry) => (
              <details
                key={entry.question}
                className="group rounded-2xl border border-[#262626] bg-[#0D0D0D] px-4 py-3"
              >
                <summary className="flex min-h-[36px] cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-[#FFFFFF]">
                  <span>{entry.question}</span>
                  <span
                    className="shrink-0 text-xs font-bold text-[#F59E0B] transition-transform group-open:rotate-45"
                    aria-hidden="true"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-2 border-t border-[#262626] pt-2.5 text-xs leading-relaxed text-[#B3B3B3]">
                  {entry.answer}
                </p>
              </details>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
