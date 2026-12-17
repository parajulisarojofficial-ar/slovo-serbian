import { useEffect, useRef, useState } from 'react';
import type { LessonItem, ScriptMode } from '../types/curriculum';
import {
  playFailChime,
  playItemAudio,
  playPassChime,
} from '../lib/audioPlayer';
import {
  detectScriptMismatch,
  type ScriptCheckResult,
} from '../lib/serbian/scriptDetector';
import { AudioBar } from './AudioBar';
import { SpeakDrill } from './SpeakDrill';

interface FillBlankDrillProps {
  item: LessonItem;
  scriptMode: ScriptMode;
  onPass: (hadMistake: boolean) => void;
  onMiss: () => void;
  onOpenKeyboardModal: () => void;
}

export function FillBlankDrill({
  item,
  scriptMode,
  onPass,
  onMiss,
  onOpenKeyboardModal,
}: FillBlankDrillProps) {
  const spec = item.fill_blank;
  const [value, setValue] = useState('');
  const [scriptCheck, setScriptCheck] = useState<ScriptCheckResult>({ status: 'ok' });
  const [wrongMsg, setWrongMsg] = useState<string | null>(null);
  const [typedPassed, setTypedPassed] = useState(false);
  const [hadMistake, setHadMistake] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const expectedScript: 'cyrillic' | 'latin' =
    spec?.target_script === 'cyrillic'
      ? 'cyrillic'
      : spec?.target_script === 'latin'
        ? 'latin'
        : scriptMode === 'latin'
          ? 'latin'
          : 'cyrillic';

  const expectedAnswer =
    expectedScript === 'cyrillic'
      ? (spec?.answer_cyrillic ?? '')
      : (spec?.answer_latin ?? '');

  const promptDisplay =
    expectedScript === 'cyrillic'
      ? (spec?.prompt_cyrillic ?? '')
      : (spec?.prompt_latin ?? '');

  useEffect(() => {
    setValue('');
    setScriptCheck({ status: 'ok' });
    setWrongMsg(null);
    setTypedPassed(false);
    setHadMistake(false);
    window.setTimeout(() => inputRef.current?.focus(), 60);
  }, [item.id, expectedScript]);

  useEffect(() => {
    if (!typedPassed || spec?.require_speak_after) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onPass(hadMistake);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [typedPassed, spec?.require_speak_after, hadMistake, onPass]);

  if (!spec) return null;

  // Chain into spoken check after typing pass when required
  if (typedPassed && spec.require_speak_after) {
    return (
      <SpeakDrill
        item={item}
        scriptMode={scriptMode}
        badgeLabel="Typing Passed ✓ → Now Speak It"
        onPass={(speakHadMistake) => onPass(hadMistake || speakHadMistake)}
        onMiss={onMiss}
      />
    );
  }

  const handleChange = (nextVal: string) => {
    setValue(nextVal);
    setWrongMsg(null);
    const check = detectScriptMismatch(nextVal, expectedScript, expectedAnswer, false);
    setScriptCheck(check);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (typedPassed) {
      onPass(hadMistake);
      return;
    }

    const trimmed = value.trim();
    if (!trimmed) return;

    // 1. Block wrong script without XP penalty
    const submitCheck = detectScriptMismatch(
      trimmed,
      expectedScript,
      expectedAnswer,
      true
    );
    setScriptCheck(submitCheck);

    if (submitCheck.status === 'wrong_script') {
      return;
    }

    if (submitCheck.status === 'missing_diacritic') {
      setHadMistake(true);
      onMiss();
      return;
    }

    // 2. Exact case-insensitive match
    if (trimmed.toLowerCase() === expectedAnswer.trim().toLowerCase()) {
      playPassChime();
      setWrongMsg(null);
      setTypedPassed(true);
    } else {
      playFailChime();
      setHadMistake(true);
      onMiss();
      setWrongMsg(
        `Not quite — listen at 0.7x and check the target (${expectedScript === 'cyrillic' ? 'Cyrillic' : 'Latin'}).`
      );
      window.setTimeout(() => {
        playItemAudio(
          item.audio_key,
          'slow',
          item.speak_target?.cyrillic ?? item.text.cyrillic
        );
      }, 260);
    }
  };

  const isSubmitBlocked =
    !value.trim() || scriptCheck.status === 'wrong_script';

  return (
    <div className="space-y-6">
      <div className="text-center">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="rounded-full border border-[#1F1F1F] bg-black px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-[#8A8A8A]">
            Fill in the Blank
          </span>
          <span className="rounded-full border border-[#1F1F1F] bg-black px-3 py-1 text-[11px] font-medium text-[#F5F5F5]">
            Keyboard: {expectedScript === 'cyrillic' ? 'Serbian Cyrillic' : 'Serbian Latin'}
          </span>
        </div>

        <p className="mt-5 font-mono text-4xl font-bold tracking-wider text-[#F5F5F5]">
          {promptDisplay}
        </p>

        <p className="mt-2 text-sm text-[#8A8A8A]">{item.text.english}</p>

        {spec.hint && (
          <p className="mt-1 text-xs text-[#666666]">Hint: {spec.hint}</p>
        )}
      </div>

      <AudioBar
        audioKey={item.audio_key}
        fallbackText={item.speak_target?.cyrillic ?? item.text.cyrillic}
        autoPlay
        voice={item.voice}
      />

      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          disabled={typedPassed}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={
            expectedScript === 'cyrillic'
              ? 'Type missing Cyrillic letters...'
              : 'Type missing Serbian Latin letters...'
          }
          className={`w-full rounded-xl border bg-black px-4 py-3.5 text-center text-xl font-medium text-[#F5F5F5] placeholder-[#525252] focus:outline-none ${
            typedPassed
              ? 'border-[#10B981]'
              : scriptCheck.status !== 'ok'
                ? 'border-[#F59E0B]'
                : wrongMsg
                  ? 'border-[#EF4444]'
                  : 'border-[#1F1F1F] focus:border-white'
          }`}
        />

        {scriptCheck.status === 'wrong_script' && (
          <div className="flex flex-col items-center justify-between gap-2 rounded-xl border border-[#F59E0B]/50 bg-[#F59E0B]/10 px-4 py-3 text-xs text-[#FCD34D] sm:flex-row">
            <span>{scriptCheck.message}</span>
            <button
              type="button"
              onClick={onOpenKeyboardModal}
              className="shrink-0 rounded-lg border border-[#F59E0B]/40 px-2.5 py-1 text-[11px] font-medium text-[#FCD34D] hover:bg-[#F59E0B]/20"
            >
              Setup Guide
            </button>
          </div>
        )}

        {scriptCheck.status === 'missing_diacritic' && (
          <div className="rounded-xl border border-[#F59E0B]/50 bg-[#F59E0B]/10 px-4 py-3 text-center text-xs text-[#FCD34D]">
            {scriptCheck.message}
          </div>
        )}

        {wrongMsg && scriptCheck.status === 'ok' && (
          <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-center text-xs text-[#FCA5A5]">
            {wrongMsg}
          </div>
        )}

        {typedPassed ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-4 py-3 text-center text-sm text-[#10B981]">
              Exact match:{' '}
              <strong className="text-[#F5F5F5]">
                {item.text.cyrillic} / {item.text.latin}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => onPass(hadMistake)}
              className="w-full rounded-xl bg-white py-3.5 text-sm font-semibold text-black transition-opacity hover:opacity-90"
            >
              Continue <span className="ml-1 text-xs opacity-60">(Enter)</span>
            </button>
          </div>
        ) : (
          <button
            type="submit"
            disabled={isSubmitBlocked}
            className={`w-full rounded-xl py-3.5 text-sm font-semibold transition-opacity ${
              isSubmitBlocked
                ? 'cursor-not-allowed border border-[#1F1F1F] bg-[#0D0D0D] text-[#525252]'
                : 'bg-white text-black hover:opacity-90'
            }`}
          >
            Check Answer <span className="ml-1 text-xs opacity-60">(Enter)</span>
          </button>
        )}
      </form>
    </div>
  );
}
