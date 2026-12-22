import { useEffect, useState } from 'react';

interface KeyboardSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type PlatformKey = 'windows' | 'macos' | 'linux' | 'android' | 'ios';

const PLATFORM_TABS: Array<{
  id: PlatformKey;
  label: string;
  steps: string[];
  shortcut: string;
}> = [
  {
    id: 'windows',
    label: 'Windows 11/10',
    steps: [
      'Open Settings → Time & language → Language & region.',
      'Click "Add a language" and add both "Serbian (Cyrillic, Serbia)" and "Serbian (Latin, Serbia)".',
      'Install only the Basic typing pack (no need to change Windows display language).',
    ],
    shortcut: 'Switch anytime with Win + Space or Alt + Shift.',
  },
  {
    id: 'macos',
    label: 'macOS',
    steps: [
      'Open System Settings → Keyboard → Text Input → Input Sources → Edit.',
      'Click "+" and add "Serbian" (Cyrillic) and "Serbian (Latin)".',
      'Enable "Show Input menu in menu bar" to see the active layout.',
    ],
    shortcut: 'Switch anytime with Control + Space (or Globe / Fn key).',
  },
  {
    id: 'linux',
    label: 'Linux (GNOME / KDE / IBus)',
    steps: [
      'GNOME: Open Settings → Keyboard → Input Sources → click "+" → select Serbian (Cyrillic) and Serbian (Latin).',
      'KDE Plasma: Open System Settings → Input Devices → Keyboard → Layouts → enable "Configure layouts" and add Serbian (sr) + Serbian Latin.',
      'IBus / terminal: Run "ibus-setup" (or "setxkbmap -layout us,rs,rs -variant ,cyrillic,latin -option grp:alt_shift_toggle").',
    ],
    shortcut: 'Switch anytime with Super + Space (GNOME / IBus) or Alt + Shift (KDE / X11).',
  },
  {
    id: 'android',
    label: 'Android (Gboard)',
    steps: [
      'Open Settings → System → Languages & input → On-screen keyboard → Gboard → Languages.',
      'Tap "Add keyboard" → search "Serbian" → enable both "Serbian (Cyrillic)" and "Serbian (Latin)".',
      'Long-press letters or use the dedicated top-row keys for č, ć, đ, š, ž.',
    ],
    shortcut: 'Tap the Globe icon or swipe/hold the Spacebar to switch scripts.',
  },
  {
    id: 'ios',
    label: 'iOS',
    steps: [
      'Open Settings → General → Keyboard → Keyboards → Add New Keyboard.',
      'Select "Serbian" and check both "Cyrillic" and "Latin".',
      'Press and hold c, d, s, z in Serbian Latin to pick č, ć, đ, š, ž (or use dedicated keys).',
    ],
    shortcut: 'Tap the Globe icon at the bottom-left of the keyboard to switch.',
  },
];

const HAS_CYRILLIC_RE = /[\u0400-\u04FF]/;
const HAS_SERBIAN_DIACRITIC_RE = /[čćđšžČĆĐŠŽ]/;

export function KeyboardSetupModal({ isOpen, onClose }: KeyboardSetupModalProps) {
  const [platform, setPlatform] = useState<PlatformKey>('windows');
  const [cyrTest, setCyrTest] = useState('');
  const [latTest, setLatTest] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activePlatform =
    PLATFORM_TABS.find((p) => p.id === platform) ?? PLATFORM_TABS[0];
  const cyrOk = HAS_CYRILLIC_RE.test(cyrTest);
  const latOk = HAS_SERBIAN_DIACRITIC_RE.test(latTest);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#000000]/85 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="keyboard-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="slovo-modal-in max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-[#262626] bg-[#0D0D0D] p-5 text-[#FFFFFF] shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#F59E0B]">Optional Guide</p>
            <h2
              id="keyboard-modal-title"
              className="mt-1 font-display text-lg font-extrabold text-[#FFFFFF]"
            >
              Serbian OS Keyboard Setup
            </h2>
            <p className="mt-1 text-xs text-[#B3B3B3]">
              Lessons do not require a Serbian keyboard, but installing native layouts is great for writing messages outside Slovo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keyboard guide"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[#262626] bg-[#161616] px-3.5 text-xs font-medium text-[#B3B3B3] hover:border-[#404040] hover:text-[#FFFFFF]"
          >
            Close
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Operating system keyboard instructions"
          className="mt-4 flex flex-wrap gap-1.5 border-b border-[#262626] pb-3"
        >
          {PLATFORM_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={platform === tab.id}
              onClick={() => setPlatform(tab.id)}
              className={`min-h-[44px] min-w-[44px] rounded-xl px-3 text-xs font-semibold transition-colors ${
                platform === tab.id
                  ? 'bg-[#F59E0B] text-[#000000]'
                  : 'border border-[#262626] bg-[#161616] text-[#B3B3B3] hover:text-[#FFFFFF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <ol className="mt-4 space-y-2.5 text-sm text-[#FFFFFF]">
          {activePlatform.steps.map((step, idx) => (
            <li key={step} className="flex gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#262626] bg-[#161616] font-mono text-xs font-bold text-[#F59E0B]">
                {idx + 1}
              </span>
              <span className="text-xs leading-relaxed text-[#FFFFFF]">{step}</span>
            </li>
          ))}
        </ol>

        <p className="mt-4 rounded-xl border border-[#262626] bg-[#161616] px-3.5 py-2.5 text-xs text-[#B3B3B3]">
          <span className="font-semibold text-[#FFFFFF]">Quick switch:</span>{' '}
          {activePlatform.shortcut}
        </p>

        <div className="mt-5 border-t border-[#262626] pt-4">
          <p className="text-xs font-semibold text-[#B3B3B3]">
            Live layout tester
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cyrillic-live-test"
                className="mb-1 flex items-center justify-between text-xs"
              >
                <span className="text-[#B3B3B3]">1. Type Serbian Cyrillic</span>
                {cyrOk && (
                  <span className="font-semibold text-[#34D399]">Ready</span>
                )}
              </label>
              <input
                id="cyrillic-live-test"
                type="text"
                value={cyrTest}
                onChange={(e) => setCyrTest(e.target.value)}
                placeholder="e.g. здраво, љубав"
                className={`min-h-[44px] w-full rounded-xl border bg-[#000000] px-3 py-2 text-base text-[#FFFFFF] placeholder-[#A3A3A3] sm:text-sm ${
                  cyrOk
                    ? 'border-[#10B981]'
                    : 'border-[#262626] focus:border-[#F59E0B]'
                }`}
              />
            </div>

            <div>
              <label
                htmlFor="latin-live-test"
                className="mb-1 flex items-center justify-between text-xs"
              >
                <span className="text-[#B3B3B3]">2. Type č / ć / đ / š / ž</span>
                {latOk && (
                  <span className="font-semibold text-[#34D399]">Ready</span>
                )}
              </label>
              <input
                id="latin-live-test"
                type="text"
                value={latTest}
                onChange={(e) => setLatTest(e.target.value)}
                placeholder="e.g. čaj, ćao, đak"
                className={`min-h-[44px] w-full rounded-xl border bg-[#000000] px-3 py-2 text-base text-[#FFFFFF] placeholder-[#A3A3A3] sm:text-sm ${
                  latOk
                    ? 'border-[#10B981]'
                    : 'border-[#262626] focus:border-[#F59E0B]'
                }`}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
