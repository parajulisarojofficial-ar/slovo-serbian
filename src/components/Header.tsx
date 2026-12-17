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
    <header className="sticky top-0 z-40 border-b border-[#1F1F1F] bg-black/95 backdrop-blur">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-3">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2 text-left focus:outline-none"
          aria-label="Go to Slovo home"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#1F1F1F] bg-[#0D0D0D] text-sm font-bold text-white">
            С
          </span>
          <div className="leading-tight">
            <span className="block text-sm font-semibold tracking-tight text-[#F5F5F5]">
              Slovo
            </span>
            <span className="hidden text-[11px] text-[#8A8A8A] sm:block">
              {inLesson ? 'Back to Units' : 'Serbian A0–C1'}
            </span>
          </div>
        </button>

        <div
          className="flex items-center rounded-lg border border-[#1F1F1F] bg-[#0D0D0D] p-0.5"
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
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-white text-black'
                    : 'text-[#8A8A8A] hover:text-[#F5F5F5]'
                }`}
              >
                <span className="hidden sm:inline">{opt.label}</span>
                <span className="sm:hidden">{opt.short}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="hidden items-center gap-2 rounded-lg border border-[#1F1F1F] bg-[#0D0D0D] px-2.5 py-1.5 text-xs md:flex">
            <span className="text-[#8A8A8A]" title="Daily streak">
              {streakDays}d
            </span>
            <span className="text-[#1F1F1F]">|</span>
            <span className="font-semibold text-[#F5F5F5]" title="Total XP">
              {xp} XP
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenKeyboardModal}
            className="rounded-lg border border-[#1F1F1F] bg-[#0D0D0D] px-2.5 py-1.5 text-xs font-medium text-[#F5F5F5] transition-colors hover:border-[#3A3A3A] hover:bg-[#161616]"
            title="Serbian OS keyboard setup guide"
          >
            <span className="hidden sm:inline">Keys</span>
            <span className="sm:hidden">KB</span>
          </button>

          {userEmail ? (
            <button
              type="button"
              onClick={onSignOut}
              className="rounded-lg border border-[#1F1F1F] bg-[#0D0D0D] px-2.5 py-1.5 text-xs font-medium text-[#8A8A8A] transition-colors hover:border-[#3A3A3A] hover:text-white"
              title={`Signed in as ${userEmail} — click to log out`}
            >
              Log Out
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-black transition-opacity hover:opacity-90"
            >
              {isGuest ? 'Log In' : 'Sign In'}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
