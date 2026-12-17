import { useState } from 'react';

interface KeyboardSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type PlatformKey = 'windows' | 'macos' | 'android' | 'ios';

const PLATFORM_TABS: Array<{ id: PlatformKey; label: string; steps: string[]; shortcut: string }> = [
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

  if (!isOpen) return null;

  const activePlatform =
    PLATFORM_TABS.find((p) => p.id === platform) ?? PLATFORM_TABS[0];
  const cyrOk = HAS_CYRILLIC_RE.test(cyrTest);
  const latOk = HAS_SERBIAN_DIACRITIC_RE.test(latTest);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="keyboard-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-[#1F1F1F] bg-[#0D0D0D] p-5 text-[#F5F5F5] shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="keyboard-modal-title" className="text-lg font-semibold">
              Serbian OS Keyboard Setup
            </h2>
            <p className="mt-1 text-xs text-[#8A8A8A]">
              Slovo uses your native OS Serbian Cyrillic &amp; Serbian Latin keyboards for real muscle memory.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#1F1F1F] px-2.5 py-1 text-xs text-[#8A8A8A] hover:border-[#3A3A3A] hover:text-white"
          >
            Close
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5 border-b border-[#1F1F1F] pb-3">
          {PLATFORM_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPlatform(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                platform === tab.id
                  ? 'bg-white text-black'
                  : 'border border-[#1F1F1F] bg-black text-[#8A8A8A] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <ol className="mt-4 space-y-2 text-sm text-[#F5F5F5]">
          {activePlatform.steps.map((step, idx) => (
            <li key={step} className="flex gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#1F1F1F] bg-black text-[11px] font-semibold text-[#8A8A8A]">
                {idx + 1}
              </span>
              <span className="text-xs leading-relaxed text-[#E5E5E5]">{step}</span>
            </li>
          ))}
        </ol>

        <p className="mt-3 rounded-lg border border-[#1F1F1F] bg-black px-3 py-2 text-xs text-[#8A8A8A]">
          <span className="font-medium text-[#F5F5F5]">Quick switch:</span>{' '}
          {activePlatform.shortcut}
        </p>

        <div className="mt-5 border-t border-[#1F1F1F] pt-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#8A8A8A]">
            Live Layout Tester
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cyrillic-live-test"
                className="mb-1 flex items-center justify-between text-xs"
              >
                <span className="text-[#8A8A8A]">1. Type Serbian Cyrillic</span>
                {cyrOk && (
                  <span className="font-medium text-[#10B981]">Ready ✓</span>
                )}
              </label>
              <input
                id="cyrillic-live-test"
                type="text"
                value={cyrTest}
                onChange={(e) => setCyrTest(e.target.value)}
                placeholder="e.g. здраво, љубав"
                className={`w-full rounded-xl border bg-black px-3 py-2.5 text-sm text-[#F5F5F5] placeholder-[#525252] focus:outline-none ${
                  cyrOk
                    ? 'border-[#10B981]'
                    : 'border-[#1F1F1F] focus:border-white'
                }`}
              />
            </div>

            <div>
              <label
                htmlFor="latin-live-test"
                className="mb-1 flex items-center justify-between text-xs"
              >
                <span className="text-[#8A8A8A]">2. Type č / ć / đ / š / ž</span>
                {latOk && (
                  <span className="font-medium text-[#10B981]">Ready ✓</span>
                )}
              </label>
              <input
                id="latin-live-test"
                type="text"
                value={latTest}
                onChange={(e) => setLatTest(e.target.value)}
                placeholder="e.g. čaj, ćaо, đak"
                className={`w-full rounded-xl border bg-black px-3 py-2.5 text-sm text-[#F5F5F5] placeholder-[#525252] focus:outline-none ${
                  latOk
                    ? 'border-[#10B981]'
                    : 'border-[#1F1F1F] focus:border-white'
                }`}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
