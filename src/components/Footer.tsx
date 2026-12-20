import type { LegalDocType } from './LegalModal';

interface FooterProps {
  onOpenLegal: (doc: Exclude<LegalDocType, null>) => void;
}

export function Footer({ onOpenLegal }: FooterProps) {
  return (
    <footer className="border-t border-[#262626] bg-[#000000] pb-24 pt-6 sm:pb-8">
      <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-3 px-4 text-xs text-[#B3B3B3] sm:flex-row">
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 sm:justify-start">
          <span>© 2026 Slovo</span>
          <span className="text-[#404040]" aria-hidden="true">
            |
          </span>
          <span>Audio via Serbian Neural TTS (edge-tts)</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => onOpenLegal('privacy')}
            className="min-h-[36px] text-[#B3B3B3] transition-colors hover:text-[#FFFFFF]"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('terms')}
            className="min-h-[36px] text-[#B3B3B3] transition-colors hover:text-[#FFFFFF]"
          >
            Terms of Service
          </button>
          <a
            href="mailto:contact@sarojparajuli.com.np"
            className="inline-flex min-h-[36px] items-center text-[#B3B3B3] transition-colors hover:text-[#F59E0B]"
          >
            Contact
          </a>
        </div>
      </div>
    </footer>
  );
}
