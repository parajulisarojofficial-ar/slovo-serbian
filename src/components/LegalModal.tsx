import { useEffect } from 'react';

export type LegalDocType = 'privacy' | 'terms' | null;

interface LegalModalProps {
  doc: LegalDocType;
  onClose: () => void;
}

export function LegalModal({ doc, onClose }: LegalModalProps) {
  useEffect(() => {
    if (!doc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [doc, onClose]);

  if (!doc) return null;

  const isPrivacy = doc === 'privacy';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#000000]/85 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="slovo-modal-in max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[#262626] bg-[#0D0D0D] p-6 text-[#FFFFFF] shadow-2xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#F59E0B]">Slovo Legal</p>
            <h2
              id="legal-modal-title"
              className="mt-1 font-serif text-xl font-semibold text-[#FFFFFF]"
            >
              {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal notice"
            className="min-h-[44px] rounded-xl border border-[#262626] bg-[#161616] px-3.5 text-xs font-medium text-[#B3B3B3] hover:border-[#404040] hover:text-[#FFFFFF]"
          >
            Close
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs leading-relaxed text-[#B3B3B3]">
          {isPrivacy ? (
            <>
              <p>
                Slovo stores only the minimum information required to sync your Serbian learning progress across devices: your display name, email address, hashed password, and learning state (XP, streaks, completed lessons, and display preferences).
              </p>
              <p>
                Verification and password reset codes are sent from{' '}
                <span className="font-mono text-[#FFFFFF]">alert@sarojparajuli.com.np</span>{' '}
                and expire automatically.
              </p>
              <p>
                When you use optional speaking checks, speech audio is processed by your browser&apos;s built-in Web Speech API and is never uploaded to or stored on Slovo&apos;s servers.
              </p>
              <p>
                To request account deletion or ask a privacy question, email{' '}
                <a
                  href="mailto:contact@sarojparajuli.com.np"
                  className="font-medium text-[#F59E0B] underline hover:text-[#FBBF24]"
                >
                  contact@sarojparajuli.com.np
                </a>
                .
              </p>
            </>
          ) : (
            <>
              <p>
                Slovo is an educational web application for learning the Serbian language (A0–C1). You may use the service for personal, non-commercial study either in Guest Mode or with a verified account.
              </p>
              <p>
                Guest Mode keeps session state in memory only and does not persist progress after closing or refreshing. Signed-in accounts sync progress to cloud storage on a best-effort basis.
              </p>
              <p>
                Audio pronunciation files are provided for educational listening practice. You agree not to abuse account verification endpoints or attempt to disrupt service availability.
              </p>
              <p>
                Questions or feedback? Contact{' '}
                <a
                  href="mailto:contact@sarojparajuli.com.np"
                  className="font-medium text-[#F59E0B] underline hover:text-[#FBBF24]"
                >
                  contact@sarojparajuli.com.np
                </a>
                .
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
