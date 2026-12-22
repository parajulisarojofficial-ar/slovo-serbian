import type { ScriptMode } from '../types/curriculum';
import { SlovoLogo } from './SlovoLogo';

export type ActiveTab = 'today' | 'learned' | 'roadmap';

interface HeaderProps {
  activeTab: ActiveTab;
  learnedCount: number;
  onNavigateTab: (tab: ActiveTab) => void;
  scriptMode: ScriptMode;
  onChangeScriptMode: (mode: ScriptMode) => void;
  userEmail: string | null;
  isGuest: boolean;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  onOpenSettings: () => void;
}

const SCRIPT_OPTIONS: Array<{ value: ScriptMode; label: string; short: string }> = [
  { value: 'cyrillic', label: 'Ћирилица', short: 'Ћир' },
  { value: 'latin', label: 'Latinica', short: 'Lat' },
  { value: 'dual', label: 'Dual', short: 'Dual' },
];

export function Header({
  activeTab,
  learnedCount,
  onNavigateTab,
  scriptMode,
  onChangeScriptMode,
  userEmail,
  isGuest,
  onOpenAuthModal,
  onSignOut,
  onOpenSettings,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-[#262626] bg-[#000000]/95 backdrop-blur-md">
      <div className="mx-auto max-w-4xl px-4 py-3">
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          {/* Brand + Primary Navigation */}
          <div className="flex items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => onNavigateTab('today')}
              className="group flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-lg pr-1 text-left transition-transform active:scale-[0.98]"
              aria-label="Slovo — go to Today"
            >
              <SlovoLogo size={38} className="shrink-0" />
              <div className="leading-tight">
                <span className="block font-display text-base font-extrabold tracking-tight text-[#FFFFFF]">
                  Slovo
                </span>
                <span className="hidden text-xs font-medium text-[#B3B3B3] lg:block">
                  Learn Serbian With Ease
                </span>
              </div>
            </button>

            <nav
              aria-label="Primary"
              className="hidden shrink-0 items-center gap-1 rounded-xl border border-[#262626] bg-[#0D0D0D] p-1 sm:flex"
            >
              <button
                type="button"
                onClick={() => onNavigateTab('today')}
                aria-current={activeTab === 'today' ? 'page' : undefined}
                className={`min-h-[36px] whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                  activeTab === 'today'
                    ? 'bg-[#FFFFFF] text-[#000000]'
                    : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                }`}
              >
                Today
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('learned')}
                aria-current={activeTab === 'learned' ? 'page' : undefined}
                className={`inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                  activeTab === 'learned'
                    ? 'bg-[#FFFFFF] text-[#000000]'
                    : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                }`}
              >
                <span>Learned</span>
                {learnedCount > 0 && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-xs font-bold leading-none ${
                      activeTab === 'learned'
                        ? 'bg-[#000000] text-[#F59E0B]'
                        : 'bg-[#F59E0B]/20 text-[#F59E0B]'
                    }`}
                  >
                    {learnedCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('roadmap')}
                aria-current={activeTab === 'roadmap' ? 'page' : undefined}
                className={`min-h-[36px] whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                  activeTab === 'roadmap'
                    ? 'bg-[#FFFFFF] text-[#000000]'
                    : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                }`}
              >
                Roadmap
              </button>
            </nav>
          </div>

          {/* Desktop Script Switcher */}
          <div
            className="hidden shrink-0 items-center rounded-xl border border-[#262626] bg-[#0D0D0D] p-1 sm:flex"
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
                  aria-pressed={active}
                  className={`min-h-[36px] whitespace-nowrap rounded-lg px-2 text-xs font-semibold transition-colors md:px-2.5 ${
                    active
                      ? 'bg-[#F59E0B] text-[#000000]'
                      : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                  }`}
                >
                  <span className="hidden lg:inline">{opt.label}</span>
                  <span className="lg:hidden">{opt.short}</span>
                </button>
              );
            })}
          </div>

          {/* Right controls: Settings (desktop) + Account */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open settings"
              className="hidden min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#262626] bg-[#0D0D0D] px-3 text-xs font-medium text-[#FFFFFF] transition-colors hover:border-[#404040] hover:bg-[#161616] sm:inline-flex"
            >
              <svg
                className="h-4 w-4 text-[#B3B3B3]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
              <span className="hidden md:inline">Settings</span>
            </button>

            {userEmail ? (
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl border border-[#262626] bg-[#0D0D0D] px-3.5 text-xs font-medium text-[#B3B3B3] transition-colors hover:border-[#404040] hover:text-[#FFFFFF]"
                title={`Signed in as ${userEmail}`}
              >
                Log Out
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuthModal}
                aria-label={isGuest ? 'Log in to save guest progress' : 'Log in'}
                className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl bg-[#F59E0B] px-4 text-xs font-bold text-[#000000] transition-colors active:scale-[0.98] hover:bg-[#FBBF24]"
              >
                Log In
              </button>
            )}
          </div>
        </div>

        {/* Mobile Script Strip */}
        <div
          className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl border border-[#262626] bg-[#0D0D0D] p-1 sm:hidden"
          role="group"
          aria-label="Script display mode"
        >
          {SCRIPT_OPTIONS.map((opt) => {
            const active = scriptMode === opt.value;
            return (
              <button
                key={`mob-${opt.value}`}
                type="button"
                onClick={() => onChangeScriptMode(opt.value)}
                aria-pressed={active}
                className={`min-h-[44px] rounded-lg px-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#F59E0B] text-[#000000]'
                    : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
