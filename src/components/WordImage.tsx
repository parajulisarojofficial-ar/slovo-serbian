import { useEffect, useState, type ReactNode } from 'react';

export type WordImageSize = 'sm' | 'md' | 'lg';

interface WordImageProps {
  audioKey?: string;
  alt: string;
  size?: WordImageSize;
  fallback?: ReactNode;
  className?: string;
}

const SIZE_CLASSES: Record<WordImageSize, string> = {
  sm: 'w-12 h-12 rounded-xl border border-[#262626] bg-[#000000] object-contain shrink-0',
  md: 'w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border border-[#262626] bg-[#000000] object-contain shrink-0',
  lg: 'w-32 h-32 sm:w-36 sm:h-36 rounded-2xl border border-[#262626] bg-[#000000] object-contain shrink-0',
};

const SIZE_DIMS: Record<WordImageSize, number> = {
  sm: 48,
  md: 112,
  lg: 144,
};

export function WordImage({
  audioKey,
  alt,
  size = 'md',
  fallback = null,
  className = '',
}: WordImageProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [audioKey]);

  if (!audioKey || hasError) {
    return <>{fallback}</>;
  }

  const dims = SIZE_DIMS[size];

  return (
    <img
      src={`/images/words/${audioKey}.webp`}
      alt={alt}
      width={dims}
      height={dims}
      loading="lazy"
      decoding="async"
      onError={() => setHasError(true)}
      className={`${SIZE_CLASSES[size]} ${className}`.trim()}
    />
  );
}
