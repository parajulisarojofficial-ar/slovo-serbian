import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LessonItem, ScriptMode, UnitData } from '../types/curriculum';
import {
  playFailChime,
  playItemAudio,
  playPassChime,
  type AudioSpeed,
} from '../lib/audioPlayer';
import { buildFillBlankQuiz } from '../lib/serbian/quizGenerator';
import { formatScriptCopy } from '../lib/serbian/scriptFormat';
import { AudioBar } from './AudioBar';
import { WordImage } from './WordImage';

interface FillBlankDrillProps {
  unit: UnitData;
  item: LessonItem;
  scriptMode: ScriptMode;
  defaultSpeed?: AudioSpeed;
  isLastStep?: boolean;
  onPass: (hadMistake: boolean) => void;
  onMiss: () => void;
}

export function splitBlankSentence(sentence: string): {
  before: string;
  after: string;
  startsWithPunctuation: boolean;
} | null {
  const parts = sentence.split('______');
  if (parts.length < 2) return null;
  const before = parts[0];
  const rawAfter = parts.slice(1).join('______');
  const trimmedAfter = /^\s*[.,?!:;]/.test(rawAfter)
    ? rawAfter.replace(/^\s+/, '')
    : rawAfter;
  return {
    before,
    after: trimmedAfter,
    startsWithPunctuation: /^[.,?!:;]/.test(trimmedAfter),
  };
}

function renderSentenceWithBlank(
  sentence: string,
  solvedText: string | null
) {
  const segments = splitBlankSentence(sentence);
  if (!segments) return sentence;

  const { before, after, startsWithPunctuation } = segments;
  const beforeHasText = before.trim().length > 0;
  const pillMargin = `${beforeHasText ? 'ml-0.5' : ''} ${
    startsWithPunctuation || !after ? 'mr-0' : 'mr-0.5'
  }`.trim();

  return (
    <>
      {before}
      {solvedText ? (
        <span
          className={`${pillMargin} inline-block rounded-lg border border-[#10B981]/50 bg-[#10B981]/15 px-2.5 py-0.5 font-semibold text-[#34D399]`}
        >
          {solvedText}
        </span>
      ) : (
        <span
          className={`${pillMargin} inline-block min-w-[84px] rounded-lg border border-dashed border-[#F59E0B] bg-[#F59E0B]/10 px-2.5 py-0.5 font-mono text-[#F59E0B]`}
        >
          ______
        </span>
      )}
      {after}
    </>
  );
}

