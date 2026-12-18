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
      ? '#6FB587'
      : clamped > 0
        ? '#D4714A'
        : isActiveLevel
          ? '#4D453E'
          : '#26221E';

  return (
    <div className="relative flex h-14 w-14 items-center justify-center">
      <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          stroke="#26221E"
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
      <span className="absolute font-mono text-[11px] font-medium text-[#F3EFEA]">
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
    <section className="rounded-2xl border border-[#26221E] bg-[#141210] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-base font-semibold tracking-tight text-[#F3EFEA]">
            Your Progress
          </h2>
          <p className="text-xs text-[#A89F94]">
            Mastery across CEFR levels A0 through C1
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-lg border border-[#26221E] bg-[#0B0A09] px-2.5 py-1 font-mono text-[11px] text-[#F3EFEA]">
            {overallPercentage}% total
          </span>
          {isGuest ? (
            <span className="rounded-lg border border-[#D9A14A]/35 bg-[#D9A14A]/10 px-2.5 py-1 text-[11px] font-medium text-[#E8C078]">
              Guest mode (unsaved)
            </span>
          ) : (
            <span
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                syncStatus === 'error'
                  ? 'border-[#D96B6B]/40 bg-[#D96B6B]/10 text-[#E8A0A0]'
                  : 'border-[#6FB587]/35 bg-[#6FB587]/10 text-[#6FB587]'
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
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0B0A09] ring-1 ring-[#26221E]">
          <div
            className="h-full rounded-full bg-[#D4714A] transition-all duration-700 ease-out"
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
                  ? 'border-[#26221E] bg-[#0B0A09]'
                  : 'border-[#1E1A17] bg-[#0F0E0C] opacity-65'
              }`}
            >
              <span className="font-mono text-xs font-medium text-[#F3EFEA]">
                {lvl.level}
              </span>

              <div className="my-2">
                <CircularRing
                  percentage={lvl.percentage}
                  isActiveLevel={isActiveLevel}
                />
              </div>

              <span className="text-[11px] text-[#A89F94]">
                {lvl.completedUnits}/{lvl.totalUnits} units
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
