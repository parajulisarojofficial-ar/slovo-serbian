import { useCallback, useEffect, useState } from 'react';
import { playItemAudio, type AudioSpeed } from '../lib/audioPlayer';

interface AudioBarProps {
  audioKey: string;
  fallbackText?: string;
  autoPlay?: boolean;
  voice?: 'male' | 'female';
  disableHotkeys?: boolean;
}

export function AudioBar({
  audioKey,
  fallbackText,
  autoPlay = false,
  voice,
  disableHotkeys = false,
}: AudioBarProps) {
  const [playingSpeed, setPlayingSpeed] = useState<AudioSpeed | null>(null);

  const handlePlay = useCallback(
    async (speed: AudioSpeed) => {
      setPlayingSpeed(speed);
      await playItemAudio(audioKey, speed, fallbackText);
      setPlayingSpeed((curr) => (curr === speed ? null : curr));
    },
    [audioKey, fallbackText]
  );

  useEffect(() => {
    if (!autoPlay) return;
    const timer = window.setTimeout(() => {
      handlePlay('normal');
    }, 120);
    return () => window.clearTimeout(timer);
  }, [audioKey, autoPlay, handlePlay]);

  useEffect(() => {
    if (disableHotkeys) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === 'r') {
        e.preventDefault();
        handlePlay('normal');
      } else if (key === 's') {
        e.preventDefault();
        handlePlay('slow');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disableHotkeys, handlePlay]);

  return (
    <div className="flex flex-wrap items-center justify-center gap-2.5">
      <button
        type="button"
        onClick={() => handlePlay('normal')}
        className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors ${
          playingSpeed === 'normal'
            ? 'border-white bg-white text-black'
            : 'border-[#1F1F1F] bg-black text-[#F5F5F5] hover:border-[#3A3A3A]'
        }`}
      >
        <span>{playingSpeed === 'normal' ? 'Playing...' : 'Play 1.0x'}</span>
        <kbd className="hidden rounded border border-current/25 px-1.5 py-0.5 text-[10px] opacity-70 sm:inline">
          R
        </kbd>
      </button>

      <button
        type="button"
        onClick={() => handlePlay('slow')}
        className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors ${
          playingSpeed === 'slow'
            ? 'border-white bg-white text-black'
            : 'border-[#1F1F1F] bg-black text-[#F5F5F5] hover:border-[#3A3A3A]'
        }`}
      >
        <span>{playingSpeed === 'slow' ? 'Playing...' : 'Slow 0.7x'}</span>
        <kbd className="hidden rounded border border-current/25 px-1.5 py-0.5 text-[10px] opacity-70 sm:inline">
          S
        </kbd>
      </button>

      {voice && (
        <span className="rounded-lg border border-[#1F1F1F] bg-black px-2.5 py-1 text-[11px] uppercase tracking-wider text-[#8A8A8A]">
          {voice === 'male' ? 'Nicholas' : 'Sophie'}
        </span>
      )}
    </div>
  );
}
