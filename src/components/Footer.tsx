import type { LegalDocType } from './LegalModal';

interface FooterProps {
  onOpenLegal: (doc: Exclude<LegalDocType, null>) => void;
}

export function Footer({ onOpenLegal }: FooterProps) {
  return (
    <footer className="border-t border-[#262626] bg-[#000000] pb-24 pt-6 sm:pb-8">
      <div className="mx-auto grid max-w-4xl grid-cols-1 items-center gap-3 px-4 text-center text-xs text-[#B3B3B3] sm:grid-cols-3 sm:text-left">
        {/* Left: Professional Copyright */}
        <p className="order-3 sm:order-1">
          © 2026 Saroj Parajuli. All rights reserved.
        </p>

        {/* Middle: Brand Tagline */}
        <p className="order-1 font-display text-sm font-bold tracking-tight text-[#FFFFFF] sm:order-2 sm:text-center">
          Learn Serbian With Ease
        </p>

        {/* Right: Contact Email + Legal */}
        <div className="order-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 sm:order-3 sm:justify-end">
          <a
            href="mailto:info@sarojparajuli.com.np"
            className="inline-flex min-h-[36px] items-center font-medium text-[#F59E0B] transition-colors hover:text-[#FBBF24]"
          >
            info@sarojparajuli.com.np
          </a>
          <button
            type="button"
            onClick={() => onOpenLegal('privacy')}
            className="min-h-[36px] text-[#B3B3B3] transition-colors hover:text-[#FFFFFF]"
          >
            Privacy
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('terms')}
            className="min-h-[36px] text-[#B3B3B3] transition-colors hover:text-[#FFFFFF]"
          >
            Terms
          </button>
        </div>
      </div>
    </footer>
  );
}
