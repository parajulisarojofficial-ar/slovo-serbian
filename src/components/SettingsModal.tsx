import { useEffect, useState } from 'react';

interface SettingsModalProps {
  isOpen: boolean;
  quietMode: boolean;
  defaultSlowAudio: boolean;
  userEmail: string | null;
  userDisplayName?: string | null;
  isGuest: boolean;
  hasGuestProgress?: boolean;
  onClose: () => void;
  onToggleQuietMode: (next: boolean) => void;
  onToggleDefaultSlowAudio: (next: boolean) => void;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  onResetGuestProgress?: () => void;
  onOpenKeyboardGuide: () => void;
}

export function SettingsModal({
  isOpen,
  quietMode,
  defaultSlowAudio,
  userEmail,
  userDisplayName,
  isGuest,
  hasGuestProgress = false,
  onClose,
  onToggleQuietMode,
  onToggleDefaultSlowAudio,
  onOpenAuthModal,
  onSignOut,
  onResetGuestProgress,
  onOpenKeyboardGuide,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setConfirmReset(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#000000]/85 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="slovo-modal-in max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-[#262626] bg-[#0D0D0D] p-6 text-[#FFFFFF] shadow-2xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#F59E0B]">Preferences</p>
            <h2
              id="settings-modal-title"
              className="mt-1 font-display text-xl font-extrabold text-[#FFFFFF]"
            >
              Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-[44px] rounded-xl border border-[#262626] bg-[#161616] px-3.5 text-xs font-medium text-[#B3B3B3] hover:border-[#404040] hover:text-[#FFFFFF]"
          >
            Close
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {/* Quiet Mode */}
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#262626] bg-[#161616] p-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#FFFFFF]">Quiet Mode</p>
              <p className="text-xs leading-relaxed text-[#B3B3B3]">
                Automatically skip speaking checks when you cannot speak aloud.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={quietMode}
              aria-label="Toggle Quiet Mode"
              onClick={() => onToggleQuietMode(!quietMode)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
                quietMode
                  ? 'border-[#F59E0B] bg-[#F59E0B]'
                  : 'border-[#333333] bg-[#000000]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full transition-transform ${
                  quietMode
                    ? 'translate-x-6 bg-[#000000]'
                    : 'translate-x-1 bg-[#B3B3B3]'
                }`}
              />
            </button>
          </div>

          {/* Default Audio Speed */}
          <div className="rounded-2xl border border-[#262626] bg-[#161616] p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[#FFFFFF]">
                Default playback speed
              </p>
              <span className="font-mono text-xs text-[#F59E0B]">
                {defaultSlowAudio ? 'Slow 0.7x' : 'Normal 1.0x'}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#B3B3B3]">
              Choose whether lessons auto-play at full speed or slow 0.7x clarity.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl border border-[#262626] bg-[#000000] p-1">
              <button
                type="button"
                onClick={() => onToggleDefaultSlowAudio(false)}
                aria-pressed={!defaultSlowAudio}
                className={`min-h-[44px] rounded-lg text-xs font-semibold transition-colors ${
                  !defaultSlowAudio
                    ? 'bg-[#F59E0B] text-[#000000]'
                    : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                }`}
              >
                Play 1.0x
              </button>
              <button
                type="button"
                onClick={() => onToggleDefaultSlowAudio(true)}
                aria-pressed={defaultSlowAudio}
                className={`min-h-[44px] rounded-lg text-xs font-semibold transition-colors ${
                  defaultSlowAudio
                    ? 'bg-[#F59E0B] text-[#000000]'
                    : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                }`}
              >
                Slow 0.7x
              </button>
            </div>
          </div>

          {/* Account / Guest Status */}
          <div className="rounded-2xl border border-[#262626] bg-[#161616] p-4">
            <p className="text-sm font-semibold text-[#FFFFFF]">Account &amp; Sync</p>
            {userEmail ? (
              <div className="mt-2 space-y-3">
                <p className="text-xs text-[#B3B3B3]">
                  Signed in as{' '}
                  <strong className="text-[#FFFFFF]">
                    {userDisplayName ? `${userDisplayName} (${userEmail})` : userEmail}
                  </strong>
                  . Progress syncs across your devices.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSignOut();
                  }}
                  className="min-h-[44px] w-full rounded-xl border border-[#262626] bg-[#000000] text-xs font-semibold text-[#FFFFFF] transition-colors hover:border-[#404040]"
                >
                  Log Out
                </button>
              </div>
            ) : (
              <div className="mt-2 space-y-3">
                <p className="text-xs leading-relaxed text-[#B3B3B3]">
                  {isGuest
                    ? 'Guest mode is active. Progress, XP, and checkpoints are not saved.'
                    : 'Log in or create an account to save progress across devices.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuthModal();
                  }}
                  className="min-h-[44px] w-full rounded-xl bg-[#F59E0B] text-xs font-bold text-[#000000] transition-colors hover:bg-[#FBBF24]"
                >
                  Log In / Sign Up
                </button>
                {isGuest && hasGuestProgress && onResetGuestProgress && (
                  confirmReset ? (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          onResetGuestProgress();
                          setConfirmReset(false);
                          onClose();
                        }}
                        className="min-h-[44px] flex-1 rounded-xl border border-[#EF4444]/60 bg-[#EF4444]/15 text-xs font-bold text-[#FCA5A5] hover:bg-[#EF4444]/25"
                      >
                        Confirm Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="min-h-[44px] rounded-xl border border-[#262626] bg-[#000000] px-4 text-xs font-semibold text-[#B3B3B3] hover:text-[#FFFFFF]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="min-h-[44px] w-full rounded-xl border border-[#262626] bg-[#000000] text-xs font-semibold text-[#B3B3B3] transition-colors hover:border-[#EF4444]/50 hover:text-[#FCA5A5]"
                    >
                      Reset Guest Progress
                    </button>
                  )
                )}
              </div>
            )}
          </div>

          {/* Optional Serbian OS Keyboard Guide */}
          <div className="rounded-2xl border border-[#262626] bg-[#161616] p-4">
            <p className="text-sm font-semibold text-[#FFFFFF]">
              Serbian OS Keyboard Guide
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#B3B3B3]">
              Optional setup for Windows, macOS, Linux, Android, and iOS. Lessons use 4-option fill-in-the-blank quizzes, so no OS keyboard is required.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenKeyboardGuide();
              }}
              className="mt-3 min-h-[44px] w-full rounded-xl border border-[#262626] bg-[#000000] text-xs font-semibold text-[#FFFFFF] transition-colors hover:border-[#F59E0B]/60"
            >
              Open Keyboard Guide
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
