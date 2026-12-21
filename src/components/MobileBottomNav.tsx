import type { ActiveTab } from './Header';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  learnedCount: number;
  settingsOpen: boolean;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenSettings: () => void;
}

export function MobileBottomNav({
  activeTab,
  learnedCount,
  settingsOpen,
  onNavigateTab,
  onOpenSettings,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Primary mobile"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#262626] bg-[#000000]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 gap-1 px-2 py-1.5">
        <button
          type="button"
          onClick={() => onNavigateTab('today')}
          aria-current={!settingsOpen && activeTab === 'today' ? 'page' : undefined}
          className={`flex min-h-[52px] min-w-[44px] flex-col items-center justify-center gap-1 rounded-xl text-xs font-semibold transition-colors ${
            !settingsOpen && activeTab === 'today'
              ? 'text-[#F59E0B]'
              : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
          }`}
        >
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
            <path d="M3 10.5 12 3l9 7.5" />
            <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
          </svg>
          <span>Today</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('learned')}
          aria-current={!settingsOpen && activeTab === 'learned' ? 'page' : undefined}
          className={`relative flex min-h-[52px] min-w-[44px] flex-col items-center justify-center gap-1 rounded-xl text-xs font-semibold transition-colors ${
            !settingsOpen && activeTab === 'learned'
              ? 'text-[#F59E0B]'
              : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
          }`}
        >
          <span className="relative">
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
            {learnedCount > 0 && (
              <span className="absolute -right-3.5 -top-2 min-w-[18px] rounded-full bg-[#F59E0B] px-1 text-center font-mono text-xs font-bold leading-tight text-[#000000]">
                {learnedCount}
              </span>
            )}
          </span>
          <span>Learned</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('roadmap')}
          aria-current={!settingsOpen && activeTab === 'roadmap' ? 'page' : undefined}
          className={`flex min-h-[52px] min-w-[44px] flex-col items-center justify-center gap-1 rounded-xl text-xs font-semibold transition-colors ${
            !settingsOpen && activeTab === 'roadmap'
              ? 'text-[#F59E0B]'
              : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
          }`}
        >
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
            <path d="M3 6h18" />
            <path d="M3 12h18" />
            <path d="M3 18h18" />
          </svg>
          <span>Roadmap</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-expanded={settingsOpen}
          className={`flex min-h-[52px] min-w-[44px] flex-col items-center justify-center gap-1 rounded-xl text-xs font-semibold transition-colors ${
            settingsOpen
              ? 'text-[#F59E0B]'
              : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
          }`}
        >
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
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          <span>Settings</span>
        </button>
      </div>
    </nav>
  );
}