export function FillBlankDrill({
  unit,
  item,
  scriptMode,
  defaultSpeed = 'normal',
  isLastStep = false,
  onPass,
  onMiss,
}: FillBlankDrillProps) {
  const quiz = useMemo(() => buildFillBlankQuiz(unit, item), [unit, item]);
  const [wrongIndices, setWrongIndices] = useState<number[]>([]);
  const [passed, setPassed] = useState(false);
  const feedbackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setWrongIndices([]);
    setPassed(false);
  }, [item.id, unit.unit_id]);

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
      if (passed) return;
      const option = quiz.options[idx];
      if (!option) return;

      if (option.isCorrect) {
        playPassChime();
        setPassed(true);
        window.setTimeout(() => {
          void playItemAudio(
            item.audio_key,
            defaultSpeed,
            item.speak_target?.cyrillic ?? item.text.cyrillic
          );
        }, 260);
      } else {
        playFailChime();
        setWrongIndices((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
        onMiss();
        window.setTimeout(() => {
          void playItemAudio(
            item.audio_key,
            'slow',
            item.speak_target?.cyrillic ?? item.text.cyrillic
          );
        }, 260);
      }
    },
    [
      defaultSpeed,
      item.audio_key,
      item.speak_target?.cyrillic,
      item.text.cyrillic,
      onMiss,
      passed,
      quiz.isGrammarQuiz,
      quiz.options,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (passed && e.key === 'Enter') {
        e.preventDefault();
        onPass(wrongIndices.length > 0);
        return;
      }

      if (!passed && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        handleSelect(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelect, onPass, passed, wrongIndices.length]);

  const hadMistake = wrongIndices.length > 0;

  return (
    <div className="space-y-6">
      <div className="space-y-3 text-center">
        <p className="text-xs font-extrabold uppercase tracking-wide text-[#F59E0B]">
          {quiz.isGrammarQuiz ? 'Complete the sentence' : 'Choose the word'}
        </p>

        <div className="rounded-3xl border border-[#262626] bg-[#000000] px-4 py-5 sm:px-6">
          {(scriptMode === 'cyrillic' || scriptMode === 'dual') && (
            <p className="font-display text-xl font-extrabold leading-relaxed text-[#FFFFFF] sm:text-2xl">
              {renderSentenceWithBlank(
                quiz.sentenceCyrillic,
                passed ? quiz.correctCyrillic : null
              )}
            </p>
          )}
          {(scriptMode === 'latin' || scriptMode === 'dual') && (
            <p
              className={
                scriptMode === 'dual'
                  ? 'mt-2 font-display text-base font-semibold leading-relaxed text-[#B3B3B3] sm:text-lg'
                  : 'font-display text-xl font-extrabold leading-relaxed text-[#FFFFFF] sm:text-2xl'
              }
            >
              {renderSentenceWithBlank(
                quiz.sentenceLatin,
                passed ? quiz.correctLatin : null
              )}
            </p>
          )}

          <p className="mt-3 text-sm text-[#B3B3B3]">{quiz.sentenceEnglish}</p>
        </div>
      </div>

      {!passed && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() =>
              void playItemAudio(
                item.audio_key,
                'slow',
                item.speak_target?.cyrillic ?? item.text.cyrillic
              )
            }
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#262626] bg-[#161616] px-4 text-xs font-semibold text-[#B3B3B3] transition-colors hover:border-[#F59E0B]/70 hover:text-[#FFFFFF]"
          >
            <span aria-hidden="true">🐢</span>
            <span>Listen hint (0.7x)</span>
          </button>
        </div>
      )}

      <div
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        role="group"
        aria-label="Choose the missing Serbian word"
      >
        {quiz.options.map((opt, idx) => {
          const isWrong = wrongIndices.includes(idx);
          const isSolvedCorrect = passed && opt.isCorrect;

          let cardClass =
            'border-[#262626] bg-[#161616] text-[#FFFFFF] hover:border-[#F59E0B] hover:bg-[#1E1E1E]';
          if (isSolvedCorrect) {
            cardClass = 'border-[#10B981] bg-[#10B981]/15 text-[#FFFFFF]';
          } else if (isWrong) {
            cardClass = 'border-[#EF4444] bg-[#EF4444]/15 text-[#FCA5A5]';
          } else if (passed) {
            cardClass = 'border-[#1E1E1E] bg-[#0A0A0A] text-[#8A8A8A] opacity-60';
          }

          return (
            <button
              key={`${opt.id}-${idx}`}
              type="button"
              onClick={() => handleSelect(idx)}
              disabled={passed}
              className={`flex min-h-[54px] items-center gap-3.5 rounded-2xl border px-4 py-3 text-left transition-all active:scale-[0.985] disabled:cursor-default sm:min-h-[58px] ${cardClass}`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold ${
                  isSolvedCorrect
                    ? 'border-[#10B981] bg-[#10B981] text-[#000000]'
                    : isWrong
                      ? 'border-[#EF4444] bg-[#EF4444]/20 text-[#FCA5A5]'
                      : 'border-[#333333] bg-[#000000] text-[#B3B3B3]'
                }`}
              >
                {idx + 1}
              </span>

              <div className="min-w-0 flex-1">
                {(scriptMode === 'cyrillic' || scriptMode === 'dual') && (
                  <span className="block font-display text-lg font-extrabold leading-snug sm:text-xl">
                    {opt.cyrillic}
                  </span>
                )}
                {(scriptMode === 'latin' || scriptMode === 'dual') && (
                  <span
                    className={
                      scriptMode === 'dual'
                        ? 'block font-display text-sm font-semibold text-[#B3B3B3]'
                        : 'block font-display text-lg font-extrabold leading-snug sm:text-xl'
                    }
                  >
                    {opt.latin}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {!passed && wrongIndices.length > 0 && (
        <p
          role="status"
          className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-center text-xs text-[#FCA5A5]"
        >
          Not quite — listen at Slow 0.7x and pick another option.
        </p>
      )}

      {passed && (
        <div ref={feedbackRef} className="scroll-mb-40 space-y-3.5">
          <div
            role="status"
            className="slovo-fade-up flex items-center gap-3.5 rounded-2xl border border-[#10B981]/50 bg-[#10B981]/10 px-4 py-3.5 text-left text-xs leading-relaxed text-[#D1FAE5]"
          >
            <WordImage
              audioKey={item.image_key ?? item.audio_key}
              alt={item.text.english}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-[#34D399]">Correct!</p>
              <p className="mt-1 text-[#FFFFFF]">
                {formatScriptCopy(quiz.explanation, scriptMode)}
              </p>
            </div>
          </div>

          <AudioBar
            audioKey={item.audio_key}
            fallbackText={item.speak_target?.cyrillic ?? item.text.cyrillic}
            defaultSpeed={defaultSpeed}
            voice={item.voice}
          />

          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#262626] bg-[#000000] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-12px_24px_rgba(0,0,0,0.95)] sm:static sm:inset-auto sm:border-t-0 sm:bg-transparent sm:p-0 sm:shadow-none">
            <button
              type="button"
              onClick={() => onPass(hadMistake)}
              className="slovo-tactile min-h-[54px] w-full rounded-2xl border-b-[#B45309] bg-[#F59E0B] font-display text-base font-extrabold text-[#000000] hover:bg-[#FBBF24]"
            >
              {isLastStep ? 'Finish →' : 'Continue →'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
