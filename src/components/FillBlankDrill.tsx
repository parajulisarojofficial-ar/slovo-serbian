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

  if (typedPassed && spec.require_speak_after) {
    return (
      <SpeakDrill
        item={item}
        scriptMode={scriptMode}
        badgeLabel="Typing passed — now say it out loud"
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
        <p className="text-xs font-medium text-[#D4714A]">
          Fill in the blank using{' '}
          {expectedScript === 'cyrillic' ? 'Serbian Cyrillic' : 'Serbian Latin'}
        </p>

        <p className="mt-4 font-serif text-4xl font-semibold tracking-wide text-[#F3EFEA]">
          {promptDisplay}
        </p>

        <p className="mt-2 text-sm text-[#A89F94]">{item.text.english}</p>

        {spec.hint && (
          <p className="mt-1 text-xs text-[#736B62]">Hint: {spec.hint}</p>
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
          className={`w-full rounded-xl border bg-[#0B0A09] px-4 py-3.5 text-center font-serif text-xl font-medium text-[#F3EFEA] placeholder-[#736B62] transition-colors focus:outline-none ${
            typedPassed
              ? 'border-[#6FB587]'
              : scriptCheck.status !== 'ok'
                ? 'border-[#D9A14A]'
                : wrongMsg
                  ? 'border-[#D96B6B]'
                  : 'border-[#26221E] focus:border-[#D4714A]'
          }`}
        />

        {scriptCheck.status === 'wrong_script' && (
          <div className="flex flex-col items-center justify-between gap-2 rounded-xl border border-[#D9A14A]/45 bg-[#D9A14A]/10 px-4 py-3 text-xs text-[#E8C078] sm:flex-row">
            <span>{scriptCheck.message}</span>
            <button
              type="button"
              onClick={onOpenKeyboardModal}
              className="shrink-0 rounded-lg border border-[#D9A14A]/40 px-2.5 py-1 text-[11px] font-medium text-[#E8C078] hover:bg-[#D9A14A]/20"
            >
              Setup Guide
            </button>
          </div>
        )}

        {scriptCheck.status === 'missing_diacritic' && (
          <div className="rounded-xl border border-[#D9A14A]/45 bg-[#D9A14A]/10 px-4 py-3 text-center text-xs text-[#E8C078]">
            {scriptCheck.message}
          </div>
        )}

        {wrongMsg && scriptCheck.status === 'ok' && (
          <div className="rounded-xl border border-[#D96B6B]/40 bg-[#D96B6B]/10 px-4 py-3 text-center text-xs text-[#E8A0A0]">
            {wrongMsg}
          </div>
        )}

        {typedPassed ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-[#6FB587]/40 bg-[#6FB587]/10 px-4 py-3 text-center text-sm text-[#6FB587]">
              Exact match:{' '}
              <strong className="font-serif text-[#F3EFEA]">
                {item.text.cyrillic} / {item.text.latin}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => onPass(hadMistake)}
              className="w-full rounded-xl bg-[#F3EFEA] py-3.5 text-sm font-semibold text-[#0B0A09] transition-all active:scale-[0.985] hover:bg-white"
            >
              Continue <span className="ml-1 text-xs opacity-60">(Enter)</span>
            </button>
          </div>
        ) : (
          <button
            type="submit"
            disabled={isSubmitBlocked}
            className={`w-full rounded-xl py-3.5 text-sm font-semibold transition-all ${
              isSubmitBlocked
                ? 'cursor-not-allowed border border-[#26221E] bg-[#0F0E0C] text-[#736B62]'
                : 'bg-[#F3EFEA] text-[#0B0A09] active:scale-[0.985] hover:bg-white'
            }`}
          >
            Check Answer <span className="ml-1 text-xs opacity-60">(Enter)</span>
          </button>
        )}
      </form>
    </div>
  );
}
