import { useCallback, useEffect, useRef, useState } from 'react';
import type { LessonItem, ScriptMode } from '../types/curriculum';
import {
  playAudioUrl,
  playCloseChime,
  playFailChime,
  playItemAudio,
  playPassChime,
} from '../lib/audioPlayer';
import {
  gradePronunciation,
  PASS_THRESHOLD_PERCENT,
  type PhoneticGradeResult,
} from '../lib/serbian/phoneticGrader';
import {
  isSpeechRecognitionSupported,
  startSpeechCapture,
  type SpeechCaptureHandle,
} from '../lib/speechEngine';
import { AudioBar } from './AudioBar';

interface SpeakDrillProps {
  item: LessonItem;
  scriptMode: ScriptMode;
  badgeLabel?: string;
  onPass: (hadMistake: boolean) => void;
  onMiss: () => void;
}

function PronunciationGauge({
  scorePercent,
  bestScorePercent,
}: {
  scorePercent: number;
  bestScorePercent: number;
}) {
  const clamped = Math.max(0, Math.min(100, scorePercent));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const passed = clamped >= PASS_THRESHOLD_PERCENT;
  const close = !passed && clamped >= 65;

  const accentColor = passed ? '#6FB587' : close ? '#D9A14A' : '#D96B6B';
  const needed = Math.max(0, PASS_THRESHOLD_PERCENT - clamped);

  // Position the 85% threshold tick along the circle (top = 0%, clockwise)
  const thresholdAngleRad = ((PASS_THRESHOLD_PERCENT / 100) * 360 - 90) * (Math.PI / 180);
  const cx = 56;
  const cy = 56;
  const tickInnerX = cx + (radius - 6) * Math.cos(thresholdAngleRad);
  const tickInnerY = cy + (radius - 6) * Math.sin(thresholdAngleRad);
  const tickOuterX = cx + (radius + 6) * Math.cos(thresholdAngleRad);
  const tickOuterY = cy + (radius + 6) * Math.sin(thresholdAngleRad);

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-5">
      <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
        <svg className="h-28 w-28" viewBox="0 0 112 112" aria-hidden="true">
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="#26221E"
            strokeWidth="7"
          />
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={accentColor}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${cx} ${cy})`}
            className="transition-all duration-700 ease-out"
          />
          {/* 85% Pass Threshold Tick */}
          <line
            x1={tickInnerX}
            y1={tickInnerY}
            x2={tickOuterX}
            y2={tickOuterY}
            stroke="#F3EFEA"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute flex flex-col items-center leading-none">
          <span
            className="font-serif text-2xl font-semibold"
            style={{ color: accentColor }}
          >
            {clamped}%
          </span>
          <span className="mt-0.5 font-mono text-[10px] text-[#736B62]">
            out of 100
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2.5 text-center sm:text-left">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-between">
          <span
            className="text-sm font-semibold"
            style={{ color: accentColor }}
          >
            {passed
              ? 'Pronunciation passed'
              : close
                ? `Close — ${needed}% short of 85%`
                : `Try again — ${needed}% short of 85%`}
          </span>
          <span className="font-mono text-[11px] text-[#A89F94]">
            Best: {bestScorePercent}% / Goal: {PASS_THRESHOLD_PERCENT}%
          </span>
        </div>

        <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#0B0A09] ring-1 ring-[#26221E]">
          <div
            className="h-full rounded-full transition-all duration-700 ease-out"
            style={{ width: `${clamped}%`, backgroundColor: accentColor }}
          />
          <div
            className="absolute inset-y-0 w-0.5 bg-[#F3EFEA]/85"
            style={{ left: `${PASS_THRESHOLD_PERCENT}%` }}
            title={`${PASS_THRESHOLD_PERCENT}% required to advance`}
          />
        </div>

        <div className="flex justify-between font-mono text-[10px] text-[#736B62]">
          <span>0%</span>
          <span className="text-[#A89F94]">Pass: {PASS_THRESHOLD_PERCENT}%</span>
          <span>100%</span>
        </div>
      </div>
    </div>
  );
}

export function SpeakDrill({
  item,
  scriptMode,
  badgeLabel = 'Listen, speak, and score 85%+ to continue',
  onPass,
  onMiss,
}: SpeakDrillProps) {
  const target = item.speak_target ?? item.text;
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [gradeResult, setGradeResult] = useState<PhoneticGradeResult | null>(null);
  const [bestScorePercent, setBestScorePercent] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const captureRef = useRef<SpeechCaptureHandle | null>(null);
  const speechSupported = isSpeechRecognitionSupported();

  const canContinue = bestScorePercent >= PASS_THRESHOLD_PERCENT;

  const cleanupRecording = useCallback((prevUrl: string | null) => {
    if (prevUrl) {
      URL.revokeObjectURL(prevUrl);
    }
  }, []);

  useEffect(() => {
    setIsListening(false);
    setInterimText('');
    setGradeResult(null);
    setBestScorePercent(0);
    setErrorMsg(null);
    setFailedAttempts(0);
    setRecordedUrl((prev) => {
      cleanupRecording(prev);
      return null;
    });
    return () => {
      captureRef.current?.stop();
    };
  }, [item.id, cleanupRecording]);

  useEffect(() => {
    if (!canContinue) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onPass(failedAttempts > 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canContinue, failedAttempts, onPass]);

  const handleToggleMic = async () => {
    if (isListening) {
      captureRef.current?.stop();
      setIsListening(false);
      return;
    }

    setErrorMsg(null);
    setInterimText('');
    setIsListening(true);

    captureRef.current = await startSpeechCapture({
      onInterim: (partial) => {
        setInterimText(partial);
      },
      onTranscripts: (alternatives) => {
        setInterimText('');
        const result = gradePronunciation(target.latin, alternatives);
        setGradeResult(result);
        setBestScorePercent((prev) => Math.max(prev, result.scorePercent));

        if (result.canAdvance) {
          playPassChime();
        } else if (result.grade === 'close') {
          playCloseChime();
          setFailedAttempts((n) => n + 1);
          onMiss();
        } else {
          playFailChime();
          setFailedAttempts((n) => n + 1);
          onMiss();
          window.setTimeout(() => {
            playItemAudio(item.audio_key, 'slow', target.cyrillic);
          }, 300);
        }
      },
      onAudioRecorded: (url) => {
        setRecordedUrl((prev) => {
          cleanupRecording(prev);
          return url;
        });
      },
      onError: (msg) => {
        setInterimText('');
        setErrorMsg(msg);
        setFailedAttempts((n) => n + 1);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <p className="text-xs font-medium text-[#D4714A]">{badgeLabel}</p>

        <div className="mt-3 space-y-1.5">
          {(scriptMode === 'cyrillic' || scriptMode === 'dual') && (
            <h2 className="font-serif text-4xl font-semibold tracking-tight text-[#F3EFEA]">
              {target.cyrillic}
            </h2>
          )}
          {(scriptMode === 'latin' || scriptMode === 'dual') && (
            <p
              className={
                scriptMode === 'dual'
                  ? 'font-serif text-xl text-[#A89F94]'
                  : 'font-serif text-4xl font-semibold tracking-tight text-[#F3EFEA]'
              }
            >
              {target.latin}
            </p>
          )}
          <p className="text-sm text-[#A89F94]">
            {target.english}
            {item.text.ipa_hint && (
              <span className="ml-2 font-mono text-xs text-[#736B62]">
                {item.text.ipa_hint}
              </span>
            )}
          </p>
        </div>

        {item.note && (
          <p className="mx-auto mt-3.5 max-w-lg rounded-xl border border-[#26221E] bg-[#0B0A09] px-4 py-2.5 text-xs leading-relaxed text-[#A89F94]">
            {item.note}
          </p>
        )}
      </div>

      <AudioBar
        audioKey={item.audio_key}
        fallbackText={target.cyrillic}
        autoPlay
        voice={item.voice}
      />

      {!canContinue && (
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={handleToggleMic}
            disabled={!speechSupported}
            className={`flex w-full items-center justify-center gap-2.5 rounded-xl py-3.5 text-sm font-semibold transition-all active:scale-[0.985] sm:max-w-xs ${
              isListening
                ? 'border border-[#D96B6B] bg-[#D96B6B]/15 text-[#E8A0A0]'
                : speechSupported
                  ? 'bg-[#F3EFEA] text-[#0B0A09] hover:bg-white'
                  : 'cursor-not-allowed border border-[#26221E] bg-[#141210] text-[#736B62]'
            }`}
          >
            {isListening ? (
              <span className="inline-flex h-3 items-end gap-[2px]" aria-hidden="true">
                <span className="slovo-wave-bar h-3 w-[2px] rounded-full bg-current" />
                <span
                  className="slovo-wave-bar h-3 w-[2px] rounded-full bg-current"
                  style={{ animationDelay: '150ms' }}
                />
                <span
                  className="slovo-wave-bar h-3 w-[2px] rounded-full bg-current"
                  style={{ animationDelay: '300ms' }}
                />
              </span>
            ) : (
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" x2="12" y1="19" y2="22" />
              </svg>
            )}
            <span>
              {isListening
                ? 'Listening (sr-RS)... Tap to stop'
                : gradeResult
                  ? 'Try Speaking Again'
                  : 'Speak Now (sr-RS)'}
            </span>
          </button>

          {isListening && interimText && (
            <p className="font-mono text-xs text-[#A89F94]">
              Hearing: “{interimText}”
            </p>
          )}

          {errorMsg && (
            <p className="text-center text-xs text-[#E8C078]">{errorMsg}</p>
          )}
        </div>
      )}

      {gradeResult && (
        <div
          className={`slovo-fade-up space-y-4 rounded-2xl border p-4 sm:p-5 ${
            gradeResult.canAdvance
              ? 'border-[#6FB587]/45 bg-[#6FB587]/10'
              : gradeResult.grade === 'close'
                ? 'border-[#D9A14A]/45 bg-[#D9A14A]/10'
                : 'border-[#D96B6B]/45 bg-[#D96B6B]/10'
          }`}
        >
          <PronunciationGauge
            scorePercent={gradeResult.scorePercent}
            bestScorePercent={bestScorePercent}
          />

          <p className="border-t border-white/10 pt-3 text-xs leading-relaxed text-[#E5DFD7]">
            {gradeResult.feedbackTip}
          </p>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-xs text-[#A89F94]">Heard:</span>
            <span className="font-mono tracking-wide">
              {gradeResult.diff.map((tok, i) => {
                if (tok.status === 'match') {
                  return (
                    <span key={i} className="text-[#6FB587]">
                      {tok.char}
                    </span>
                  );
                }
                if (tok.status === 'mismatch') {
                  return (
                    <span
                      key={i}
                      className="rounded bg-[#D9A14A]/25 px-0.5 text-[#E8C078] underline decoration-[#D9A14A]"
                      title={`Expected "${tok.expected}"`}
                    >
                      {tok.char}
                    </span>
                  );
                }
                if (tok.status === 'missing') {
                  return (
                    <span
                      key={i}
                      className="rounded bg-[#D96B6B]/20 px-0.5 text-[#E8A0A0]"
                      title={`Missing "${tok.expected}"`}
                    >
                      [{tok.char}]
                    </span>
                  );
                }
                return (
                  <span key={i} className="text-[#E8A0A0] line-through">
                    {tok.char}
                  </span>
                );
              })}
            </span>
            {!gradeResult.canAdvance && (
              <span className="text-xs text-[#A89F94]">
                → Target:{' '}
                <strong className="font-mono text-[#F3EFEA]">
                  {gradeResult.normalizedTarget}
                </strong>
              </span>
            )}
          </div>

          {recordedUrl && (
            <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
              <span className="text-xs text-[#A89F94]">Compare:</span>
              <button
                type="button"
                onClick={() => playAudioUrl(recordedUrl)}
                className="rounded-lg border border-[#26221E] bg-[#0B0A09] px-3 py-1.5 text-xs font-medium text-[#F3EFEA] hover:border-[#3D362F]"
              >
                Play My Voice
              </button>
              <button
                type="button"
                onClick={() => playItemAudio(item.audio_key, 'normal', target.cyrillic)}
                className="rounded-lg border border-[#26221E] bg-[#0B0A09] px-3 py-1.5 text-xs font-medium text-[#F3EFEA] hover:border-[#3D362F]"
              >
                Play Native 1.0x
              </button>
              <button
                type="button"
                onClick={() => playItemAudio(item.audio_key, 'slow', target.cyrillic)}
                className="rounded-lg border border-[#26221E] bg-[#0B0A09] px-3 py-1.5 text-xs font-medium text-[#F3EFEA] hover:border-[#3D362F]"
              >
                Play Slow 0.78x
              </button>
            </div>
          )}
        </div>
      )}

      {canContinue ? (
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => onPass(failedAttempts > 0)}
            className="flex-1 rounded-xl bg-[#F3EFEA] py-3.5 text-sm font-semibold text-[#0B0A09] transition-all active:scale-[0.985] hover:bg-white"
          >
            Continue <span className="ml-1 text-xs opacity-60">(Enter)</span>
          </button>
          <button
            type="button"
            onClick={handleToggleMic}
            disabled={!speechSupported || isListening}
            className="rounded-xl border border-[#26221E] bg-[#0B0A09] px-4 py-3.5 text-xs font-medium text-[#A89F94] transition-colors hover:border-[#3D362F] hover:text-[#F3EFEA] disabled:opacity-40"
          >
            Speak Again
          </button>
        </div>
      ) : (
        <p className="rounded-xl border border-[#26221E] bg-[#0B0A09] px-4 py-2.5 text-center text-xs text-[#A89F94]">
          Score at least{' '}
          <strong className="font-mono text-[#F3EFEA]">
            {PASS_THRESHOLD_PERCENT}%
          </strong>{' '}
          pronunciation accuracy to unlock the next step.
        </p>
      )}
    </div>
  );
}
