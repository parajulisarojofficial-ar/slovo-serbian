import { useCallback, useEffect, useMemo, useState } from 'react';
import type { DrillType, LessonItem, ScriptMode, UnitData } from '../types/curriculum';
import { loadUnitData } from '../data/curriculumLoader';
import { stopCurrentAudio } from '../lib/audioPlayer';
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

  const steps: DrillStep[] = useMemo(() => {
    if (!unit) return [];
    const list: DrillStep[] = [];
    unit.items.forEach((item, itemIndex) => {
      for (const drill of item.drills) {
        if (drill === 'fill_blank' && !item.fill_blank) continue;
        if (drill === 'sound_trap' && !item.sound_trap) continue;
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
              {unit.items.length} words, {steps.length} drills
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
              <p className="text-[11px] font-medium text-[#736B62]">Words</p>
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
            {unit.unit_id} — item {currentStep.itemIndex + 1} of {unit.items.length}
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
        {currentStep.drill === 'study' && (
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

        {currentStep.drill === 'speak' && (
          <SpeakDrill
            item={currentStep.item}
            scriptMode={scriptMode}
            onPass={(hadMistake) => advanceStep(hadMistake, 15)}
            onMiss={() => onDrillMiss(unit.unit_id, currentStep.item.id)}
          />
        )}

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
