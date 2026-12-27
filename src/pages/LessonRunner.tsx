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
import {
  playItemAudio,
  stopCurrentAudio,
  type AudioSpeed,
} from '../lib/audioPlayer';
import { formatScriptCopy } from '../lib/serbian/scriptFormat';
import { getUnitVisual, getWordVisual } from '../lib/serbian/wordVisuals';
import { AudioBar, SoundWave } from '../components/AudioBar';
import { SpeakDrill } from '../components/SpeakDrill';
import { FillBlankDrill } from '../components/FillBlankDrill';
import { SoundTrapQuiz } from '../components/SoundTrapQuiz';
import { UnitMasteryQuiz } from '../components/UnitMasteryQuiz';
import { WordImage } from '../components/WordImage';
import {
  areUnitDrillsComplete,
  type UnitLockInfo,
  type UserProgressState,
} from '../lib/storageService';

interface LessonRunnerProps {
  unitId: string;
  initialItemIndex?: number;
  autoStart?: boolean;
  scriptMode: ScriptMode;
  quietMode: boolean;
  defaultSlowAudio: boolean;
  isGuest: boolean;
  progress: UserProgressState;
  lockInfo: UnitLockInfo;
  onChangeScriptMode: (mode: ScriptMode) => void;
  onCheckpoint: (unitId: string, itemIndex: number) => void;
  onDrillPass: (itemId: string, xpEarned: number) => void;
  onDrillMiss: (unitId: string, itemId: string) => void;
  onUnitComplete: (unitId: string, accuracyPercent: number) => void;
  onOpenUnit: (unitId: string, itemIndex?: number, autoStart?: boolean) => void;
  onExit: () => void;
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

const COMPACT_SCRIPTS: Array<{ value: ScriptMode; short: string; label: string }> = [
  { value: 'cyrillic', short: 'Ћир', label: 'Ћирилица' },
  { value: 'latin', short: 'Lat', label: 'Latinica' },
  { value: 'dual', short: 'Dual', label: 'Dual' },
];

const CATEGORY_META: Record<
  LetterSpec['category'],
  { label: string; cue: string; tileClass: string; badgeClass: string; cueClass: string }
> = {
  vowel: {
    label: 'Pure vowel',
    cue: '●',
    tileClass:
      'border-[#F59E0B]/60 bg-[#F59E0B]/12 text-[#FFFFFF] hover:border-[#F59E0B]',
    badgeClass: 'border-[#F59E0B]/55 bg-[#F59E0B]/15 text-[#F59E0B]',
    cueClass: 'text-[#F59E0B]',
  },
  false_friend: {
    label: 'False friend',
    cue: '▲',
    tileClass:
      'border-dashed border-[#FB7185]/70 bg-[#FB7185]/10 text-[#FFFFFF] hover:border-[#FB7185]',
    badgeClass: 'border-dashed border-[#FB7185]/60 bg-[#FB7185]/15 text-[#FB7185]',
    cueClass: 'text-[#FB7185]',
  },
  shared: {
    label: 'Shared shape',
    cue: '',
    tileClass:
      'border-[#262626] bg-[#161616] text-[#FFFFFF] hover:border-[#F59E0B]/70',
    badgeClass: 'border-[#262626] bg-[#161616] text-[#B3B3B3]',
    cueClass: 'text-[#B3B3B3]',
  },
  digraph: {
    label: 'Serbian digraph',
    cue: '◆',
    tileClass:
      'border-[#10B981]/55 bg-[#10B981]/10 text-[#FFFFFF] hover:border-[#10B981]',
    badgeClass: 'border-[#10B981]/50 bg-[#10B981]/15 text-[#34D399]',
    cueClass: 'text-[#34D399]',
  },
  unique: {
    label: 'Unique letter',
    cue: '',
    tileClass:
      'border-[#262626] bg-[#161616] text-[#FFFFFF] hover:border-[#F59E0B]/70',
    badgeClass: 'border-[#262626] bg-[#161616] text-[#B3B3B3]',
    cueClass: 'text-[#B3B3B3]',
  },
};

function renderHighlightedWord(word: string, target?: string) {
  if (!target) return word;
  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = word.split(regex);
  return parts.map((part, idx) =>
    part.toLowerCase() === target.toLowerCase() ? (
      <span key={idx} className="text-[#F59E0B]">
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
  defaultSpeed,
}: {
  examples: LetterPracticeWord[];
  scriptMode: ScriptMode;
  defaultSpeed: AudioSpeed;
}) {
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const playWord = useCallback(
    async (word: LetterPracticeWord, speed: AudioSpeed) => {
      const tag = `${word.audio_key}:${speed}`;
      setActiveKey(tag);
      await playItemAudio(word.audio_key, speed, word.cyrillic);
      setActiveKey((curr) => (curr === tag ? null : curr));
    },
    []
  );

  useEffect(() => {
    if (!examples[0]) return;
    const timer = window.setTimeout(() => {
      void playWord(examples[0], defaultSpeed);
    }, 140);
    return () => window.clearTimeout(timer);
  }, [defaultSpeed, examples, playWord]);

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
      if (k === 'p' || k === 'r') {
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
            className="flex flex-col justify-between rounded-2xl border border-[#262626] bg-[#000000] p-4 text-left"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <WordImage
                  audioKey={ex.audio_key}
                  alt={ex.english}
                  size="sm"
                  fallback={
                    <span
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#262626] bg-[#000000] text-2xl"
                      aria-hidden="true"
                    >
                      {getWordVisual(ex.cyrillic)}
                    </span>
                  }
                />
                <span className="text-xs font-bold text-[#B3B3B3] tabular-nums">
                  {idx + 1} / {examples.length}
                </span>
              </div>

              {(scriptMode === 'cyrillic' || scriptMode === 'dual') && (
                <p className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#FFFFFF]">
                  {renderHighlightedWord(ex.cyrillic, ex.highlight_cyrillic)}
                </p>
              )}
              {(scriptMode === 'latin' || scriptMode === 'dual') && (
                <p
                  className={
                    scriptMode === 'dual'
                      ? 'font-display text-lg font-semibold text-[#B3B3B3]'
                      : 'mt-2 font-display text-3xl font-extrabold tracking-tight text-[#FFFFFF]'
                  }
                >
                  {renderHighlightedWord(ex.latin, ex.highlight_latin)}
                </p>
              )}

              <p className="mt-1 text-sm font-medium text-[#B3B3B3]">
                {ex.english}
              </p>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => void playWord(ex, 'normal')}
                aria-pressed={normalActive}
                className={`slovo-tactile flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs opacity-100 ${
                  normalActive
                    ? 'border-[#F59E0B] border-b-[#B45309] bg-[#F59E0B] font-extrabold text-[#000000] ring-2 ring-[#F59E0B]/35'
                    : 'border-[#262626] border-b-[#1A1A1A] bg-[#161616] font-bold text-[#FFFFFF] hover:border-[#F59E0B]/70'
                }`}
              >
                <SoundWave active={normalActive} />
                <span>{normalActive ? 'Playing 1.0x' : 'Play 1.0x'}</span>
              </button>
              <button
                type="button"
                onClick={() => void playWord(ex, 'slow')}
                aria-pressed={slowActive}
                aria-label={`Slow 0.7x for ${ex.cyrillic}`}
                className={`slovo-tactile flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border px-3 text-xs opacity-100 ${
                  slowActive
                    ? 'border-[#F59E0B] border-b-[#B45309] bg-[#F59E0B] font-extrabold text-[#000000] ring-2 ring-[#F59E0B]/35'
                    : 'border-[#262626] border-b-[#1A1A1A] bg-[#161616] font-bold text-[#B3B3B3] hover:border-[#F59E0B]/70 hover:text-[#FFFFFF]'
                }`}
              >
                {slowActive ? (
                  <SoundWave active />
                ) : (
                  <span aria-hidden="true">🐢</span>
                )}
                <span>{slowActive ? 'Playing 0.7x' : 'Slow 0.7x'}</span>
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
  autoStart = false,
  scriptMode,
  quietMode,
  defaultSlowAudio,
  isGuest,
  progress,
  lockInfo,
  onChangeScriptMode,
  onCheckpoint,
  onDrillPass,
  onDrillMiss,
  onUnitComplete,
  onOpenUnit,
  onExit,
  onOpenAuthModal,
}: LessonRunnerProps) {
  const [unit, setUnit] = useState<UnitData | null>(null);
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState<'briefing' | 'drills' | 'quiz' | 'summary'>(
    'briefing'
  );
  const [stepIdx, setStepIdx] = useState(0);
  const [cleanSteps, setCleanSteps] = useState(0);
  const [missedSteps, setMissedSteps] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [sessionSkipSpeak, setSessionSkipSpeak] = useState(quietMode);
  const [skipToast, setSkipToast] = useState<string | null>(null);

  useEffect(() => {
    setSessionSkipSpeak(quietMode);
  }, [quietMode]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [stepIdx, phase]);

  const defaultSpeed: AudioSpeed = defaultSlowAudio ? 'slow' : 'normal';

  const [autoStartedUnit, setAutoStartedUnit] = useState<string | null>(null);

  useEffect(() => {
    if (!skipToast) return;
    const timer = window.setTimeout(() => setSkipToast(null), 10000);
    return () => window.clearTimeout(timer);
  }, [skipToast]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setPhase('briefing');
    setStepIdx(0);
    setCleanSteps(0);
    setMissedSteps(0);
    setSessionXp(0);
    setAutoStartedUnit(null);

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

  const steps: DrillStep[] = useMemo(() => {
    if (!unit) return [];
    const list: DrillStep[] = [];
    unit.items.forEach((item, itemIndex) => {
      for (const drill of item.drills) {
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

  const drillsDoneForUnit = useMemo(() => {
    if (!unit) return false;
    return areUnitDrillsComplete(unit.unit_id, unit.items.length, progress);
  }, [progress, unit]);

  useEffect(() => {
    if (
      autoStart &&
      lockInfo.unlocked &&
      unit &&
      steps.length > 0 &&
      autoStartedUnit !== unit.unit_id
    ) {
      setAutoStartedUnit(unit.unit_id);
      setStepIdx(resumeStepIndex);
      setPhase('drills');
    }
  }, [
    autoStart,
    autoStartedUnit,
    lockInfo.unlocked,
    resumeStepIndex,
    steps.length,
    unit,
  ]);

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

  const skipSpeakingForCurrentItem = useCallback(() => {
    stopCurrentAudio();
    if (!currentStep || !unit) return;
    setSessionSkipSpeak(true);
    setSkipToast(
      'Speaking checks skipped for this lesson — tap Undo or toggle in Settings.'
    );

    // Skip all remaining consecutive speak steps so learners jump cleanly to the next drill.
    let nextIdx = stepIdx + 1;
    while (nextIdx < steps.length && steps[nextIdx]?.drill === 'speak') {
      nextIdx += 1;
    }

    if (nextIdx >= steps.length) {
      if (unit.unit_quiz && unit.unit_quiz.questions.length > 0) {
        setPhase('quiz');
      } else {
        const total = Math.max(1, cleanSteps + missedSteps);
        const accuracy = Math.round((cleanSteps / total) * 100);
        onUnitComplete(unit.unit_id, accuracy);
        setPhase('summary');
      }
    } else {
      setStepIdx(nextIdx);
      const nextItemIndex = steps[nextIdx]?.itemIndex ?? currentStep.itemIndex;
      if (nextItemIndex !== currentStep.itemIndex) {
        onCheckpoint(unit.unit_id, nextItemIndex);
      }
    }
  }, [
    cleanSteps,
    currentStep,
    missedSteps,
    onCheckpoint,
    onUnitComplete,
    stepIdx,
    steps,
    unit,
  ]);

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

      let nextIdx = stepIdx + 1;
      if (sessionSkipSpeak) {
        while (nextIdx < steps.length && steps[nextIdx]?.drill === 'speak') {
          nextIdx += 1;
        }
      }

      if (nextIdx >= steps.length) {
        if (unit.unit_quiz && unit.unit_quiz.questions.length > 0) {
          setPhase('quiz');
        } else {
          const total = Math.max(1, nextClean + nextMissed);
          const accuracy = Math.round((nextClean / total) * 100);
          onUnitComplete(unit.unit_id, accuracy);
          setPhase('summary');
        }
      } else {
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
      sessionSkipSpeak,
      sessionXp,
      stepIdx,
      steps,
      unit,
    ]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stopCurrentAudio();
        onExit();
        return;
      }
      if (e.key !== 'Enter') return;
      if (!lockInfo.unlocked) return;
      if (phase === 'briefing' && unit) {
        e.preventDefault();
        if (unit.unit_quiz && drillsDoneForUnit && !progress.completedUnits[unit.unit_id]) {
          setPhase('quiz');
        } else {
          startDrills(resumeStepIndex > 0);
        }
      } else if (phase === 'drills' && currentStep?.drill === 'study') {
        e.preventDefault();
        advanceStep(false, 5);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    advanceStep,
    currentStep,
    drillsDoneForUnit,
    lockInfo.unlocked,
    onExit,
    phase,
    progress.completedUnits,
    resumeStepIndex,
    startDrills,
    unit,
  ]);

  const [showBriefingTips, setShowBriefingTips] = useState(false);
  const [showStudyTip, setShowStudyTip] = useState(false);

  useEffect(() => {
    setShowStudyTip(false);
  }, [stepIdx]);

  const activeVisibleSteps = useMemo(
    () =>
      sessionSkipSpeak
        ? steps.filter((s) => s.drill !== 'speak')
        : steps,
    [sessionSkipSpeak, steps]
  );

  const displayStepNumber = useMemo(() => {
    if (!currentStep) return stepIdx + 1;
    if (!sessionSkipSpeak) return stepIdx + 1;
    const idx = activeVisibleSteps.indexOf(currentStep);
    return idx >= 0 ? idx + 1 : 1;
  }, [activeVisibleSteps, currentStep, sessionSkipSpeak, stepIdx]);

  const displayTotalSteps = sessionSkipSpeak
    ? activeVisibleSteps.length
    : steps.length;

  const progressPct =
    phase === 'summary'
      ? 100
      : phase === 'quiz'
        ? 95
        : phase === 'drills' && displayTotalSteps > 0
          ? Math.round((displayStepNumber / displayTotalSteps) * 100)
          : 0;

  return (
    <div className="min-h-screen bg-[#000000] text-[#FFFFFF]">
      {/* Minimal Distraction-Free Lesson Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#262626] bg-[#000000]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
          <button
            type="button"
            onClick={() => {
              stopCurrentAudio();
              onExit();
            }}
            aria-label="Exit lesson"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[#262626] bg-[#0D0D0D] px-2.5 text-xs font-semibold text-[#FFFFFF] transition-colors hover:border-[#404040] hover:bg-[#161616] sm:px-3"
          >
            <span aria-hidden="true">←</span>
            <span className="ml-1 hidden sm:inline">Exit</span>
          </button>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs text-[#B3B3B3]">
              <span className="truncate font-mono font-semibold text-[#FFFFFF]">
                {unitId}
                {phase === 'drills' && unit && currentStep ? (
                  <>
                    {' · '}
                    <span className="hidden sm:inline">
                      {isAlphabetUnit ? 'Letter ' : 'Item '}
                    </span>
                    {currentStep.itemIndex + 1}/{unit.items.length}
                  </>
                ) : null}
              </span>
              <span className="shrink-0 font-mono tabular-nums">
                {!lockInfo.unlocked
                  ? 'Locked'
                  : phase === 'drills'
                    ? `${displayStepNumber}/${displayTotalSteps}`
                    : phase === 'quiz'
                      ? 'Mastery Quiz'
                      : phase === 'summary'
                        ? 'Done'
                        : 'Overview'}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#161616]">
              <div
                className="h-full rounded-full bg-[#F59E0B] transition-all duration-300 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Compact Script Toggle — >= 44x44px touch targets */}
          <div
            className="flex shrink-0 items-center rounded-xl border border-[#262626] bg-[#0D0D0D] p-0.5"
            role="group"
            aria-label="Script display mode"
          >
            {COMPACT_SCRIPTS.map((opt) => {
              const active = scriptMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeScriptMode(opt.value)}
                  aria-label={opt.label}
                  aria-pressed={active}
                  className={`min-h-[44px] min-w-[44px] rounded-lg px-2 text-xs font-bold transition-colors sm:px-2.5 ${
                    active
                      ? 'bg-[#F59E0B] text-[#000000]'
                      : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                  }`}
                >
                  {opt.short}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Accessible Speaking-Skip Status Toast (always visible cleanly below header) */}
      {skipToast && (
        <div
          role="status"
          aria-live="polite"
          className="sticky top-[76px] z-30 mx-auto max-w-3xl px-4 pt-2"
        >
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#F59E0B]/70 bg-[#141008] px-4 py-2 text-xs text-[#FCD34D] shadow-xl">
            <span className="min-w-0 flex-1">{skipToast}</span>
            <button
              type="button"
              onClick={() => {
                setSessionSkipSpeak(false);
                setSkipToast(null);
              }}
              className="min-h-[44px] shrink-0 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-3 text-xs font-bold text-[#F59E0B] hover:bg-[#F59E0B] hover:text-[#000000]"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={() => setSkipToast(null)}
              aria-label="Dismiss notification"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-sm font-bold text-[#B3B3B3] hover:text-[#FFFFFF]"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {!lockInfo.unlocked ? (
        <main className="slovo-fade-up mx-auto max-w-2xl px-4 py-12">
          <div className="rounded-3xl border border-[#F59E0B]/50 bg-[#0D0D0D] p-6 text-center sm:p-10">
            <div
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 text-3xl"
              aria-hidden="true"
            >
              🔒
            </div>
            <p className="mt-4 text-xs font-extrabold uppercase tracking-wide text-[#F59E0B]">
              Chapter Locked
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-extrabold text-[#FFFFFF] sm:text-3xl">
              {unitId} unlocks after passing{' '}
              {lockInfo.requiredUnit?.unit_id ?? 'earlier chapters'}
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#B3B3B3]">
              {lockInfo.requiredUnit
                ? `To protect your learning path and prevent skipped foundations, complete ${lockInfo.requiredUnit.unit_id} (${formatScriptCopy(lockInfo.requiredUnit.title, scriptMode)})${lockInfo.requiredUnit.level === 'A0' ? ' and pass its Mastery Quiz (80%+)' : ''} first.`
                : 'Complete the previous chapter first to unlock this unit.'}
            </p>

            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              {lockInfo.requiredUnit && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenUnit(lockInfo.requiredUnit!.unit_id, undefined, false)
                  }
                  className="slovo-tactile min-h-[54px] flex-1 rounded-2xl border-b-[#B45309] bg-[#F59E0B] px-6 font-display text-base font-extrabold text-[#000000] hover:bg-[#FBBF24]"
                >
                  Continue {lockInfo.requiredUnit.unit_id} →
                </button>
              )}
              <button
                type="button"
                onClick={onExit}
                className="min-h-[54px] rounded-2xl border border-[#262626] bg-[#161616] px-6 text-sm font-semibold text-[#FFFFFF] hover:border-[#404040]"
              >
                Back to Today
              </button>
            </div>
          </div>
        </main>
      ) : loading ? (
        <main className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-[#B3B3B3]">
          Loading {unitId}...
        </main>
      ) : !unit ? (
        <main className="mx-auto max-w-3xl space-y-4 px-4 py-16 text-center">
          <p className="text-sm text-[#B3B3B3]">
            Unit {unitId} is not available yet.
          </p>
          <button
            type="button"
            onClick={onExit}
            className="min-h-[48px] rounded-xl bg-[#F59E0B] px-5 text-sm font-bold text-[#000000]"
          >
            Back to Today
          </button>
        </main>
      ) : phase === 'briefing' ? (
        <main className="slovo-fade-up mx-auto max-w-3xl space-y-4 px-4 py-6 pb-28 sm:py-8 sm:pb-10">
          {isGuest && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/40 bg-[#0D0D0D] px-4 py-2 text-xs text-[#F59E0B]">
              <span>Guest mode: progress in this unit will not be saved.</span>
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="min-h-[44px] min-w-[44px] shrink-0 rounded-xl border border-[#F59E0B]/50 bg-[#F59E0B]/15 px-3.5 text-xs font-bold text-[#F59E0B] transition-colors hover:bg-[#F59E0B] hover:text-[#000000]"
              >
                Log In
              </button>
            </div>
          )}

          <div className="rounded-3xl border border-[#262626] bg-[#0D0D0D] p-5 sm:p-8">
            <div className="flex items-start gap-4">
              {(() => {
                const unitVis = getUnitVisual(unit.unit_id);
                return (
                  <span
                    className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 text-3xl"
                    aria-hidden="true"
                  >
                    {unitVis.imageKey ? (
                      <WordImage
                        audioKey={unitVis.imageKey}
                        alt=""
                        size="sm"
                        className="!h-12 !w-12 !rounded-xl !border-0 !bg-transparent"
                        fallback={<span>{unitVis.icon}</span>}
                      />
                    ) : (
                      unitVis.icon
                    )}
                  </span>
                );
              })()}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-[#161616] px-2 py-0.5 font-mono text-xs font-bold text-[#F59E0B]">
                    {unit.unit_id}
                  </span>
                  <span className="rounded-lg bg-[#161616] px-2 py-0.5 text-xs font-bold text-[#B3B3B3]">
                    {isAlphabetUnit
                      ? `${unit.items.length} letters`
                      : unit.level === 'A0'
                        ? `${unit.items.length} words`
                        : `${unit.items.length} phrases`}
                  </span>
                  {unit.unit_quiz && (
                    <span className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-2 py-0.5 text-xs font-bold text-[#F59E0B]">
                      {unit.unit_quiz.questions.length}-Q Mastery Quiz ({unit.unit_quiz.pass_threshold_percent}% pass)
                    </span>
                  )}
                  {quietMode && (
                    <span className="rounded-lg border border-[#262626] bg-[#161616] px-2 py-0.5 text-xs font-semibold text-[#B3B3B3]">
                      🔇 Quiet Mode
                    </span>
                  )}
                </div>
                <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-[#FFFFFF] sm:text-3xl">
                  {formatScriptCopy(unit.title, scriptMode)}
                </h1>
              </div>
            </div>

            {unit.grammar_points.length > 0 && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setShowBriefingTips((v) => !v)}
                  aria-expanded={showBriefingTips}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border border-[#262626] bg-[#161616] px-3.5 text-xs font-semibold text-[#B3B3B3] hover:border-[#404040] hover:text-[#FFFFFF]"
                >
                  <span aria-hidden="true">💡</span>
                  <span>{showBriefingTips ? 'Hide tips' : 'Lesson tips'}</span>
                </button>
                {showBriefingTips && (
                  <ul className="mt-2.5 space-y-2">
                    {unit.grammar_points.map((point, idx) => (
                      <li
                        key={point}
                        className="flex gap-3 rounded-xl border border-[#262626] bg-[#000000] px-3.5 py-2.5 text-xs leading-relaxed text-[#FFFFFF]"
                      >
                        <span className="font-bold text-[#F59E0B] tabular-nums">
                          {idx + 1}.
                        </span>
                        <span>{formatScriptCopy(point, scriptMode)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {isAlphabetUnit && (
              <div className="mt-6 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#B3B3B3]">
                  <span className="font-semibold text-[#FFFFFF]">
                    {formatScriptCopy(
                      `Full Azbuka (${unit.items.length} letters) — tap any letter`,
                      scriptMode
                    )}
                  </span>
                  <span className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                    <span className="inline-flex items-center gap-1 text-[#F59E0B]">
                      <span aria-hidden="true">●</span> Vowels
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#FB7185]">
                      <span aria-hidden="true">▲</span> False friends
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#34D399]">
                      <span aria-hidden="true">◆</span> Digraphs
                    </span>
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
                        title={`${letter.upper_cyrillic} / ${letter.upper_latin} (${letter.sound_ipa}) — ${meta.label}: ${letter.english_cue}`}
                        className={`relative flex min-h-[58px] flex-col items-center justify-center rounded-xl border py-2 transition-all active:scale-[0.96] ${meta.tileClass}`}
                      >
                        {meta.cue && (
                          <span
                            aria-hidden="true"
                            className={`absolute right-1.5 top-1 text-xs leading-none ${meta.cueClass}`}
                          >
                            {meta.cue}
                          </span>
                        )}
                        <span className="font-display text-lg font-extrabold leading-none">
                          {scriptMode === 'latin'
                            ? letter.upper_latin
                            : letter.upper_cyrillic}
                        </span>
                        {scriptMode === 'dual' && (
                          <span className="mt-1 font-mono text-xs text-[#B3B3B3]">
                            {letter.upper_latin}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="fixed inset-x-0 bottom-0 z-30 flex flex-col gap-2.5 border-t border-[#262626] bg-[#000000] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-12px_24px_rgba(0,0,0,0.95)] sm:static sm:inset-auto sm:mt-6 sm:flex-row sm:border-t-0 sm:bg-transparent sm:p-0 sm:shadow-none">
              {unit.unit_quiz && drillsDoneForUnit ? (
                <>
                  <button
                    type="button"
                    onClick={() => setPhase('quiz')}
                    className="slovo-tactile min-h-[54px] flex-1 rounded-2xl border-b-[#B45309] bg-[#F59E0B] font-display text-base font-extrabold text-[#000000] hover:bg-[#FBBF24]"
                  >
                    {progress.completedUnits[unit.unit_id]
                      ? `Retake Mastery Quiz (${unit.unit_quiz.questions.length} Qs) →`
                      : `Take Mastery Quiz (${unit.unit_quiz.questions.length} Qs) →`}
                  </button>
                  <button
                    type="button"
                    onClick={() => startDrills(false)}
                    className="min-h-[52px] rounded-2xl border border-[#262626] bg-[#161616] px-5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:border-[#404040]"
                  >
                    Practice Lesson
                  </button>
                </>
              ) : resumeStepIndex > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => startDrills(true)}
                    className="slovo-tactile min-h-[54px] flex-1 rounded-2xl border-b-[#B45309] bg-[#F59E0B] font-display text-base font-extrabold text-[#000000] hover:bg-[#FBBF24]"
                  >
                    Resume at {isAlphabetUnit ? 'letter' : 'item'}{' '}
                    {initialItemIndex + 1} →{' '}
                    <span className="ml-1 text-xs opacity-75">(Enter)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => startDrills(false)}
                    className="min-h-[52px] rounded-2xl border border-[#262626] bg-[#161616] px-5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:border-[#404040]"
                  >
                    Restart
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => startDrills(false)}
                  className="slovo-tactile min-h-[54px] flex-1 rounded-2xl border-b-[#B45309] bg-[#F59E0B] font-display text-base font-extrabold text-[#000000] hover:bg-[#FBBF24]"
                >
                  Start Lesson →
                </button>
              )}
            </div>
          </div>
        </main>
      ) : phase === 'quiz' && unit.unit_quiz ? (
        <main className="mx-auto max-w-3xl px-4 py-4 pb-40 sm:py-6 sm:pb-12">
          <div className="rounded-2xl border border-[#262626] bg-[#0D0D0D] p-5 sm:p-7">
            <UnitMasteryQuiz
              unitId={unit.unit_id}
              unitTitle={unit.title}
              quiz={unit.unit_quiz}
              scriptMode={scriptMode}
              defaultSpeed={defaultSpeed}
              nextUnit={lockInfo.nextUnit}
              isGuest={isGuest}
              onPassQuiz={(accuracyPercent) => {
                onUnitComplete(unit.unit_id, accuracyPercent);
              }}
              onReviewLesson={() => setPhase('briefing')}
              onOpenNextUnit={(nextId) => onOpenUnit(nextId, 0, false)}
              onExit={onExit}
              onOpenAuthModal={onOpenAuthModal}
            />
          </div>
        </main>
      ) : phase === 'summary' ? (
        <main className="slovo-fade-up mx-auto max-w-3xl px-4 py-8">
          <div className="rounded-2xl border border-[#10B981]/50 bg-[#0D0D0D] p-6 text-center sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#34D399]">
              Unit completed
            </p>
            <h1 className="mt-2 font-display text-2xl font-extrabold text-[#FFFFFF]">
              {unit.unit_id}: {formatScriptCopy(unit.title, scriptMode)}
            </h1>

            {isGuest && (
              <div className="mt-4 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs text-[#F59E0B]">
                Completed in Guest mode, so this result is not saved.{' '}
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className="font-bold underline hover:text-[#FFFFFF]"
                >
                  Log in or sign up
                </button>{' '}
                to keep progress across devices.
              </div>
            )}

            <div className="mt-6 grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#262626] bg-[#161616] p-4">
                <p className="text-xs font-medium text-[#B3B3B3]">Accuracy</p>
                <p className="mt-1 text-2xl font-bold text-[#34D399]">
                  {Math.round(
                    (cleanSteps / Math.max(1, cleanSteps + missedSteps)) * 100
                  )}
                  %
                </p>
              </div>
              <div className="rounded-xl border border-[#262626] bg-[#161616] p-4">
                <p className="text-xs font-medium text-[#B3B3B3]">XP earned</p>
                <p className="mt-1 text-2xl font-bold text-[#F59E0B]">
                  +{sessionXp + 50}
                </p>
              </div>
              <div className="rounded-xl border border-[#262626] bg-[#161616] p-4">
                <p className="text-xs font-medium text-[#B3B3B3]">
                  {isAlphabetUnit
                    ? 'Letters'
                    : unit.level === 'A0'
                      ? 'Words'
                      : 'Phrases'}
                </p>
                <p className="mt-1 text-2xl font-bold text-[#FFFFFF]">
                  {unit.items.length}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              {lockInfo.nextUnit ? (
                <button
                  type="button"
                  onClick={() => onOpenUnit(lockInfo.nextUnit!.unit_id, 0, false)}
                  className="slovo-tactile min-h-[54px] flex-1 rounded-2xl border-b-[#B45309] bg-[#F59E0B] px-5 font-display text-base font-extrabold text-[#000000] hover:bg-[#FBBF24]"
                >
                  Continue to {lockInfo.nextUnit.unit_id} →
                </button>
              ) : null}
              <button
                type="button"
                onClick={onExit}
                className={
                  lockInfo.nextUnit
                    ? 'min-h-[52px] rounded-2xl border border-[#262626] bg-[#161616] px-5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:border-[#404040]'
                    : 'min-h-[52px] flex-1 rounded-2xl bg-[#F59E0B] text-sm font-bold text-[#000000] transition-all active:scale-[0.985] hover:bg-[#FBBF24]'
                }
              >
                Back to Today
              </button>
              <button
                type="button"
                onClick={() => {
                  setCleanSteps(0);
                  setMissedSteps(0);
                  setSessionXp(0);
                  startDrills(false);
                }}
                className="min-h-[52px] rounded-2xl border border-[#262626] bg-[#161616] px-5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:border-[#404040]"
              >
                Practice Again
              </button>
            </div>
          </div>
        </main>
      ) : currentStep ? (
        <main className="mx-auto max-w-3xl space-y-3 px-4 py-3.5 pb-40 sm:py-4 sm:pb-6">
          {sessionSkipSpeak && !quietMode && !skipToast && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#262626] bg-[#0D0D0D] px-3.5 py-0.5 text-xs text-[#B3B3B3]">
              <span>🔇 Speaking checks skipped for this lesson</span>
              <button
                type="button"
                onClick={() => setSessionSkipSpeak(false)}
                className="min-h-[44px] shrink-0 rounded-lg px-2.5 text-xs font-bold text-[#F59E0B] hover:text-[#FBBF24]"
              >
                Re-enable
              </button>
            </div>
          )}
          <div
            key={`${currentStep.item.id}-${currentStep.drill}-${stepIdx}`}
            className="slovo-fade-up rounded-2xl border border-[#262626] bg-[#0D0D0D] p-5 sm:p-5"
          >
            {currentStep.drill === 'study' &&
              currentStep.item.letter &&
              (() => {
                const letter = currentStep.item.letter;
                const meta = CATEGORY_META[letter.category];
                return (
                  <div className="space-y-6 text-center">
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <span className="rounded-lg bg-[#161616] px-2.5 py-1 text-xs font-extrabold text-[#F59E0B] tabular-nums">
                        {letter.index} / {letter.total}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold ${meta.badgeClass}`}
                      >
                        {meta.cue && <span aria-hidden="true">{meta.cue}</span>}
                        <span>{meta.label}</span>
                      </span>
                    </div>

                    <div className="space-y-2">
                      {(scriptMode === 'cyrillic' || scriptMode === 'dual') && (
                        <h2 className="font-display text-6xl font-extrabold tracking-tight text-[#FFFFFF] sm:text-7xl">
                          {letter.upper_cyrillic}{' '}
                          <span className="text-[#B3B3B3]">
                            {letter.lower_cyrillic}
                          </span>
                        </h2>
                      )}
                      {(scriptMode === 'latin' || scriptMode === 'dual') && (
                        <p
                          className={
                            scriptMode === 'dual'
                              ? 'font-display text-2xl font-bold text-[#B3B3B3]'
                              : 'font-display text-6xl font-extrabold tracking-tight text-[#FFFFFF] sm:text-7xl'
                          }
                        >
                          {letter.upper_latin}{' '}
                          <span className="text-[#B3B3B3]">
                            {letter.lower_latin}
                          </span>
                        </p>
                      )}
                      <p className="pt-1 text-sm font-medium text-[#B3B3B3]">
                        {letter.english_cue}
                      </p>
                    </div>

                    <LetterWordCards
                      examples={letter.examples}
                      scriptMode={scriptMode}
                      defaultSpeed={defaultSpeed}
                    />

                    {currentStep.item.note && (
                      <div>
                        <button
                          type="button"
                          onClick={() => setShowStudyTip((v) => !v)}
                          aria-expanded={showStudyTip}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border border-[#262626] bg-[#161616] px-3.5 text-xs font-semibold text-[#B3B3B3] hover:text-[#FFFFFF]"
                        >
                          <span aria-hidden="true">💡</span>
                          <span>{showStudyTip ? 'Hide tip' : 'Sound tip'}</span>
                        </button>
                        {showStudyTip && (
                          <p className="mx-auto mt-2.5 max-w-lg rounded-xl border border-[#262626] bg-[#000000] px-4 py-3 text-xs leading-relaxed text-[#B3B3B3]">
                            {formatScriptCopy(currentStep.item.note, scriptMode)}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#262626] bg-[#000000]/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md sm:static sm:inset-auto sm:border-t-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
                      <button
                        type="button"
                        onClick={() => advanceStep(false, 5)}
                        className="slovo-tactile min-h-[54px] w-full rounded-2xl border-b-[#B45309] bg-[#F59E0B] font-display text-base font-extrabold text-[#000000] hover:bg-[#FBBF24]"
                      >
                        Continue →
                      </button>
                    </div>
                  </div>
                );
              })()}

            {currentStep.drill === 'study' && !currentStep.item.letter && (() => {
              const isLongPhrase = currentStep.item.text.cyrillic.length > 16;
              return (
              <div className="space-y-4 text-center sm:space-y-6">
                <div className="flex justify-center">
                  <WordImage
                    audioKey={
                      currentStep.item.image_key ?? currentStep.item.audio_key
                    }
                    alt={currentStep.item.text.english}
                    size="md"
                    fallback={
                      <div
                        className="flex h-24 w-24 items-center justify-center rounded-2xl border border-[#262626] bg-[#000000] text-4xl sm:h-28 sm:w-28"
                        aria-hidden="true"
                      >
                        {getWordVisual(currentStep.item.text.cyrillic)}
                      </div>
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  {(scriptMode === 'cyrillic' || scriptMode === 'dual') && (
                    <h2
                      className={`font-display font-extrabold tracking-tight text-[#FFFFFF] ${
                        isLongPhrase
                          ? 'text-2xl leading-snug sm:text-3xl'
                          : 'text-3xl sm:text-4xl'
                      }`}
                    >
                      {currentStep.item.text.cyrillic}
                    </h2>
                  )}
                  {(scriptMode === 'latin' || scriptMode === 'dual') && (
                    <p
                      className={
                        scriptMode === 'dual'
                          ? isLongPhrase
                            ? 'font-display text-lg font-semibold leading-snug text-[#B3B3B3] sm:text-xl'
                            : 'font-display text-xl font-semibold text-[#B3B3B3] sm:text-2xl'
                          : isLongPhrase
                            ? 'font-display text-2xl font-extrabold leading-snug tracking-tight text-[#FFFFFF] sm:text-3xl'
                            : 'font-display text-3xl font-extrabold tracking-tight text-[#FFFFFF] sm:text-4xl'
                      }
                    >
                      {currentStep.item.text.latin}
                    </p>
                  )}
                  <p className="pt-1 text-base font-medium text-[#B3B3B3]">
                    {currentStep.item.text.english}
                  </p>
                </div>

                <AudioBar
                  audioKey={currentStep.item.audio_key}
                  fallbackText={
                    currentStep.item.speak_target?.cyrillic ??
                    currentStep.item.text.cyrillic
                  }
                  autoPlay
                  defaultSpeed={defaultSpeed}
                  voice={currentStep.item.voice}
                />

                {currentStep.item.note && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowStudyTip((v) => !v)}
                      aria-expanded={showStudyTip}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 rounded-xl border border-[#262626] bg-[#161616] px-3.5 text-xs font-semibold text-[#B3B3B3] hover:text-[#FFFFFF]"
                    >
                      <span aria-hidden="true">💡</span>
                      <span>
                        {showStudyTip
                          ? 'Hide tip'
                          : unit.level === 'A0'
                            ? 'Sound tip'
                            : 'Grammar tip'}
                      </span>
                    </button>
                    {showStudyTip && (
                      <p className="mx-auto mt-2.5 max-w-lg rounded-xl border border-[#262626] bg-[#000000] px-4 py-3 text-xs leading-relaxed text-[#B3B3B3]">
                        {formatScriptCopy(currentStep.item.note, scriptMode)}
                      </p>
                    )}
                  </div>
                )}

                <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#262626] bg-[#000000]/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md sm:static sm:inset-auto sm:border-t-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
                  <button
                    type="button"
                    onClick={() => advanceStep(false, 5)}
                    className="slovo-tactile min-h-[54px] w-full rounded-2xl border-b-[#B45309] bg-[#F59E0B] font-display text-base font-extrabold text-[#000000] hover:bg-[#FBBF24]"
                  >
                    Continue →
                  </button>
                </div>
              </div>
              );
            })()}

            {currentStep.drill === 'sound_trap' && (
              <SoundTrapQuiz
                item={currentStep.item}
                scriptMode={scriptMode}
                defaultSpeed={defaultSpeed}
                onPass={(hadMistake) => advanceStep(hadMistake, 10)}
                onMiss={() => onDrillMiss(unit.unit_id, currentStep.item.id)}
              />
            )}

            {currentStep.drill === 'speak' &&
              (() => {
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
                    ? `Step 2 · Speaking Check · Letter ${letter.upper_cyrillic}/${letter.upper_latin} (Word ${(currentStep.exampleIndex ?? 0) + 1} of ${currentStep.exampleCount ?? letter.examples.length})`
                    : 'Step 2 · Optional Speaking Check';

                return (
                  <SpeakDrill
                    item={speakItem}
                    scriptMode={scriptMode}
                    defaultSpeed={defaultSpeed}
                    badgeLabel={badgeLabel}
                    onPass={(hadMistake) => advanceStep(hadMistake, 15)}
                    onMiss={() => onDrillMiss(unit.unit_id, currentStep.item.id)}
                    onSkip={skipSpeakingForCurrentItem}
                  />
                );
              })()}

            {currentStep.drill === 'fill_blank' && (
              <FillBlankDrill
                unit={unit}
                item={currentStep.item}
                scriptMode={scriptMode}
                defaultSpeed={defaultSpeed}
                isLastStep={stepIdx + 1 >= steps.length}
                onPass={(hadMistake) => advanceStep(hadMistake, 15)}
                onMiss={() => onDrillMiss(unit.unit_id, currentStep.item.id)}
              />
            )}
          </div>

          {/* Desktop Keyboard Shortcut Legend */}
          <div className="hidden items-center justify-between text-xs text-[#B3B3B3] sm:flex">
            <span className="flex flex-wrap items-center gap-3">
              <span>
                <kbd className="rounded border border-[#262626] bg-[#0D0D0D] px-1.5 py-0.5 font-mono text-xs text-[#FFFFFF]">
                  P
                </kbd>{' '}
                Play 1.0x
              </span>
              <span>
                <kbd className="rounded border border-[#262626] bg-[#0D0D0D] px-1.5 py-0.5 font-mono text-xs text-[#FFFFFF]">
                  S
                </kbd>{' '}
                Slow 0.7x
              </span>
              <span>
                <kbd className="rounded border border-[#262626] bg-[#0D0D0D] px-1.5 py-0.5 font-mono text-xs text-[#FFFFFF]">
                  1–4
                </kbd>{' '}
                Pick option
              </span>
              <span>
                <kbd className="rounded border border-[#262626] bg-[#0D0D0D] px-1.5 py-0.5 font-mono text-xs text-[#FFFFFF]">
                  Enter
                </kbd>{' '}
                Continue
              </span>
              <span>
                <kbd className="rounded border border-[#262626] bg-[#0D0D0D] px-1.5 py-0.5 font-mono text-xs text-[#FFFFFF]">
                  Esc
                </kbd>{' '}
                Exit
              </span>
            </span>
          </div>
        </main>
      ) : null}
    </div>
  );
}
