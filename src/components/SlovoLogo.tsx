interface SlovoLogoProps {
  size?: number;
  className?: string;
}

/**
 * Custom Slovo brand emblem: minimalist open book in crisp white with three
 * rising warm amber acoustic sound-wave arcs inside an obsidian rounded badge.
 */
export function SlovoLogo({ size = 38, className = '' }: SlovoLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="slovo-amber-wave"
          x1="12"
          y1="10"
          x2="36"
          y2="28"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient
          id="slovo-badge-bg"
          x1="4"
          y1="4"
          x2="44"
          y2="44"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#181818" />
          <stop offset="100%" stopColor="#0A0A0A" />
        </linearGradient>
      </defs>

      {/* Obsidian squircle badge with warm amber rim */}
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="12.5"
        fill="url(#slovo-badge-bg)"
        stroke="#F59E0B"
        strokeWidth="1.8"
      />

      {/* Three rising acoustic sound-wave arcs */}
      <path
        d="M14.2 17.8C17 14.5 20.3 12.8 24 12.8C27.7 12.8 31 14.5 33.8 17.8"
        stroke="url(#slovo-amber-wave)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M17.3 21.4C19.3 19.2 21.5 18 24 18C26.5 18 28.7 19.2 30.7 21.4"
        stroke="url(#slovo-amber-wave)"
        strokeWidth="2.7"
        strokeLinecap="round"
      />
      <path
        d="M20.4 24.8C21.5 23.7 22.7 23.1 24 23.1C25.3 23.1 26.5 23.7 27.6 24.8"
        stroke="url(#slovo-amber-wave)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Crisp symmetric white open book pages */}
      <path
        d="M23.1 33.6C19.9 31.1 15.6 29.8 10.6 29.8L12.1 26.8C16.6 26.8 20.5 28.2 23.1 30.8V33.6Z"
        fill="#FFFFFF"
      />
      <path
        d="M24.9 33.6C28.1 31.1 32.4 29.8 37.4 29.8L35.9 26.8C31.4 26.8 27.5 28.2 24.9 30.8V33.6Z"
        fill="#FFFFFF"
      />
      <path
        d="M8.8 34.1C14.8 33.4 19.8 34.8 23.4 38H24.6C28.2 34.8 33.2 33.4 39.2 34.1L37.8 31.3C32.4 30.9 27.9 32.3 24 35.6C20.1 32.3 15.6 30.9 10.2 31.3L8.8 34.1Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}
