import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  DrillType,
  LessonItem,
  LetterPracticeWord,
  LetterSpec,
  ScriptMode,
  UnitData,
} from '../types/curriculum';
import { loadUnitData } from '../data/curriculumLoader';
import { playItemAudio, stopCurrentAudio, type AudioSpeed } from '../lib/audioPlayer';
import { AudioBar } from '../components/AudioBar';
import { SpeakDrill } from '../components/SpeakDrill';
import { FillBlankDrill } from '../components/FillBlankDrill';
import { SoundTrapQuiz } from '../components/SoundTrapQuiz';

interface LessonRunnerProps {
  unitId: string;
  initialItemIndex?: number;
  scriptMode: ScriptMode;
  isGuest: boolean;
  onCheckpoint: (unitId: string, itemIndex: number) => void;
  onDrillPass: (itemId: string, xpEarned: number) => void;
  onDrillMiss: (unitId: string, itemId: string) => void;
  onUnitComplete: (unitId: string, accuracyPercent: number) => void;
  onExit: () => void;
  onOpenKeyboardModal: () => void;
  onOpenAuthModal: () => void;
}

interface DrillStep {
  item: LessonItem;
  drill: DrillType;
  itemIndex: number;
  letterWord?: LetterPracticeWord;
  exampleIndex?: number;
  exampleCount?: number;
}

const CATEGORY_META: Record<
  LetterSpec['category'],
  { label: string; tileClass: string; badgeClass: string }
> = {
  vowel: {
    label: 'Pure vowel',
    tileClass: 'border-[#D4714A]/55 bg-[#D4714A]/12 text-[#F3EFEA] hover:border-[#D4714A]',
    badgeClass: 'border-[#D4714A]/40 bg-[#D4714A]/12 text-[#E59272]',
  },
  false_friend: {
    label: 'False friend',
    tileClass: 'border-[#D9A14A]/50 bg-[#D9A14A]/10 text-[#F3EFEA] hover:border-[#D9A14A]',
    badgeClass: 'border-[#D9A14A]/40 bg-[#D9A14A]/10 text-[#E8C078]',
  },
  shared: {
    label: 'Shared shape',
    tileClass: 'border-[#26221E] bg-[#0B0A09] text-[#F3EFEA] hover:border-[#D4714A]/70',
    badgeClass: 'border-[#26221E] bg-[#0B0A09] text-[#A89F94]',
  },
  digraph: {
    label: 'Serbian digraph',
    tileClass: 'border-[#6FB587]/40 bg-[#6FB587]/8 text-[#F3EFEA] hover:border-[#6FB587]',
    badgeClass: 'border-[#6FB587]/40 bg-[#6FB587]/10 text-[#88C79D]',
  },
  unique: {
    label: 'Unique letter',
    tileClass: 'border-[#26221E] bg-[#0B0A09] text-[#F3EFEA] hover:border-[#D4714A]/70',
    badgeClass: 'border-[#26221E] bg-[#0B0A09] text-[#A89F94]',
  },
};

