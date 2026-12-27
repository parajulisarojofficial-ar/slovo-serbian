import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  ScriptMode,
  SyllabusUnitMeta,
  UnitQuizOption,
  UnitQuizQuestion,
  UnitQuizSpec,
} from '../types/curriculum';
import {
  playFailChime,
  playItemAudio,
  playPassChime,
  stopCurrentAudio,
  type AudioSpeed,
} from '../lib/audioPlayer';
import { formatScriptCopy } from '../lib/serbian/scriptFormat';
import { AudioBar } from './AudioBar';

interface UnitMasteryQuizProps {
  unitId: string;
  unitTitle: string;
  quiz: UnitQuizSpec;
  scriptMode: ScriptMode;
  defaultSpeed?: AudioSpeed;
  nextUnit?: SyllabusUnitMeta | null;
  isGuest: boolean;
  onPassQuiz: (accuracyPercent: number, correctCount: number) => void;
  onReviewLesson: () => void;
  onOpenNextUnit?: (nextUnitId: string) => void;
  onExit: () => void;
  onOpenAuthModal: () => void;
}

interface ShuffledQuestion {
  question: UnitQuizQuestion;
  options: UnitQuizOption[];
  correctIndex: number;
}

interface AnswerRecord {
  question: UnitQuizQuestion;
  chosenIndex: number;
  correctIndex: number;
  options: UnitQuizOption[];
  isCorrect: boolean;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shuffleOptionsForAttempt(
  question: UnitQuizQuestion,
  attemptSeed: number
): ShuffledQuestion {
  const indexed = question.options.map((opt, idx) => ({
    opt,
    isCorrect: idx === question.correct_index,
  }));

  let state = hashSeed(`${question.id}:${attemptSeed}`);
  for (let i = indexed.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = indexed[i];
    indexed[i] = indexed[j];
    indexed[j] = tmp;
  }

  return {
    question,
    options: indexed.map((entry) => entry.opt),
    correctIndex: indexed.findIndex((entry) => entry.isCorrect),
  };
}

function renderOptionLabel(opt: UnitQuizOption, scriptMode: ScriptMode) {
  if (opt.english) {
    return (
      <span className="block font-display text-base font-bold leading-snug sm:text-lg">
        {opt.english}
      </span>
    );
  }

  if (opt.cyrillic === opt.latin) {
    return (
      <span className="block font-display text-lg font-extrabold leading-snug sm:text-xl">
        {opt.cyrillic}
      </span>
    );
  }

  return (
    <>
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
    </>
  );
}

function getOptionPlainText(opt: UnitQuizOption, scriptMode: ScriptMode): string {
  if (opt.english) return opt.english;
  if (opt.cyrillic === opt.latin) return opt.cyrillic;
  if (scriptMode === 'cyrillic') return opt.cyrillic;
  if (scriptMode === 'latin') return opt.latin;
  return `${opt.cyrillic} / ${opt.latin}`;
}

export function UnitMasteryQuiz({
  unitId,
  unitTitle,
  quiz,
  scriptMode,
  defaultSpeed = 'normal',
  nextUnit = null,
  isGuest,
  onPassQuiz,
  onReviewLesson,
  onOpenNextUnit,
  onExit,
  onOpenAuthModal,
}: UnitMasteryQuizProps) {
  const [attempt, setAttempt] = useState(0);
  const [qIdx, setQIdx] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [finished, setFinished] = useState(false);

  const prepared = useMemo(
    () =>
      quiz.questions.map((q) => shuffleOptionsForAttempt(q, attempt)),
    [attempt, quiz.questions]
  );

  const totalQuestions = prepared.length;
  const current = prepared[qIdx] ?? null;

  useEffect(() => {
    setAttempt(0);
    setQIdx(0);
    setSelectedIdx(null);
    setAnswers([]);
    setFinished(false);
    return () => stopCurrentAudio();
  }, [unitId]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [qIdx, finished, attempt]);

  const handleSelectOption = useCallback(
    (idx: number) => {
      if (!current || selectedIdx !== null) return;
      setSelectedIdx(idx);
      const isCorrect = idx === current.correctIndex;
      if (isCorrect) {
        playPassChime();
      } else {
        playFailChime();
      }

      setAnswers((prev) => [
        ...prev,
        {
          question: current.question,
          chosenIndex: idx,
          correctIndex: current.correctIndex,
          options: current.options,
          isCorrect,
        },
      ]);

      window.setTimeout(() => {
        window.scrollTo({
          top: document.documentElement.scrollHeight,
          behavior: 'smooth',
        });
      }, 180);
    },
    [current, selectedIdx]
  );

  const handleAdvance = useCallback(() => {
    stopCurrentAudio();
    if (selectedIdx === null) return;

    if (qIdx + 1 >= totalQuestions) {
      const correctCount = answers.filter((a) => a.isCorrect).length;
      const pct = Math.round((correctCount / Math.max(1, totalQuestions)) * 100);
      setFinished(true);
      if (pct >= quiz.pass_threshold_percent) {
        playPassChime();
        onPassQuiz(pct, correctCount);
      }
      return;
    }

    setSelectedIdx(null);
    setQIdx((n) => n + 1);
  }, [answers, onPassQuiz, qIdx, quiz.pass_threshold_percent, selectedIdx, totalQuestions]);

  const handleRetake = () => {
    stopCurrentAudio();
    setAttempt((a) => a + 1);
    setQIdx(0);
    setSelectedIdx(null);
    setAnswers([]);
    setFinished(false);
  };

  useEffect(() => {
    if (finished || !current) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (selectedIdx !== null && e.key === 'Enter') {
        e.preventDefault();
        handleAdvance();
        return;
      }

      if (selectedIdx === null && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < current.options.length) {
          e.preventDefault();
          handleSelectOption(idx);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [current, finished, handleAdvance, handleSelectOption, selectedIdx]);

  if (finished) {
    const correctCount = answers.filter((a) => a.isCorrect).length;
    const pct = Math.round((correctCount / Math.max(1, totalQuestions)) * 100);
    const passed = pct >= quiz.pass_threshold_percent;
    const requiredCorrect = Math.ceil(
      (quiz.pass_threshold_percent / 100) * totalQuestions
    );
    const missed = answers.filter((a) => !a.isCorrect);

    const radius = 44;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (pct / 100) * circumference;

    return (
      <div className="slovo-fade-up space-y-5">
        <div
          className={`rounded-3xl border bg-[#0D0D0D] p-6 text-center sm:p-8 ${
            passed ? 'border-[#10B981]/60' : 'border-[#F59E0B]/60'
          }`}
        >
          <p
            className={`text-xs font-extrabold uppercase tracking-wide ${
              passed ? 'text-[#34D399]' : 'text-[#F59E0B]'
            }`}
          >
            {passed ? 'Mastery Quiz Passed ✓' : 'Almost There — Try Again'}
          </p>

          <h1 className="mt-2 font-display text-2xl font-extrabold text-[#FFFFFF] sm:text-3xl">
            {unitId}: {formatScriptCopy(unitTitle, scriptMode)}
          </h1>

          {/* Graphical Circular Score Ring */}
          <div className="mx-auto mt-5 flex h-28 w-28 items-center justify-center relative">
            <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="#161616"
                stroke="#262626"
                strokeWidth="7"
              />
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke={passed ? '#10B981' : '#F59E0B'}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className={`font-display text-2xl font-extrabold tabular-nums ${
                  passed ? 'text-[#34D399]' : 'text-[#F59E0B]'
                }`}
              >
                {pct}%
              </span>
              <span className="text-xs font-semibold text-[#B3B3B3] tabular-nums">
                {correctCount}/{totalQuestions}
              </span>
            </div>
          </div>

          <p className="mx-auto mt-4 max-w-md text-sm text-[#D4D4D4]">
            {passed
              ? nextUnit
                ? `Excellent work! ${nextUnit.unit_id} (${formatScriptCopy(nextUnit.title, scriptMode)}) is now unlocked.`
                : 'Excellent work! You have mastered this unit.'
              : `You scored ${pct}% (${correctCount}/${totalQuestions}). Score at least ${quiz.pass_threshold_percent}% (${requiredCorrect}/${totalQuestions}) to pass ${unitId}${nextUnit ? ` and unlock ${nextUnit.unit_id}` : ''}.`}
          </p>

          {isGuest && passed && (
            <div className="mt-4 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#F59E0B]">
              Passed in Guest mode —{' '}
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="font-bold underline hover:text-[#FFFFFF]"
              >
                log in or sign up
              </button>{' '}
              to save your unlocked chapters across devices.
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            {passed ? (
              <>
                {nextUnit && onOpenNextUnit ? (
                  <button
                    type="button"
                    onClick={() => onOpenNextUnit(nextUnit.unit_id)}
                    className="slovo-tactile min-h-[54px] flex-1 rounded-2xl border-b-[#B45309] bg-[#F59E0B] px-5 font-display text-base font-extrabold text-[#000000] hover:bg-[#FBBF24]"
                  >
                    Continue to {nextUnit.unit_id} →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onExit}
                    className="slovo-tactile min-h-[54px] flex-1 rounded-2xl border-b-[#B45309] bg-[#F59E0B] px-5 font-display text-base font-extrabold text-[#000000] hover:bg-[#FBBF24]"
                  >
                    Back to Today
                  </button>
                )}
                <button
                  type="button"
                  onClick={onExit}
                  className="min-h-[52px] rounded-2xl border border-[#262626] bg-[#161616] px-5 text-sm font-semibold text-[#FFFFFF] hover:border-[#404040]"
                >
                  Back to Today
                </button>
                <button
                  type="button"
                  onClick={handleRetake}
                  className="min-h-[52px] rounded-2xl border border-[#262626] bg-[#161616] px-5 text-sm font-semibold text-[#B3B3B3] hover:border-[#404040] hover:text-[#FFFFFF]"
                >
                  Retake Quiz
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleRetake}
                  className="slovo-tactile min-h-[54px] flex-1 rounded-2xl border-b-[#B45309] bg-[#F59E0B] px-5 font-display text-base font-extrabold text-[#000000] hover:bg-[#FBBF24]"
                >
                  Retake Mastery Quiz →
                </button>
                <button
                  type="button"
                  onClick={onReviewLesson}
                  className="min-h-[52px] rounded-2xl border border-[#262626] bg-[#161616] px-5 text-sm font-semibold text-[#FFFFFF] hover:border-[#404040]"
                >
                  Review Lesson
                </button>
              </>
            )}
          </div>
        </div>

        {/* Review Missed Questions */}
        {missed.length > 0 && (
          <section
            aria-label="Review missed questions"
            className="rounded-2xl border border-[#262626] bg-[#0D0D0D] p-5 space-y-3"
          >
            <h2 className="font-display text-base font-extrabold text-[#FFFFFF]">
              Review Missed Questions ({missed.length})
            </h2>
            <ul className="space-y-3">
              {missed.map((rec) => {
                const correctOpt = rec.options[rec.correctIndex];
                const chosenOpt = rec.options[rec.chosenIndex];
                return (
                  <li
                    key={rec.question.id}
                    className="rounded-xl border border-[#262626] bg-[#000000] p-4 space-y-2 text-xs"
                  >
                    <p className="font-semibold text-[#FFFFFF]">
                      {formatScriptCopy(rec.question.prompt, scriptMode)}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="text-[#FCA5A5]">
                        Your answer: {getOptionPlainText(chosenOpt, scriptMode)}
                      </span>
                      <span className="font-semibold text-[#34D399]">
                        Correct: {getOptionPlainText(correctOpt, scriptMode)}
                      </span>
                    </div>
                    <p className="text-[#B3B3B3]">
                      {formatScriptCopy(rec.question.explanation, scriptMode)}
                    </p>
                    {rec.question.audio_key && (
                      <button
                        type="button"
                        onClick={() =>
                          void playItemAudio(
                            rec.question.audio_key!,
                            'slow',
                            rec.question.audio_fallback_cyrillic ?? ''
                          )
                        }
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#262626] bg-[#161616] px-3 text-xs font-semibold text-[#F59E0B] hover:border-[#F59E0B]"
                      >
                        <span aria-hidden="true">🔊</span>
                        <span>Hear slow 0.7x</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    );
  }

  if (!current) return null;

  const { question, options, correctIndex } = current;
  const isAnswered = selectedIdx !== null;
  const isCurrentCorrect = selectedIdx === correctIndex;
  const correctSoFar = answers.filter((a) => a.isCorrect).length;
  const showStimulus = Boolean(question.stimulus_cyrillic);
  const stimulusIsLiteralCyrillic =
    question.stimulus_cyrillic === question.stimulus_latin;

  return (
    <div className="space-y-5">
      {/* Quiz Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262626] pb-3 text-xs">
        <span className="font-extrabold uppercase tracking-wide text-[#F59E0B]">
          Unit Mastery Quiz · Q{qIdx + 1} / {totalQuestions}
        </span>
        <span className="font-semibold text-[#B3B3B3] tabular-nums">
          Score: {correctSoFar}/{answers.length} · Pass {quiz.pass_threshold_percent}%
        </span>
      </div>

      {/* Question Prompt + Optional Stimulus / Audio */}
      <div className="space-y-3 text-center">
        <h2 className="font-display text-xl font-extrabold leading-snug text-[#FFFFFF] sm:text-2xl">
          {formatScriptCopy(question.prompt, scriptMode)}
        </h2>

        {showStimulus && (
          <div className="mx-auto inline-block rounded-2xl border border-[#262626] bg-[#000000] px-6 py-4">
            {stimulusIsLiteralCyrillic ? (
              <p className="font-display text-3xl font-extrabold tracking-tight text-[#F59E0B] sm:text-4xl">
                {question.stimulus_cyrillic}
              </p>
            ) : (
              <>
                {(scriptMode === 'cyrillic' || scriptMode === 'dual') && (
                  <p className="font-display text-3xl font-extrabold tracking-tight text-[#FFFFFF] sm:text-4xl">
                    {question.stimulus_cyrillic}
                  </p>
                )}
                {(scriptMode === 'latin' || scriptMode === 'dual') && (
                  <p
                    className={
                      scriptMode === 'dual'
                        ? 'mt-1 font-display text-lg font-semibold text-[#B3B3B3]'
                        : 'font-display text-3xl font-extrabold tracking-tight text-[#FFFFFF] sm:text-4xl'
                    }
                  >
                    {question.stimulus_latin}
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {question.audio_key && (
          <div className="pt-1">
            <AudioBar
              audioKey={question.audio_key}
              fallbackText={question.audio_fallback_cyrillic ?? ''}
              autoPlay={
                question.kind === 'audio_to_serbian' ||
                question.kind === 'minimal_pair'
              }
              defaultSpeed={defaultSpeed}
            />
          </div>
        )}
      </div>

      {/* 4 Multiple-Choice Options (A-D / 1-4) */}
      <div
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        role="group"
        aria-label="Multiple choice quiz options"
      >
        {options.map((opt, idx) => {
          const isChosen = selectedIdx === idx;
          const isRight = idx === correctIndex;

          let cardClass =
            'border-[#262626] bg-[#161616] text-[#FFFFFF] hover:border-[#F59E0B] hover:bg-[#1E1E1E]';
          if (isAnswered && isRight) {
            cardClass = 'border-[#10B981] bg-[#10B981]/15 text-[#FFFFFF]';
          } else if (isAnswered && isChosen && !isRight) {
            cardClass = 'border-[#EF4444] bg-[#EF4444]/15 text-[#FCA5A5]';
          } else if (isAnswered) {
            cardClass = 'border-[#1E1E1E] bg-[#0A0A0A] text-[#8A8A8A] opacity-60';
          }

          return (
            <button
              key={`${question.id}-opt-${idx}`}
              type="button"
              onClick={() => handleSelectOption(idx)}
              disabled={isAnswered}
              className={`flex min-h-[58px] items-center gap-3.5 rounded-2xl border px-4 py-3 text-left transition-all active:scale-[0.985] disabled:cursor-default ${cardClass}`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold ${
                  isAnswered && isRight
                    ? 'border-[#10B981] bg-[#10B981] text-[#000000]'
                    : isAnswered && isChosen && !isRight
                      ? 'border-[#EF4444] bg-[#EF4444]/20 text-[#FCA5A5]'
                      : 'border-[#333333] bg-[#000000] text-[#B3B3B3]'
                }`}
              >
                {idx + 1}
              </span>
              <div className="min-w-0 flex-1">
                {renderOptionLabel(opt, scriptMode)}
              </div>
            </button>
          );
        })}
      </div>

      {/* Feedback Banner + Next CTA */}
      {isAnswered && (
        <div className="scroll-mb-40 space-y-3.5">
          <div
            role="status"
            className={`slovo-fade-up rounded-2xl border px-4 py-3.5 text-left text-xs leading-relaxed ${
              isCurrentCorrect
                ? 'border-[#10B981]/50 bg-[#10B981]/10 text-[#D1FAE5]'
                : 'border-[#EF4444]/50 bg-[#EF4444]/10 text-[#FEE2E2]'
            }`}
          >
            <p
              className={`font-bold ${
                isCurrentCorrect ? 'text-[#34D399]' : 'text-[#FCA5A5]'
              }`}
            >
              {isCurrentCorrect
                ? 'Correct!'
                : `Not quite — correct answer: ${getOptionPlainText(options[correctIndex], scriptMode)}`}
            </p>
            <p className="mt-1 text-[#FFFFFF]">
              {formatScriptCopy(question.explanation, scriptMode)}
            </p>
          </div>

          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#262626] bg-[#000000] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-12px_24px_rgba(0,0,0,0.95)] sm:static sm:inset-auto sm:border-t-0 sm:bg-transparent sm:p-0 sm:shadow-none">
            <button
              type="button"
              onClick={handleAdvance}
              className="slovo-tactile min-h-[54px] w-full rounded-2xl border-b-[#B45309] bg-[#F59E0B] font-display text-base font-extrabold text-[#000000] hover:bg-[#FBBF24]"
            >
              {qIdx + 1 >= totalQuestions
                ? 'See Quiz Results →'
                : 'Next Question →'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
