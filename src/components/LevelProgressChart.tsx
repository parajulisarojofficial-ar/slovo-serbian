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
        ? '#FFFFFF'
        : isActiveLevel
          ? '#3F3F46'
          : '#1F1F1F';

  return (
    <div className="relative flex h-14 w-14 items-center justify-center">
      <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          stroke="#1F1F1F"
          strokeWidth="4"
        />
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-500"
        />
      </svg>
      <span className="absolute font-mono text-[11px] font-semibold text-[#F5F5F5]">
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
    <section className="rounded-2xl border border-[#1F1F1F] bg-[#0D0D0D] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-[#F5F5F5]">
            Level Mastery Tracker (A0–C1)
          </h2>
          <p className="text-xs text-[#8A8A8A]">
            Live completion percentage across every CEFR level
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full border border-[#1F1F1F] bg-black px-2.5 py-1 font-mono text-[11px] font-semibold text-[#F5F5F5]">
            Overall {overallPercentage}%
          </span>
          {isGuest ? (
            <span className="rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2.5 py-1 text-[11px] font-medium text-[#FCD34D]">
              Guest • Not Saved
            </span>
          ) : (
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                syncStatus === 'error'
                  ? 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]'
                  : 'border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]'
              }`}
            >
              {syncStatus === 'syncing'
                ? 'Syncing...'
                : syncStatus === 'error'
                  ? 'Sync Retry'
                  : 'Cloud Synced'}
            </span>
          )}
        </div>
      </div>

      {/* Overall A0-C1 Progress Bar */}
      <div className="mt-4">
        <div className="h-2 w-full overflow-hidden rounded-full bg-black ring-1 ring-[#1F1F1F]">
          <div
            className="h-full rounded-full bg-white transition-all duration-500"
            style={{ width: `${overallPercentage}%` }}
          />
        </div>
      </div>

      {/* 6 CEFR Level Circular Rings + Mini Bars */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6">
        {levels.map((lvl) => {
          const isActiveLevel = lvl.activeUnits > 0;
          return (
            <div
              key={lvl.level}
              className={`flex flex-col items-center rounded-xl border p-3 text-center ${
                isActiveLevel
                  ? 'border-[#1F1F1F] bg-black'
                  : 'border-[#141414] bg-[#070707] opacity-70'
              }`}
            >
              <span className="font-mono text-xs font-bold text-[#F5F5F5]">
                {lvl.level}
              </span>

              <div className="my-2">
                <CircularRing
                  percentage={lvl.percentage}
                  isActiveLevel={isActiveLevel}
                />
              </div>

              <div className="h-1 w-full overflow-hidden rounded-full bg-[#1F1F1F]">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    lvl.percentage >= 100 ? 'bg-[#10B981]' : 'bg-white'
                  }`}
                  style={{ width: `${lvl.percentage}%` }}
                />
              </div>

              <span className="mt-2 text-[10px] text-[#8A8A8A]">
                {lvl.completedUnits}/{lvl.totalUnits} units
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
