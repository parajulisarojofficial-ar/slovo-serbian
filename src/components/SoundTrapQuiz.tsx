import { useCallback, useEffect, useRef, useState } from 'react';
import type { LessonItem, ScriptMode } from '../types/curriculum';
import {
  playFailChime,
  playItemAudio,
  playPassChime,
  type AudioSpeed,
} from '../lib/audioPlayer';
import { formatBilingual, formatScriptCopy } from '../lib/serbian/scriptFormat';
import { AudioBar } from './AudioBar';
import { WordImage } from './WordImage';

interface SoundTrapQuizProps {
  item: LessonItem;
  scriptMode: ScriptMode;
  defaultSpeed?: AudioSpeed;
  onPass: (hadMistake: boolean) => void;
  onMiss: () => void;
}

export function SoundTrapQuiz({
  item,
  scriptMode,
  defaultSpeed = 'normal',
  onPass,
  onMiss,
}: SoundTrapQuizProps) {
  const spec = item.sound_trap;
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [passed, setPassed] = useState(false);
  const [hadMistake, setHadMistake] = useState(false);
  const feedbackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedIdx(null);
    setPassed(false);
    setHadMistake(false);
  }, [item.id]);

  useEffect(() => {
    if (!passed) return;
    const timer = window.setTimeout(() => {
      window.scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: 'smooth',
      });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [passed]);

  const handleSelect = useCallback(
    (idx: number) => {
      if (!spec || passed) return;
      const targetOption = spec.options?.[spec.correct_index] ?? spec.options?.[0];
      if (!targetOption) return;
      setSelectedIdx(idx);

      if (idx === spec.correct_index) {
        playPassChime();
        setPassed(true);
      } else {
        playFailChime();
        setHadMistake(true);
        onMiss();
        window.setTimeout(() => {
          void playItemAudio(
            targetOption.audio_key,
            'slow',
            targetOption.cyrillic
          );
        }, 280);
      }
    },
    [onMiss, passed, spec]
  );

  useEffect(() => {
    if (!spec) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (passed && e.key === 'Enter') {
        e.preventDefault();
        onPass(hadMistake);
        return;
      }
      if (!passed && (e.key === '1' || e.key === '2')) {
        const idx = Number(e.key) - 1;
        if (idx < spec.options.length) {
          e.preventDefault();
          handleSelect(idx);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hadMistake, handleSelect, onPass, passed, spec]);

  if (!spec || !spec.options?.length) return null;

  const safeCorrectIdx =
    typeof spec.correct_index === 'number' &&
    spec.correct_index >= 0 &&
    spec.correct_index < spec.options.length
      ? spec.correct_index
      : 0;
  const targetOption = spec.options[safeCorrectIdx];
  if (!targetOption) return null;

  return (
    <div className="space-y-6">
      <div className="text-center">
        <p className="text-xs font-extrabold uppercase tracking-wide text-[#F59E0B]">
          Ear Training · Listen &amp; Compare
        </p>
        <h2 className="mt-2 font-display text-2xl font-extrabold text-[#FFFFFF]">
          Which one did you hear?
        </h2>
        <p className="mt-1 text-xs text-[#B3B3B3]">
          {spec.prompt
            ? formatScriptCopy(spec.prompt, scriptMode)
            : 'Listen closely to the sound difference, then pick the matching card.'}
        </p>
      </div>

      <AudioBar
        audioKey={targetOption.audio_key}
        fallbackText={targetOption.cyrillic}
        autoPlay
        defaultSpeed={defaultSpeed}
        voice={item.voice}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {spec.options.map((opt, idx) => {
          const isSelected = selectedIdx === idx;
          const isCorrect = idx === spec.correct_index;

          let cardClass =
            'border-[#262626] bg-[#161616] hover:border-[#F59E0B] hover:bg-[#1E1E1E]';
          if (passed && isCorrect) {
            cardClass = 'border-[#10B981] bg-[#10B981]/15';
          } else if (isSelected && !isCorrect) {
            cardClass = 'border-[#EF4444] bg-[#EF4444]/15';
          }

          return (
            <button
              key={`${opt.audio_key}-${idx}`}
              type="button"
              onClick={() => handleSelect(idx)}
              className={`min-h-[84px] rounded-2xl border p-5 text-left transition-all active:scale-[0.985] ${cardClass}`}
            >
              <div className="flex items-start gap-3">
                <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#333333] bg-[#000000] font-mono text-xs font-bold text-[#B3B3B3]">
                  {idx + 1}
                </span>
                <div className="space-y-1">
                  {(scriptMode === 'cyrillic' || scriptMode === 'dual') && (
                    <p className="font-display text-xl font-extrabold tracking-tight text-[#FFFFFF] sm:text-2xl">
                      {opt.cyrillic}
                    </p>
                  )}
                  {(scriptMode === 'latin' || scriptMode === 'dual') && (
                    <p
                      className={
                        scriptMode === 'dual'
                          ? 'font-display text-sm font-semibold text-[#B3B3B3] sm:text-base'
                          : 'font-display text-xl font-extrabold tracking-tight text-[#FFFFFF] sm:text-2xl'
                      }
                    >
                      {opt.latin}
                    </p>
                  )}
                  <p className="pt-0.5 text-xs text-[#B3B3B3]">{opt.english}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {selectedIdx !== null && !passed && (
        <div
          role="status"
          className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-center text-xs text-[#FCA5A5]"
        >
          Not quite — replaying at Slow 0.7x. Listen closely and try again.
        </div>
      )}

      {passed && (
        <div ref={feedbackRef} className="scroll-mb-40 space-y-4">
          <div
            role="status"
            className="slovo-fade-up flex items-center justify-center gap-3.5 rounded-2xl border border-[#10B981]/50 bg-[#10B981]/10 px-4 py-3 text-left text-xs leading-relaxed text-[#D1FAE5]"
          >
            <WordImage
              audioKey={item.image_key ?? targetOption.audio_key}
              alt={targetOption.english}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-[#34D399]">Correct!</p>
              <p className="mt-1 text-[#FFFFFF]">
                {spec.explanation
                  ? formatScriptCopy(spec.explanation, scriptMode)
                  : 'Compare both sounds side by side before continuing.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {spec.options.map((opt) => (
              <button
                key={`compare-${opt.audio_key}`}
                type="button"
                onClick={() =>
                  void playItemAudio(opt.audio_key, 'normal', opt.cyrillic)
                }
                className="min-h-[44px] rounded-xl border border-[#262626] bg-[#161616] px-3.5 text-xs font-semibold text-[#FFFFFF] transition-colors hover:border-[#F59E0B]"
              >
                Hear “{formatBilingual(opt.cyrillic, opt.latin, scriptMode)}”
              </button>
            ))}
          </div>

          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#262626] bg-[#000000] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-12px_24px_rgba(0,0,0,0.95)] sm:static sm:inset-auto sm:border-t-0 sm:bg-transparent sm:p-0 sm:shadow-none">
            <button
              type="button"
              onClick={() => onPass(hadMistake)}
              className="slovo-tactile min-h-[54px] w-full rounded-2xl border-b-[#B45309] bg-[#F59E0B] font-display text-base font-extrabold text-[#000000] hover:bg-[#FBBF24]"
            >
              Continue → <span className="ml-1 text-xs opacity-75">(Enter)</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
