import { useCallback, useEffect, useState } from 'react';
import { playItemAudio, type AudioSpeed } from '../lib/audioPlayer';

interface AudioBarProps {
  audioKey: string;
  fallbackText?: string;
  autoPlay?: boolean;
  voice?: 'male' | 'female';
  disableHotkeys?: boolean;
}

function SoundWave({ active }: { active: boolean }) {
  return (
    <span className="inline-flex h-3 items-end gap-[2px]" aria-hidden="true">
      <span
        className={`w-[2px] rounded-full bg-current ${active ? 'slovo-wave-bar h-3' : 'h-1.5 opacity-65'}`}
      />
      <span
        className={`w-[2px] rounded-full bg-current ${active ? 'slovo-wave-bar h-3' : 'h-2.5 opacity-85'}`}
        style={active ? { animationDelay: '160ms' } : undefined}
      />
      <span
        className={`w-[2px] rounded-full bg-current ${active ? 'slovo-wave-bar h-3' : 'h-2 opacity-70'}`}
        style={active ? { animationDelay: '320ms' } : undefined}
      />
    </span>
  );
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
        className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-all active:scale-[0.985] ${
          playingSpeed === 'normal'
            ? 'border-[#D4714A] bg-[#D4714A] text-[#0B0A09]'
            : 'border-[#26221E] bg-[#0B0A09] text-[#F3EFEA] hover:border-[#3D362F] hover:bg-[#1B1815]'
        }`}
      >
        <SoundWave active={playingSpeed === 'normal'} />
        <span>{playingSpeed === 'normal' ? 'Playing...' : 'Play 1.0x'}</span>
        <kbd className="hidden rounded border border-current/25 px-1.5 py-0.5 font-mono text-[10px] opacity-70 sm:inline">
          R
        </kbd>
      </button>

      <button
        type="button"
        onClick={() => handlePlay('slow')}
        className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-all active:scale-[0.985] ${
          playingSpeed === 'slow'
            ? 'border-[#D4714A] bg-[#D4714A] text-[#0B0A09]'
            : 'border-[#26221E] bg-[#0B0A09] text-[#F3EFEA] hover:border-[#3D362F] hover:bg-[#1B1815]'
        }`}
      >
        <SoundWave active={playingSpeed === 'slow'} />
        <span>{playingSpeed === 'slow' ? 'Playing...' : 'Slow 0.7x'}</span>
        <kbd className="hidden rounded border border-current/25 px-1.5 py-0.5 font-mono text-[10px] opacity-70 sm:inline">
          S
        </kbd>
      </button>

      {voice && (
        <span className="px-1.5 text-xs text-[#736B62]">
          {voice === 'male' ? 'Nicholas' : 'Sophie'}
        </span>
      )}
    </div>
  );
}
