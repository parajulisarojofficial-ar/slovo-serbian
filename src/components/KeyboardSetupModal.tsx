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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0A09]/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="keyboard-modal-title"
    >
      <div className="slovo-modal-in w-full max-w-xl rounded-2xl border border-[#26221E] bg-[#141210] p-5 text-[#F3EFEA] shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="keyboard-modal-title" className="font-serif text-lg font-semibold">
              Serbian OS Keyboard Setup
            </h2>
            <p className="mt-1 text-xs text-[#A89F94]">
              Slovo uses your native OS Serbian Cyrillic &amp; Serbian Latin keyboards for real muscle memory.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#26221E] px-2.5 py-1 text-xs text-[#A89F94] hover:border-[#3D362F] hover:text-[#F3EFEA]"
          >
            Close
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5 border-b border-[#26221E] pb-3">
          {PLATFORM_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPlatform(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                platform === tab.id
                  ? 'bg-[#F3EFEA] text-[#0B0A09]'
                  : 'border border-[#26221E] bg-[#0B0A09] text-[#A89F94] hover:text-[#F3EFEA]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <ol className="mt-4 space-y-2.5 text-sm text-[#F3EFEA]">
          {activePlatform.steps.map((step, idx) => (
            <li key={step} className="flex gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#26221E] bg-[#0B0A09] font-mono text-[11px] font-medium text-[#D4714A]">
                {idx + 1}
              </span>
              <span className="text-xs leading-relaxed text-[#E5DFD7]">{step}</span>
            </li>
          ))}
        </ol>

        <p className="mt-3.5 rounded-lg border border-[#26221E] bg-[#0B0A09] px-3 py-2 text-xs text-[#A89F94]">
          <span className="font-medium text-[#F3EFEA]">Quick switch:</span>{' '}
          {activePlatform.shortcut}
        </p>

        <div className="mt-5 border-t border-[#26221E] pt-4">
          <p className="text-xs font-semibold text-[#A89F94]">
            Live layout tester
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="cyrillic-live-test"
                className="mb-1 flex items-center justify-between text-xs"
              >
                <span className="text-[#A89F94]">1. Type Serbian Cyrillic</span>
                {cyrOk && (
                  <span className="font-medium text-[#6FB587]">Ready</span>
                )}
              </label>
              <input
                id="cyrillic-live-test"
                type="text"
                value={cyrTest}
                onChange={(e) => setCyrTest(e.target.value)}
                placeholder="e.g. здраво, љубав"
                className={`w-full rounded-xl border bg-[#0B0A09] px-3 py-2.5 text-sm text-[#F3EFEA] placeholder-[#736B62] focus:outline-none ${
                  cyrOk
                    ? 'border-[#6FB587]'
                    : 'border-[#26221E] focus:border-[#D4714A]'
                }`}
              />
            </div>

            <div>
              <label
                htmlFor="latin-live-test"
                className="mb-1 flex items-center justify-between text-xs"
              >
                <span className="text-[#A89F94]">2. Type č / ć / đ / š / ž</span>
                {latOk && (
                  <span className="font-medium text-[#6FB587]">Ready</span>
                )}
              </label>
              <input
                id="latin-live-test"
                type="text"
                value={latTest}
                onChange={(e) => setLatTest(e.target.value)}
                placeholder="e.g. čaj, ćao, đak"
                className={`w-full rounded-xl border bg-[#0B0A09] px-3 py-2.5 text-sm text-[#F3EFEA] placeholder-[#736B62] focus:outline-none ${
                  latOk
                    ? 'border-[#6FB587]'
                    : 'border-[#26221E] focus:border-[#D4714A]'
                }`}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