function renderHighlightedWord(word: string, target?: string) {
  if (!target) return word;
  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = word.split(regex);
  return parts.map((part, idx) =>
    part.toLowerCase() === target.toLowerCase() ? (
      <span key={idx} className="text-[#D4714A]">
        {part}
      </span>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

function LetterWordCards({
  examples,
  scriptMode,
}: {
  examples: LetterPracticeWord[];
  scriptMode: ScriptMode;
}) {
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const playWord = useCallback(async (word: LetterPracticeWord, speed: AudioSpeed) => {
    const tag = `${word.audio_key}:${speed}`;
    setActiveKey(tag);
    await playItemAudio(word.audio_key, speed, word.cyrillic);
    setActiveKey((curr) => (curr === tag ? null : curr));
  }, []);

  useEffect(() => {
    if (!examples[0]) return;
    const timer = window.setTimeout(() => {
      void playWord(examples[0], 'normal');
    }, 140);
    return () => window.clearTimeout(timer);
  }, [examples, playWord]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey || !examples[0]) return;
      const k = e.key.toLowerCase();
      if (k === 'r') {
        e.preventDefault();
        void playWord(examples[0], 'normal');
      } else if (k === 's') {
        e.preventDefault();
        void playWord(examples[0], 'slow');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [examples, playWord]);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {examples.map((ex, idx) => {
        const normalActive = activeKey === `${ex.audio_key}:normal`;
        const slowActive = activeKey === `${ex.audio_key}:slow`;
        return (
          <div
            key={ex.audio_key}
            className="flex flex-col justify-between rounded-2xl border border-[#26221E] bg-[#0B0A09] p-4 text-left"
          >
            <div>
              <div className="flex items-center justify-between text-[11px] text-[#736B62]">
                <span className="font-mono">Word {idx + 1}</span>
                <span>{ex.voice === 'male' ? 'Brian' : 'Alice'}</span>
              </div>

              {(scriptMode === 'cyrillic' || scriptMode === 'dual') && (
                <p className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#F3EFEA]">
                  {renderHighlightedWord(ex.cyrillic, ex.highlight_cyrillic)}
                </p>
              )}
              {(scriptMode === 'latin' || scriptMode === 'dual') && (
                <p
                  className={
                    scriptMode === 'dual'
                      ? 'font-serif text-lg text-[#A89F94]'
                      : 'mt-2 font-serif text-3xl font-semibold tracking-tight text-[#F3EFEA]'
                  }
                >
                  {renderHighlightedWord(ex.latin, ex.highlight_latin)}
                </p>
              )}

              <p className="mt-1.5 text-sm text-[#E5DFD7]">{ex.english}</p>
              {ex.ipa_hint && (
                <p className="font-mono text-[11px] text-[#736B62]">{ex.ipa_hint}</p>
              )}
            </div>

            <div className="mt-3.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void playWord(ex, 'normal')}
                className={`flex-1 rounded-xl border px-3 py-2 text-xs font-medium transition-all active:scale-[0.985] ${
                  normalActive
                    ? 'border-[#D4714A] bg-[#D4714A] text-[#0B0A09]'
                    : 'border-[#26221E] bg-[#141210] text-[#F3EFEA] hover:border-[#3D362F]'
                }`}
              >
                {normalActive ? 'Playing...' : 'Play 1.0x'}
              </button>
              <button
                type="button"
                onClick={() => void playWord(ex, 'slow')}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition-all active:scale-[0.985] ${
                  slowActive
                    ? 'border-[#D4714A] bg-[#D4714A] text-[#0B0A09]'
                    : 'border-[#26221E] bg-[#141210] text-[#A89F94] hover:border-[#3D362F] hover:text-[#F3EFEA]'
                }`}
              >
                {slowActive ? 'Playing...' : 'Slow 0.78x'}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function LessonRunner({
  unitId,
  initialItemIndex = 0,
  scriptMode,
  isGuest,
  onCheckpoint,
  onDrillPass,
  onDrillMiss,
  onUnitComplete,
  onExit,
  onOpenKeyboardModal,
  onOpenAuthModal,
}: LessonRunnerProps) {
  const [unit, setUnit] = useState<UnitData | null>(null);
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState<'briefing' | 'drills' | 'summary'>('briefing');
  const [stepIdx, setStepIdx] = useState(0);
  const [cleanSteps, setCleanSteps] = useState(0);
  const [missedSteps, setMissedSteps] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setPhase('briefing');
    setStepIdx(0);
    setCleanSteps(0);
    setMissedSteps(0);
    setSessionXp(0);

    loadUnitData(unitId).then((data) => {
      if (!active) return;
      setUnit(data);
      setLoading(false);
    });

    return () => {
      active = false;
      stopCurrentAudio();
    };
  }, [unitId]);

  const isAlphabetUnit = useMemo(
    () => Boolean(unit?.items.some((item) => Boolean(item.letter))),
    [unit]
  );

  const totalExampleWords = useMemo(() => {
    if (!unit) return 0;
    return unit.items.reduce(
      (sum, item) => sum + (item.letter?.examples.length ?? 0),
      0
    );
  }, [unit]);

  const steps: DrillStep[] = useMemo(() => {
    if (!unit) return [];
    const list: DrillStep[] = [];
    unit.items.forEach((item, itemIndex) => {
      for (const drill of item.drills) {
        if (drill === 'fill_blank' && !item.fill_blank) continue;
        if (drill === 'sound_trap' && !item.sound_trap) continue;
        if (drill === 'speak' && item.letter && item.letter.examples.length > 0) {
          item.letter.examples.forEach((example, exampleIndex) => {
            list.push({
              item,
              drill,
              itemIndex,
              letterWord: example,
              exampleIndex,
              exampleCount: item.letter!.examples.length,
            });
          });
          continue;
        }
        list.push({ item, drill, itemIndex });
      }
    });
    return list;
  }, [unit]);

  const resumeStepIndex = useMemo(() => {
    if (!initialItemIndex || initialItemIndex <= 0) return 0;
    const found = steps.findIndex((s) => s.itemIndex === initialItemIndex);
    return found >= 0 ? found : 0;
  }, [steps, initialItemIndex]);

  const currentStep = steps[stepIdx] ?? null;

  const startAtItem = useCallback(
    (targetItemIndex: number) => {
      const found = steps.findIndex((s) => s.itemIndex === targetItemIndex);
      const targetStep = found >= 0 ? found : 0;
      setStepIdx(targetStep);
      setPhase('drills');
      onCheckpoint(unitId, steps[targetStep]?.itemIndex ?? 0);
    },
    [onCheckpoint, steps, unitId]
  );

  const startDrills = useCallback(
    (fromResume = false) => {
      const targetStep = fromResume ? resumeStepIndex : 0;
      setStepIdx(targetStep);
      setPhase('drills');
      const targetItemIdx = steps[targetStep]?.itemIndex ?? 0;
      onCheckpoint(unitId, targetItemIdx);
    },
    [onCheckpoint, resumeStepIndex, steps, unitId]
  );

  const advanceStep = useCallback(
    (hadMistake: boolean, xpReward: number) => {
      stopCurrentAudio();
      if (!currentStep || !unit) return;

      const nextClean = hadMistake ? cleanSteps : cleanSteps + 1;
      const nextMissed = hadMistake ? missedSteps + 1 : missedSteps;
      const nextXp = sessionXp + xpReward;

      setCleanSteps(nextClean);
      setMissedSteps(nextMissed);
      setSessionXp(nextXp);

      if (xpReward > 0) {
        onDrillPass(currentStep.item.id, xpReward);
      }

      if (stepIdx + 1 >= steps.length) {
        const total = Math.max(1, nextClean + nextMissed);
        const accuracy = Math.round((nextClean / total) * 100);
        onUnitComplete(unit.unit_id, accuracy);
        setPhase('summary');
      } else {
        const nextIdx = stepIdx + 1;
        setStepIdx(nextIdx);
        const nextItemIndex = steps[nextIdx]?.itemIndex ?? currentStep.itemIndex;
        if (nextItemIndex !== currentStep.itemIndex) {
          onCheckpoint(unit.unit_id, nextItemIndex);
        }
      }
    },
    [
      cleanSteps,
      currentStep,
      missedSteps,
      onCheckpoint,
      onDrillPass,
      onUnitComplete,
      sessionXp,
      stepIdx,
      steps,
      unit,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      if (phase === 'briefing' && unit) {
        e.preventDefault();
        startDrills(resumeStepIndex > 0);
      } else if (phase === 'drills' && currentStep?.drill === 'study') {
        e.preventDefault();
        advanceStep(false, 5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, unit, currentStep, advanceStep, startDrills, resumeStepIndex]);

  if (loading) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center text-sm text-[#A89F94]">
        Loading {unitId}...
      </main>
    );
  }

  if (!unit) {
    return (
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-16 text-center">
        <p className="text-sm text-[#A89F94]">Unit {unitId} is not available yet.</p>
        <button
          type="button"
          onClick={onExit}
          className="rounded-xl bg-[#F3EFEA] px-5 py-2.5 text-sm font-semibold text-[#0B0A09]"
        >
          Back to curriculum
        </button>
      </main>
    );
  }

  if (phase === 'briefing') {
    const canResume = resumeStepIndex > 0;
    return (
      <main className="slovo-fade-up mx-auto max-w-2xl space-y-4 px-4 py-8">
        {isGuest && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#D9A14A]/35 bg-[#D9A14A]/10 px-4 py-2.5 text-xs text-[#E8C078]">
            <span>Guest session: progress in this unit will not be saved.</span>
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="shrink-0 font-semibold underline hover:text-[#F3EFEA]"
            >
              Log In
            </button>
          </div>
        )}

        <div className="rounded-2xl border border-[#26221E] bg-[#141210] p-6 sm:p-8">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-md border border-[#26221E] bg-[#0B0A09] px-2.5 py-1 font-mono text-xs font-medium text-[#D4714A]">
              {unit.unit_id}
            </span>
            <span className="text-xs text-[#A89F94]">
              {isAlphabetUnit
                ? `${unit.items.length} letters, ${totalExampleWords} words, ${steps.length} drills`
                : `${unit.items.length} words, ${steps.length} drills`}
            </span>
          </div>

          <h1 className="mt-4 font-serif text-2xl font-semibold tracking-tight text-[#F3EFEA] sm:text-[28px]">
            {unit.title}
          </h1>

          <div className="mt-6 space-y-2.5">
            <p className="text-xs font-medium text-[#A89F94]">
              What you will practice
            </p>
            <ul className="space-y-2">
              {unit.grammar_points.map((point, idx) => (
                <li
                  key={point}
                  className="flex gap-3 rounded-xl border border-[#26221E] bg-[#0B0A09] px-3.5 py-3 text-xs leading-relaxed text-[#E5DFD7]"
                >
                  <span className="font-mono text-[11px] font-medium text-[#D4714A]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          {isAlphabetUnit && (
            <div className="mt-6 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A89F94]">
                <span className="font-medium">
                  Full Azbuka ({unit.items.length} letters) — tap any letter to jump in
                </span>
                <span className="flex flex-wrap items-center gap-3 text-[11px] text-[#736B62]">
                  <span className="text-[#E59272]">Vowels</span>
                  <span className="text-[#E8C078]">False friends</span>
                  <span className="text-[#88C79D]">Digraphs</span>
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 md:grid-cols-10">
                {unit.items.map((item, idx) => {
                  const letter = item.letter;
                  if (!letter) return null;
                  const meta = CATEGORY_META[letter.category];
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => startAtItem(idx)}
                      title={`${letter.upper_cyrillic} / ${letter.upper_latin} (${letter.sound_ipa}) — ${letter.english_cue}`}
                      className={`flex flex-col items-center justify-center rounded-xl border py-2 transition-all active:scale-[0.96] ${meta.tileClass}`}
                    >
                      <span className="font-serif text-lg font-semibold leading-none">
                        {scriptMode === 'latin'
                          ? letter.upper_latin
                          : letter.upper_cyrillic}
                      </span>
                      <span className="mt-1 font-mono text-[10px] opacity-65">
                        {scriptMode === 'latin'
                          ? letter.upper_cyrillic
                          : letter.upper_latin}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            {canResume ? (
              <>
                <button
                  type="button"
                  onClick={() => startDrills(true)}
                  className="flex-1 rounded-xl bg-[#F3EFEA] py-3.5 text-sm font-semibold text-[#0B0A09] transition-all active:scale-[0.985] hover:bg-white"
                >
                  Resume at item {initialItemIndex + 1}{' '}
                  <span className="ml-1 text-xs opacity-60">(Enter)</span>
                </button>
                <button
                  type="button"
                  onClick={() => startDrills(false)}
                  className="rounded-xl border border-[#26221E] bg-[#0B0A09] px-5 py-3.5 text-sm font-medium text-[#F3EFEA] transition-colors hover:border-[#3D362F]"
                >
                  Restart
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => startDrills(false)}
                className="flex-1 rounded-xl bg-[#F3EFEA] py-3.5 text-sm font-semibold text-[#0B0A09] transition-all active:scale-[0.985] hover:bg-white"
              >
                Start lesson <span className="ml-1 text-xs opacity-60">(Enter)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onExit}
              className="rounded-xl border border-[#26221E] bg-[#0B0A09] px-5 py-3.5 text-sm font-medium text-[#A89F94] transition-colors hover:text-[#F3EFEA]"
            >
              Back
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (phase === 'summary') {
    const total = Math.max(1, cleanSteps + missedSteps);
    const accuracy = Math.round((cleanSteps / total) * 100);

    return (
      <main className="slovo-fade-up mx-auto max-w-2xl px-4 py-8">
        <div className="rounded-2xl border border-[#6FB587]/45 bg-[#141210] p-6 text-center sm:p-8">
          <p className="text-xs font-medium text-[#6FB587]">Unit completed</p>
          <h1 className="mt-2 font-serif text-2xl font-semibold text-[#F3EFEA]">
            {unit.unit_id}: {unit.title}
          </h1>

          {isGuest && (
            <div className="mt-4 rounded-xl border border-[#D9A14A]/35 bg-[#D9A14A]/10 p-3 text-xs text-[#E8C078]">
              Completed in Guest mode, so this result is not saved.{' '}
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="font-semibold underline hover:text-[#F3EFEA]"
              >
                Log in or sign up
              </button>{' '}
              to keep progress across devices.
            </div>
          )}

          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-[#26221E] bg-[#0B0A09] p-4">
              <p className="text-[11px] font-medium text-[#736B62]">Accuracy</p>
              <p className="mt-1 text-2xl font-bold text-[#6FB587]">{accuracy}%</p>
            </div>
            <div className="rounded-xl border border-[#26221E] bg-[#0B0A09] p-4">
              <p className="text-[11px] font-medium text-[#736B62]">XP earned</p>
              <p className="mt-1 text-2xl font-bold text-[#F3EFEA]">
                +{sessionXp + 50}
              </p>
            </div>
            <div className="rounded-xl border border-[#26221E] bg-[#0B0A09] p-4">
              <p className="text-[11px] font-medium text-[#736B62]">
                {isAlphabetUnit ? 'Letters' : 'Words'}
              </p>
              <p className="mt-1 text-2xl font-bold text-[#F3EFEA]">
                {unit.items.length}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={onExit}
              className="flex-1 rounded-xl bg-[#F3EFEA] py-3.5 text-sm font-semibold text-[#0B0A09] transition-all active:scale-[0.985] hover:bg-white"
            >
              Back to curriculum
            </button>
            <button
              type="button"
              onClick={() => {
                setCleanSteps(0);
                setMissedSteps(0);
                setSessionXp(0);
                startDrills(false);
              }}
              className="rounded-xl border border-[#26221E] bg-[#0B0A09] px-5 py-3.5 text-sm font-medium text-[#F3EFEA] transition-colors hover:border-[#3D362F]"
            >
              Practice again
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (!currentStep) return null;

  const progressPct = Math.round(((stepIdx + 1) / steps.length) * 100);

  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[#A89F94]">
          <span className="font-mono">
            {unit.unit_id} — {isAlphabetUnit ? 'letter' : 'item'}{' '}
            {currentStep.itemIndex + 1} of {unit.items.length}
          </span>
          <span>
            Step {stepIdx + 1} of {steps.length}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#26221E]">
          <div
            className="h-full rounded-full bg-[#D4714A] transition-all duration-300 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      <div
        key={`${currentStep.item.id}-${currentStep.drill}-${stepIdx}`}
        className="slovo-fade-up rounded-2xl border border-[#26221E] bg-[#141210] p-5 sm:p-7"
      >
        {currentStep.drill === 'study' && currentStep.item.letter && (() => {
          const letter = currentStep.item.letter;
          const meta = CATEGORY_META[letter.category];
          return (
            <div className="space-y-6 text-center">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="font-mono text-xs text-[#A89F94]">
                  Letter {letter.index} of {letter.total}
                </span>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                >
                  {meta.label}
                </span>
              </div>

              <div className="space-y-2">
                {(scriptMode === 'cyrillic' || scriptMode === 'dual') && (
                  <h2 className="font-serif text-6xl font-semibold tracking-tight text-[#F3EFEA] sm:text-7xl">
                    {letter.upper_cyrillic}{' '}
                    <span className="text-[#A89F94]">{letter.lower_cyrillic}</span>
                  </h2>
                )}
                {(scriptMode === 'latin' || scriptMode === 'dual') && (
                  <p
                    className={
                      scriptMode === 'dual'
                        ? 'font-serif text-2xl text-[#A89F94]'
                        : 'font-serif text-6xl font-semibold tracking-tight text-[#F3EFEA] sm:text-7xl'
                    }
                  >
                    {letter.upper_latin}{' '}
                    <span className="text-[#736B62]">{letter.lower_latin}</span>
                  </p>
                )}
                <p className="pt-1 text-sm text-[#E5DFD7]">
                  <span className="mr-2 font-mono text-xs text-[#D4714A]">
                    {letter.sound_ipa}
                  </span>
                  {letter.english_cue}
                </p>
              </div>

              {currentStep.item.note && (
                <p className="mx-auto max-w-lg rounded-xl border border-[#26221E] bg-[#0B0A09] px-4 py-3 text-xs leading-relaxed text-[#A89F94]">
                  {currentStep.item.note}
                </p>
              )}

              <div className="space-y-2.5 text-left">
                <p className="text-center text-xs font-medium text-[#A89F94]">
                  Listen to both practice words, then pronounce each one
                </p>
                <LetterWordCards
                  examples={letter.examples}
                  scriptMode={scriptMode}
                />
              </div>

              <button
                type="button"
                onClick={() => advanceStep(false, 5)}
                className="w-full rounded-xl bg-[#F3EFEA] py-3.5 text-sm font-semibold text-[#0B0A09] transition-all active:scale-[0.985] hover:bg-white"
              >
                Practice speaking both words{' '}
                <span className="ml-1 text-xs opacity-60">(Enter)</span>
              </button>
            </div>
          );
        })()}

        {currentStep.drill === 'study' && !currentStep.item.letter && (
          <div className="space-y-6 text-center">
            <p className="text-xs font-medium text-[#D4714A]">Listen &amp; anchor</p>

            <div className="space-y-2">
              {(scriptMode === 'cyrillic' || scriptMode === 'dual') && (
                <h2 className="font-serif text-4xl font-semibold tracking-tight text-[#F3EFEA]">
                  {currentStep.item.text.cyrillic}
                </h2>
              )}
              {(scriptMode === 'latin' || scriptMode === 'dual') && (
                <p
                  className={
                    scriptMode === 'dual'
                      ? 'font-serif text-2xl text-[#A89F94]'
                      : 'font-serif text-4xl font-semibold tracking-tight text-[#F3EFEA]'
                  }
                >
                  {currentStep.item.text.latin}
                </p>
              )}
              <p className="pt-1 text-base text-[#E5DFD7]">
                {currentStep.item.text.english}
              </p>
              {currentStep.item.text.ipa_hint && (
                <p className="font-mono text-xs text-[#736B62]">
                  {currentStep.item.text.ipa_hint}
                </p>
              )}
            </div>

            <AudioBar
              audioKey={currentStep.item.audio_key}
              fallbackText={
                currentStep.item.speak_target?.cyrillic ??
                currentStep.item.text.cyrillic
              }
              autoPlay
              voice={currentStep.item.voice}
            />

            {currentStep.item.note && (
              <p className="mx-auto max-w-lg rounded-xl border border-[#26221E] bg-[#0B0A09] px-4 py-3 text-xs leading-relaxed text-[#A89F94]">
                {currentStep.item.note}
              </p>
            )}

            <button
              type="button"
              onClick={() => advanceStep(false, 5)}
              className="w-full rounded-xl bg-[#F3EFEA] py-3.5 text-sm font-semibold text-[#0B0A09] transition-all active:scale-[0.985] hover:bg-white"
            >
              Continue <span className="ml-1 text-xs opacity-60">(Enter)</span>
            </button>
          </div>
        )}

        {currentStep.drill === 'sound_trap' && (
          <SoundTrapQuiz
            item={currentStep.item}
            scriptMode={scriptMode}
            onPass={(hadMistake) => advanceStep(hadMistake, 10)}
            onMiss={() => onDrillMiss(unit.unit_id, currentStep.item.id)}
          />
        )}

        {currentStep.drill === 'speak' && (() => {
          const lw = currentStep.letterWord;
          const letter = currentStep.item.letter;
          const speakItem: LessonItem =
            lw && letter
              ? {
                  ...currentStep.item,
                  id: `${currentStep.item.id}-ex${(currentStep.exampleIndex ?? 0) + 1}`,
                  audio_key: lw.audio_key,
                  voice: lw.voice,
                  text: {
                    cyrillic: lw.cyrillic,
                    latin: lw.latin,
                    english: lw.english,
                    ipa_hint: lw.ipa_hint,
                  },
                  speak_target: {
                    cyrillic: lw.cyrillic,
                    latin: lw.latin,
                    english: lw.english,
                  },
                  note: `Letter ${letter.upper_cyrillic}/${letter.upper_latin} (${letter.sound_ipa}, ${letter.english_cue}) — ${currentStep.item.note ?? ''}`.trim(),
                }
              : currentStep.item;

          const badgeLabel =
            lw && letter
              ? `Letter ${letter.upper_cyrillic}/${letter.upper_latin} — word ${(currentStep.exampleIndex ?? 0) + 1} of ${currentStep.exampleCount ?? letter.examples.length}: score 85%+`
              : undefined;

          return (
            <SpeakDrill
              item={speakItem}
              scriptMode={scriptMode}
              badgeLabel={badgeLabel}
              onPass={(hadMistake) => advanceStep(hadMistake, 15)}
              onMiss={() => onDrillMiss(unit.unit_id, currentStep.item.id)}
            />
          );
        })()}

        {currentStep.drill === 'fill_blank' && (
          <FillBlankDrill
            item={currentStep.item}
            scriptMode={scriptMode}
            onPass={(hadMistake) => advanceStep(hadMistake, 15)}
            onMiss={() => onDrillMiss(unit.unit_id, currentStep.item.id)}
            onOpenKeyboardModal={onOpenKeyboardModal}
          />
        )}
      </div>

      <div className="flex items-center justify-between text-[11px] text-[#736B62]">
        <span className="flex flex-wrap items-center gap-2">
          <span>
            <kbd className="rounded border border-[#26221E] px-1 py-0.5 font-mono text-[10px]">
              R
            </kbd>{' '}
            1.0x
          </span>
          <span>
            <kbd className="rounded border border-[#26221E] px-1 py-0.5 font-mono text-[10px]">
              S
            </kbd>{' '}
            0.7x
          </span>
          <span>
            <kbd className="rounded border border-[#26221E] px-1 py-0.5 font-mono text-[10px]">
              Enter
            </kbd>{' '}
            next
          </span>
        </span>
        <button
          type="button"
          onClick={() => {
            stopCurrentAudio();
            onExit();
          }}
          className="hover:text-[#F3EFEA]"
        >
          Exit lesson
        </button>
      </div>
    </main>
  );
}
