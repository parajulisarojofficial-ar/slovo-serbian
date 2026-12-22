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
        className={`slovo-tactile flex min-h-[48px] items-center gap-2 rounded-2xl border px-5 py-2.5 text-sm opacity-100 ${
          playingSpeed === 'normal'
            ? 'border-[#F59E0B] border-b-[#B45309] bg-[#F59E0B] font-extrabold text-[#000000] ring-2 ring-[#F59E0B]/35'
            : 'border-[#262626] border-b-[#1A1A1A] bg-[#161616] font-bold text-[#FFFFFF] hover:border-[#F59E0B]/70 hover:bg-[#1F1F1F]'
        }`}
      >
        {playingSpeed === 'normal' ? (
          <SoundWave active />
        ) : (
          <svg
            className="h-4 w-4 text-[#F59E0B]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          </svg>
        )}
        <span>{playingSpeed === 'normal' ? 'Playing 1.0x' : 'Play 1.0x'}</span>
      </button>

      <button
        type="button"
        onClick={() => void handlePlay('slow')}
        aria-pressed={playingSpeed === 'slow'}
        className={`slovo-tactile flex min-h-[48px] items-center gap-2 rounded-2xl border px-5 py-2.5 text-sm opacity-100 ${
          playingSpeed === 'slow'
            ? 'border-[#F59E0B] border-b-[#B45309] bg-[#F59E0B] font-extrabold text-[#000000] ring-2 ring-[#F59E0B]/35'
            : 'border-[#262626] border-b-[#1A1A1A] bg-[#161616] font-bold text-[#FFFFFF] hover:border-[#F59E0B]/70 hover:bg-[#1F1F1F]'
        }`}
      >
        {playingSpeed === 'slow' ? (
          <SoundWave active />
        ) : (
          <span aria-hidden="true" className="text-base leading-none">
            🐢
          </span>
        )}
        <span>{playingSpeed === 'slow' ? 'Playing 0.7x' : 'Slow 0.7x'}</span>
      </button>
    </div>
  );
}
