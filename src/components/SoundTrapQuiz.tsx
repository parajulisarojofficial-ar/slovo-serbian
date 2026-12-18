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
      window.setTimeout(() => {
        playItemAudio(targetOption.audio_key, 'slow', targetOption.cyrillic);
      }, 280);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <p className="text-xs font-medium text-[#D4714A]">
          Ear training: minimal pair contrast
        </p>
        <h2 className="mt-2 font-serif text-2xl font-semibold text-[#F3EFEA]">
          Which word did you hear?
        </h2>
        <p className="mt-1 text-xs text-[#A89F94]">
          Listen closely to the consonant contrast, then pick the matching card.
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

          let cardClass =
            'border-[#26221E] bg-[#0B0A09] hover:border-[#D4714A]/65 hover:bg-[#1B1815]';
          if (passed && isCorrect) {
            cardClass = 'border-[#6FB587] bg-[#6FB587]/10';
          } else if (isSelected && !isCorrect) {
            cardClass = 'border-[#D96B6B] bg-[#D96B6B]/10';
          }

          return (
            <button
              key={`${opt.audio_key}-${idx}`}
              type="button"
              onClick={() => handleSelect(idx)}
              className={`rounded-2xl border p-5 text-left transition-all active:scale-[0.985] ${cardClass}`}
            >
              <div className="space-y-1">
                {(scriptMode === 'cyrillic' || scriptMode === 'dual') && (
                  <p className="font-serif text-2xl font-semibold tracking-tight text-[#F3EFEA]">
                    {opt.cyrillic}
                  </p>
                )}
                {(scriptMode === 'latin' || scriptMode === 'dual') && (
                  <p
                    className={
                      scriptMode === 'dual'
                        ? 'font-serif text-base text-[#A89F94]'
                        : 'font-serif text-2xl font-semibold tracking-tight text-[#F3EFEA]'
                    }
                  >
                    {opt.latin}
                  </p>
                )}
                <p className="pt-1 text-xs text-[#A89F94]">{opt.english}</p>
              </div>
            </button>
          );
        })}
      </div>

      {selectedIdx !== null && !passed && (
        <div className="rounded-xl border border-[#D96B6B]/40 bg-[#D96B6B]/10 px-4 py-3 text-center text-xs text-[#E8A0A0]">
          Not quite — replaying at 0.7x speed. Listen to the consonant and try again.
        </div>
      )}

      {passed && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#6FB587]/40 bg-[#6FB587]/10 px-4 py-3 text-center text-sm text-[#6FB587]">
            Correct. Compare both sounds side by side before continuing.
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {spec.options.map((opt) => (
              <button
                key={`compare-${opt.audio_key}`}
                type="button"
                onClick={() => playItemAudio(opt.audio_key, 'normal', opt.cyrillic)}
                className="rounded-lg border border-[#26221E] bg-[#0B0A09] px-3 py-1.5 text-xs text-[#F3EFEA] transition-colors hover:border-[#3D362F]"
              >
                Hear “{scriptMode === 'latin' ? opt.latin : opt.cyrillic}”
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onPass(hadMistake)}
            className="w-full rounded-xl bg-[#F3EFEA] py-3.5 text-sm font-semibold text-[#0B0A09] transition-all active:scale-[0.985] hover:bg-white"
          >
            Continue <span className="ml-1 text-xs opacity-60">(Enter)</span>
          </button>
        </div>
      )}
    </div>
  );
}
