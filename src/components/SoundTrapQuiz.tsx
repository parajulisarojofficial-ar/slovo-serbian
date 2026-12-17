import { useEffect, useState } from 'react';
import type { LessonItem, ScriptMode } from '../types/curriculum';
import {
  playFailChime,
  playItemAudio,
  playPassChime,
} from '../lib/audioPlayer';
import { AudioBar } from './AudioBar';

interface SoundTrapQuizProps {
  item: LessonItem;
  scriptMode: ScriptMode;
  onPass: (hadMistake: boolean) => void;
  onMiss: () => void;
}

export function SoundTrapQuiz({
  item,
  scriptMode,
  onPass,
  onMiss,
}: SoundTrapQuizProps) {
  const spec = item.sound_trap;
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [passed, setPassed] = useState(false);
  const [hadMistake, setHadMistake] = useState(false);

  useEffect(() => {
    setSelectedIdx(null);
    setPassed(false);
    setHadMistake(false);
  }, [item.id]);

  useEffect(() => {
    if (!passed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onPass(hadMistake);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [passed, hadMistake, onPass]);

  if (!spec) return null;

  const targetOption = spec.options[spec.correct_index];

  const handleSelect = (idx: number) => {
    if (passed) return;
    setSelectedIdx(idx);

    if (idx === spec.correct_index) {
      playPassChime();
      setPassed(true);
    } else {
      playFailChime();
      setHadMistake(true);
      onMiss();
      // Auto-replay slow 0.7x audio to train the ear
      window.setTimeout(() => {
        playItemAudio(targetOption.audio_key, 'slow', targetOption.cyrillic);
      }, 280);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <span className="inline-block rounded-full border border-[#1F1F1F] bg-black px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-[#8A8A8A]">
          Sound Trap • Ear Training
        </span>
        <h2 className="mt-3 text-xl font-semibold text-[#F5F5F5]">
          Which word did you hear?
        </h2>
        <p className="mt-1 text-xs text-[#8A8A8A]">
          Listen closely to the consonant contrast, then pick the exact match.
        </p>
      </div>

      <AudioBar
        audioKey={targetOption.audio_key}
        fallbackText={targetOption.cyrillic}
        autoPlay
        voice={item.voice}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {spec.options.map((opt, idx) => {
          const isSelected = selectedIdx === idx;
          const isCorrect = idx === spec.correct_index;

          let borderClass = 'border-[#1F1F1F] hover:border-[#3A3A3A]';
          if (passed && isCorrect) {
            borderClass = 'border-[#10B981] bg-[#10B981]/10';
          } else if (isSelected && !isCorrect) {
            borderClass = 'border-[#EF4444] bg-[#EF4444]/10';
          }

          return (
            <button
              key={`${opt.audio_key}-${idx}`}
              type="button"
              onClick={() => handleSelect(idx)}
              className={`rounded-2xl border bg-black p-5 text-left transition-colors ${borderClass}`}
            >
              <div className="space-y-1">
                {(scriptMode === 'cyrillic' || scriptMode === 'dual') && (
                  <p className="text-2xl font-semibold tracking-tight text-[#F5F5F5]">
                    {opt.cyrillic}
                  </p>
                )}
                {(scriptMode === 'latin' || scriptMode === 'dual') && (
                  <p
                    className={
                      scriptMode === 'dual'
                        ? 'text-base text-[#8A8A8A]'
                        : 'text-2xl font-semibold tracking-tight text-[#F5F5F5]'
                    }
                  >
                    {opt.latin}
                  </p>
                )}
                <p className="pt-1 text-xs text-[#8A8A8A]">{opt.english}</p>
              </div>
            </button>
          );
        })}
      </div>

      {selectedIdx !== null && !passed && (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-center text-xs text-[#FCA5A5]">
          Not quite — replaying at 0.7x speed. Listen to the exact consonant and try again.
        </div>
      )}

      {passed && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-4 py-3 text-center text-sm text-[#10B981]">
            Correct! Compare both sounds side by side before continuing.
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {spec.options.map((opt) => (
              <button
                key={`compare-${opt.audio_key}`}
                type="button"
                onClick={() => playItemAudio(opt.audio_key, 'normal', opt.cyrillic)}
                className="rounded-lg border border-[#1F1F1F] bg-black px-3 py-1.5 text-xs text-[#F5F5F5] hover:border-[#3A3A3A]"
              >
                Hear “{scriptMode === 'latin' ? opt.latin : opt.cyrillic}”
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onPass(hadMistake)}
            className="w-full rounded-xl bg-white py-3.5 text-sm font-semibold text-black transition-opacity hover:opacity-90"
          >
            Continue <span className="ml-1 text-xs opacity-60">(Enter)</span>
          </button>
        </div>
      )}
    </div>
  );
}
