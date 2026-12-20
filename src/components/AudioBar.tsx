import { useCallback, useEffect, useState } from 'react';
import { playItemAudio, type AudioSpeed } from '../lib/audioPlayer';

interface AudioBarProps {
  audioKey: string;
  fallbackText?: string;
  autoPlay?: boolean;
  defaultSpeed?: AudioSpeed;
  voice?: 'male' | 'female';
  disableHotkeys?: boolean;
}

export function SoundWave({ active }: { active: boolean }) {
  return (
    <span className="inline-flex h-3.5 items-end gap-[2px]" aria-hidden="true">
      <span
        className={`w-[2.5px] rounded-full bg-current ${active ? 'slovo-wave-bar h-3.5' : 'h-1.5 opacity-70'}`}
      />
      <span
        className={`w-[2.5px] rounded-full bg-current ${active ? 'slovo-wave-bar h-3.5' : 'h-3 opacity-90'}`}
        style={active ? { animationDelay: '160ms' } : undefined}
      />
      <span
        className={`w-[2.5px] rounded-full bg-current ${active ? 'slovo-wave-bar h-3.5' : 'h-2 opacity-75'}`}
        style={active ? { animationDelay: '320ms' } : undefined}
      />
    </span>
  );
}

export function AudioBar({
  audioKey,
  fallbackText,
  autoPlay = false,
  defaultSpeed = 'normal',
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
      void handlePlay(defaultSpeed);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [audioKey, autoPlay, defaultSpeed, handlePlay]);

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
      if (key === 'p' || key === 'r') {
        e.preventDefault();
        void handlePlay('normal');
      } else if (key === 's') {
        e.preventDefault();
        void handlePlay('slow');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disableHotkeys, handlePlay]);

  return (
    <div className="flex flex-wrap items-center justify-center gap-2.5">
      <button
        type="button"
        onClick={() => void handlePlay('normal')}
        aria-pressed={playingSpeed === 'normal'}
        className={`flex min-h-[46px] items-center gap-2 rounded-xl border px-4 py-2.5 text-sm transition-all active:scale-[0.985] ${
          playingSpeed === 'normal'
            ? 'border-[#F59E0B] bg-[#F59E0B] font-bold text-[#000000]'
            : 'border-[#262626] bg-[#161616] font-semibold text-[#FFFFFF] hover:border-[#F59E0B]/70 hover:bg-[#1F1F1F]'
        }`}
      >
        <SoundWave active={playingSpeed === 'normal'} />
        <span>{playingSpeed === 'normal' ? 'Playing 1.0x' : 'Play 1.0x'}</span>
        <kbd
          className={`hidden rounded border px-1.5 py-0.5 font-mono text-[10px] sm:inline ${
            playingSpeed === 'normal'
              ? 'border-[#000000]/35 text-[#000000]'
              : 'border-[#333333] text-[#B3B3B3]'
          }`}
        >
          P
        </kbd>
      </button>

      <button
        type="button"
        onClick={() => void handlePlay('slow')}
        aria-pressed={playingSpeed === 'slow'}
        className={`flex min-h-[46px] items-center gap-2 rounded-xl border px-4 py-2.5 text-sm transition-all active:scale-[0.985] ${
          playingSpeed === 'slow'
            ? 'border-[#F59E0B] bg-[#F59E0B] font-bold text-[#000000]'
            : 'border-[#262626] bg-[#161616] font-semibold text-[#FFFFFF] hover:border-[#F59E0B]/70 hover:bg-[#1F1F1F]'
        }`}
      >
        <SoundWave active={playingSpeed === 'slow'} />
        <span>{playingSpeed === 'slow' ? 'Playing 0.7x' : 'Slow 0.7x'}</span>
        <kbd
          className={`hidden rounded border px-1.5 py-0.5 font-mono text-[10px] sm:inline ${
            playingSpeed === 'slow'
              ? 'border-[#000000]/35 text-[#000000]'
              : 'border-[#333333] text-[#B3B3B3]'
          }`}
        >
          S
        </kbd>
      </button>

      {voice && (
        <span className="px-1.5 text-xs text-[#B3B3B3]">
          {voice === 'male' ? 'Brian' : 'Alice'}
        </span>
      )}
    </div>
  );
}
