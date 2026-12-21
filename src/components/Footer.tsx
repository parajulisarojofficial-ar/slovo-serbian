import type { LegalDocType } from './LegalModal';

interface FooterProps {
  onOpenLegal: (doc: Exclude<LegalDocType, null>) => void;
}

export function Footer({ onOpenLegal }: FooterProps) {
  return (
    <footer className="border-t border-[#262626] bg-[#000000] pb-[calc(6rem+env(safe-area-inset-bottom))] pt-6 sm:pb-8">
      <div className="mx-auto grid max-w-4xl grid-cols-1 items-center gap-3 px-4 text-center text-xs text-[#B3B3B3] sm:grid-cols-[1fr_auto_1fr] sm:text-left">
        {/* Left: Professional Copyright */}
        <p className="order-3 sm:order-1">
          © 2026 Saroj Parajuli. All rights reserved.
        </p>

        {/* Middle: Brand Tagline */}
        <p className="order-1 whitespace-nowrap font-display text-sm font-bold tracking-tight text-[#FFFFFF] sm:order-2 sm:px-3 sm:text-center">
          Learn Serbian With Ease
        </p>

        {/* Right: Contact Email + Crawlable Trust Links */}
        <div className="order-2 flex flex-wrap items-center justify-center gap-x-1 gap-y-1 sm:order-3 sm:flex-nowrap sm:justify-end">
          <a
            href="mailto:info@sarojparajuli.com.np"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center whitespace-nowrap rounded-lg px-1.5 font-medium text-[#F59E0B] transition-colors hover:text-[#FBBF24]"
          >
            info@sarojparajuli.com.np
          </a>
          <a
            href="/about"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center whitespace-nowrap rounded-lg px-1.5 text-[#B3B3B3] transition-colors hover:text-[#FFFFFF]"
          >
            About
          </a>
          <a
            href="/privacy"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center whitespace-nowrap rounded-lg px-1.5 text-[#B3B3B3] transition-colors hover:text-[#FFFFFF]"
          >
            Privacy
          </a>
          <button
            type="button"
            onClick={() => onOpenLegal('terms')}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center whitespace-nowrap rounded-lg px-1.5 text-[#B3B3B3] transition-colors hover:text-[#FFFFFF]"
          >
            Terms
          </button>
        </div>
      </div>
    </footer>
  );
}
