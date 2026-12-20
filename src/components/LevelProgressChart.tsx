import type { LevelProgressSummary } from '../lib/storageService';

interface LevelProgressChartProps {
  levels: LevelProgressSummary[];
  overallPercentage: number;
  isGuest: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
}

function CircularRing({
  percentage,
  isActiveLevel,
}: {
  percentage: number;
  isActiveLevel: boolean;
}) {
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percentage));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 100
      ? '#10B981'
      : clamped > 0
        ? '#F59E0B'
        : isActiveLevel
          ? '#404040'
          : '#262626';

  return (
    <div className="relative flex h-14 w-14 items-center justify-center">
      <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          stroke="#262626"
          strokeWidth="3.5"
        />
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <span className="absolute font-mono text-[11px] font-semibold text-[#FFFFFF]">
        {clamped}%
      </span>
    </div>
  );
}

export function LevelProgressChart({
  levels,
  overallPercentage,
  isGuest,
  syncStatus,
}: LevelProgressChartProps) {
  return (
    <section
      aria-label="CEFR Progress Overview"
      className="rounded-2xl border border-[#262626] bg-[#0D0D0D] p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-lg font-semibold tracking-tight text-[#FFFFFF]">
            CEFR Mastery (A0–C1)
          </h2>
          <p className="text-xs text-[#B3B3B3]">
            Progress across all 6 Serbian proficiency levels
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-lg border border-[#262626] bg-[#161616] px-2.5 py-1 font-mono text-[11px] font-medium text-[#FFFFFF]">
            {overallPercentage}% total
          </span>
          {isGuest ? (
            <span className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2.5 py-1 text-[11px] font-medium text-[#F59E0B]">
              Guest mode (unsaved)
            </span>
          ) : (
            <span
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                syncStatus === 'error'
                  ? 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#F87171]'
                  : 'border-[#10B981]/40 bg-[#10B981]/10 text-[#34D399]'
              }`}
            >
              {syncStatus === 'syncing'
                ? 'Saving...'
                : syncStatus === 'error'
                  ? 'Sync pending'
                  : 'Saved to cloud'}
            </span>
          )}
        </div>
      </div>

      <div className="mt-4">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#161616] ring-1 ring-[#262626]">
          <div
            className="h-full rounded-full bg-[#F59E0B] transition-all duration-700 ease-out"
            style={{ width: `${overallPercentage}%` }}
          />
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
        {levels.map((lvl) => {
          const isActiveLevel = lvl.activeUnits > 0;
          return (
            <div
              key={lvl.level}
              className={`flex flex-col items-center rounded-xl border p-3 text-center transition-colors ${
                isActiveLevel
                  ? 'border-[#262626] bg-[#161616]'
                  : 'border-[#1A1A1A] bg-[#080808] opacity-70'
              }`}
            >
              <span className="font-mono text-xs font-semibold text-[#FFFFFF]">
                {lvl.level}
              </span>

              <div className="my-2">
                <CircularRing
                  percentage={lvl.percentage}
                  isActiveLevel={isActiveLevel}
                />
              </div>

              <span className="text-[11px] text-[#B3B3B3]">
                {lvl.completedUnits}/{lvl.totalUnits} units
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
