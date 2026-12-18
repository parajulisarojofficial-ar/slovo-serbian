import type { ScriptMode } from '../types/curriculum';

interface HeaderProps {
  scriptMode: ScriptMode;
  onChangeScriptMode: (mode: ScriptMode) => void;
  xp: number;
  streakDays: number;
  userEmail: string | null;
  isGuest: boolean;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  onOpenKeyboardModal: () => void;
  onGoHome: () => void;
  inLesson?: boolean;
}

const SCRIPT_OPTIONS: Array<{ value: ScriptMode; label: string; short: string }> = [
  { value: 'cyrillic', label: 'Ћирилица', short: 'Ћир' },
  { value: 'latin', label: 'Latinica', short: 'Lat' },
  { value: 'dual', label: 'Dual', short: 'Dual' },
];

export function Header({
  scriptMode,
  onChangeScriptMode,
  xp,
  streakDays,
  userEmail,
  isGuest,
  onOpenAuthModal,
  onSignOut,
  onOpenKeyboardModal,
  onGoHome,
  inLesson = false,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#26221E] bg-[#0B0A09]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-3">
        <button
          type="button"
          onClick={onGoHome}
          className="group flex items-center gap-2.5 text-left transition-transform active:scale-[0.985] focus:outline-none"
          aria-label="Go to Slovo home"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4714A]/40 bg-[#141210] font-serif text-base font-semibold text-[#D4714A] transition-colors group-hover:border-[#D4714A]">
            С
          </span>
          <div className="leading-tight">
            <span className="block font-serif text-[15px] font-semibold tracking-tight text-[#F3EFEA]">
              Slovo
            </span>
            <span className="hidden text-[11px] text-[#A89F94] sm:block">
              {inLesson ? 'Back to units' : 'Serbian A0 to C1'}
            </span>
          </div>
        </button>

        <div
          className="flex items-center rounded-lg border border-[#26221E] bg-[#141210] p-0.5"
          role="group"
          aria-label="Script display mode"
        >
          {SCRIPT_OPTIONS.map((opt) => {
            const active = scriptMode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeScriptMode(opt.value)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-all active:scale-[0.98] ${
                  active
                    ? 'bg-[#F3EFEA] text-[#0B0A09] shadow-sm'
                    : 'text-[#A89F94] hover:text-[#F3EFEA]'
                }`}
              >
                <span className="hidden sm:inline">{opt.label}</span>
                <span className="sm:hidden">{opt.short}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="hidden items-center gap-2.5 rounded-lg border border-[#26221E] bg-[#141210] px-3 py-1.5 text-xs md:flex">
            <span className="text-[#A89F94]" title="Daily streak">
              {streakDays}d streak
            </span>
            <span className="h-3 w-px bg-[#26221E]" aria-hidden="true" />
            <span className="font-medium text-[#F3EFEA]" title="Total XP">
              {xp} XP
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenKeyboardModal}
            className="rounded-lg border border-[#26221E] bg-[#141210] px-2.5 py-1.5 text-xs font-medium text-[#F3EFEA] transition-colors active:scale-[0.985] hover:border-[#3D362F] hover:bg-[#1B1815]"
            title="Serbian OS keyboard setup guide"
          >
            <span className="hidden sm:inline">Keyboards</span>
            <span className="sm:hidden">Keys</span>
          </button>

          {userEmail ? (
            <button
              type="button"
              onClick={onSignOut}
              className="rounded-lg border border-[#26221E] bg-[#141210] px-2.5 py-1.5 text-xs font-medium text-[#A89F94] transition-colors active:scale-[0.985] hover:border-[#3D362F] hover:text-[#F3EFEA]"
              title={`Signed in as ${userEmail} — click to log out`}
            >
              Log Out
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="rounded-lg bg-[#D4714A] px-3 py-1.5 text-xs font-semibold text-[#0B0A09] transition-colors active:scale-[0.985] hover:bg-[#E0835D]"
            >
              {isGuest ? 'Log In' : 'Sign In'}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
