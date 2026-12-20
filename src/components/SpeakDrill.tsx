import { useCallback, useEffect, useRef, useState } from 'react';
import type { LessonItem, ScriptMode } from '../types/curriculum';
import {
  playAudioUrl,
  playCloseChime,
  playFailChime,
  playItemAudio,
  playPassChime,
  type AudioSpeed,
} from '../lib/audioPlayer';
import {
  gradePronunciation,
  PASS_THRESHOLD_PERCENT,
  type PhoneticGradeResult,
} from '../lib/serbian/phoneticGrader';
import { formatScriptCopy } from '../lib/serbian/scriptFormat';
import {
  isSpeechRecognitionSupported,
  startSpeechCapture,
  type SpeechCaptureHandle,
} from '../lib/speechEngine';
import { AudioBar } from './AudioBar';

interface SpeakDrillProps {
  item: LessonItem;
  scriptMode: ScriptMode;
  defaultSpeed?: AudioSpeed;
  badgeLabel?: string;
  onPass: (hadMistake: boolean) => void;
  onMiss: () => void;
  onSkip: () => void;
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

  const accentColor = passed ? '#10B981' : close ? '#F59E0B' : '#EF4444';
  const needed = Math.max(0, PASS_THRESHOLD_PERCENT - clamped);

  const thresholdAngleRad =
    ((PASS_THRESHOLD_PERCENT / 100) * 360 - 90) * (Math.PI / 180);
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
            stroke="#262626"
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
          <line
            x1={tickInnerX}
            y1={tickInnerY}
            x2={tickOuterX}
            y2={tickOuterY}
            stroke="#FFFFFF"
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
          <span className="mt-0.5 font-mono text-[10px] text-[#B3B3B3]">
            out of 100
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2.5 text-center sm:text-left">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-between">
          <span className="text-sm font-semibold" style={{ color: accentColor }}>
            {passed
              ? 'Pronunciation passed'
              : close
                ? `Close — ${needed}% short of ${PASS_THRESHOLD_PERCENT}%`
                : `Try again — ${needed}% short of ${PASS_THRESHOLD_PERCENT}%`}
          </span>
          <span className="font-mono text-[11px] text-[#B3B3B3]">
            Best: {bestScorePercent}% / Goal: {PASS_THRESHOLD_PERCENT}%
          </span>
        </div>

        <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#000000] ring-1 ring-[#262626]">
          <div
            className="h-full rounded-full transition-all duration-700 ease-out"
            style={{ width: `${clamped}%`, backgroundColor: accentColor }}
          />
          <div
            className="absolute inset-y-0 w-0.5 bg-[#FFFFFF]/85"
            style={{ left: `${PASS_THRESHOLD_PERCENT}%` }}
            title={`${PASS_THRESHOLD_PERCENT}% target`}
          />
        </div>

        <div className="flex justify-between font-mono text-[10px] text-[#B3B3B3]">
          <span>0%</span>
          <span>Goal: {PASS_THRESHOLD_PERCENT}%</span>
          <span>100%</span>
        </div>
      </div>
    </div>
  );
}

export function SpeakDrill({
  item,
  scriptMode,
  defaultSpeed = 'normal',
  badgeLabel = 'Step 2 · Optional Speaking Check',
  onPass,
  onMiss,
  onSkip,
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
        <p className="text-xs font-semibold text-[#F59E0B]">
          {formatScriptCopy(badgeLabel, scriptMode)}
        </p>

        <div className="mt-3 space-y-1.5">
          {(scriptMode === 'cyrillic' || scriptMode === 'dual') && (
            <h2 className="font-serif text-4xl font-semibold tracking-tight text-[#FFFFFF]">
              {target.cyrillic}
            </h2>
          )}
          {(scriptMode === 'latin' || scriptMode === 'dual') && (
            <p
              className={
                scriptMode === 'dual'
                  ? 'font-serif text-xl text-[#B3B3B3]'
                  : 'font-serif text-4xl font-semibold tracking-tight text-[#FFFFFF]'
              }
            >
              {target.latin}
            </p>
          )}
          <p className="text-sm text-[#B3B3B3]">
            {target.english}
            {item.text.ipa_hint && (
              <span className="ml-2 font-mono text-xs text-[#B3B3B3]">
                {item.text.ipa_hint}
              </span>
            )}
          </p>
        </div>

        {item.note && (
          <p className="mx-auto mt-3.5 max-w-lg rounded-xl border border-[#262626] bg-[#000000] px-4 py-2.5 text-xs leading-relaxed text-[#B3B3B3]">
            {formatScriptCopy(item.note, scriptMode)}
          </p>
        )}
      </div>

      <AudioBar
        audioKey={item.audio_key}
        fallbackText={target.cyrillic}
        autoPlay
        defaultSpeed={defaultSpeed}
        voice={item.voice}
      />

      {!canContinue && (
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => void handleToggleMic()}
            disabled={!speechSupported}
            className={`flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-xl px-5 text-sm font-bold transition-all active:scale-[0.985] sm:max-w-xs ${
              isListening
                ? 'border border-[#EF4444] bg-[#EF4444]/15 text-[#FCA5A5]'
                : speechSupported
                  ? 'bg-[#F59E0B] text-[#000000] hover:bg-[#FBBF24]'
                  : 'cursor-not-allowed border border-[#262626] bg-[#161616] text-[#B3B3B3]'
            }`}
          >
            {isListening ? (
              <span className="inline-flex h-3.5 items-end gap-[2px]" aria-hidden="true">
                <span className="slovo-wave-bar h-3.5 w-[2.5px] rounded-full bg-current" />
                <span
                  className="slovo-wave-bar h-3.5 w-[2.5px] rounded-full bg-current"
                  style={{ animationDelay: '150ms' }}
                />
                <span
                  className="slovo-wave-bar h-3.5 w-[2.5px] rounded-full bg-current"
                  style={{ animationDelay: '300ms' }}
                />
              </span>
            ) : (
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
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
            <p className="font-mono text-xs text-[#B3B3B3]">
              Hearing: “{interimText}”
            </p>
          )}

          {errorMsg && (
            <p className="text-center text-xs text-[#F59E0B]">{errorMsg}</p>
          )}
        </div>
      )}

      {gradeResult && (
        <div
          className={`slovo-fade-up space-y-4 rounded-2xl border p-4 sm:p-5 ${
            gradeResult.canAdvance
              ? 'border-[#10B981]/50 bg-[#10B981]/10'
              : gradeResult.grade === 'close'
                ? 'border-[#F59E0B]/50 bg-[#F59E0B]/10'
                : 'border-[#EF4444]/50 bg-[#EF4444]/10'
          }`}
        >
          <PronunciationGauge
            scorePercent={gradeResult.scorePercent}
            bestScorePercent={bestScorePercent}
          />

          <p className="border-t border-[#262626] pt-3 text-xs leading-relaxed text-[#FFFFFF]">
            {gradeResult.feedbackTip}
          </p>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-xs text-[#B3B3B3]">Heard:</span>
            <span className="font-mono tracking-wide">
              {gradeResult.diff.map((tok, i) => {
                if (tok.status === 'match') {
                  return (
                    <span key={i} className="text-[#34D399]">
                      {tok.char}
                    </span>
                  );
                }
                if (tok.status === 'mismatch') {
                  return (
                    <span
                      key={i}
                      className="rounded bg-[#F59E0B]/25 px-0.5 text-[#FBBF24] underline decoration-[#F59E0B]"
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
                      className="rounded bg-[#EF4444]/20 px-0.5 text-[#FCA5A5]"
                      title={`Missing "${tok.expected}"`}
                    >
                      [{tok.char}]
                    </span>
                  );
                }
                return (
                  <span key={i} className="text-[#FCA5A5] line-through">
                    {tok.char}
                  </span>
                );
              })}
            </span>
            {!gradeResult.canAdvance && (
              <span className="text-xs text-[#B3B3B3]">
                → Target:{' '}
                <strong className="font-mono text-[#FFFFFF]">
                  {gradeResult.normalizedTarget}
                </strong>
              </span>
            )}
          </div>

          {recordedUrl && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[#262626] pt-3">
              <span className="text-xs text-[#B3B3B3]">Compare:</span>
              <button
                type="button"
                onClick={() => void playAudioUrl(recordedUrl)}
                className="min-h-[40px] rounded-lg border border-[#262626] bg-[#000000] px-3 text-xs font-medium text-[#FFFFFF] hover:border-[#404040]"
              >
                Play My Voice
              </button>
              <button
                type="button"
                onClick={() =>
                  void playItemAudio(item.audio_key, 'normal', target.cyrillic)
                }
                className="min-h-[40px] rounded-lg border border-[#262626] bg-[#000000] px-3 text-xs font-medium text-[#FFFFFF] hover:border-[#404040]"
              >
                Play 1.0x
              </button>
              <button
                type="button"
                onClick={() =>
                  void playItemAudio(item.audio_key, 'slow', target.cyrillic)
                }
                className="min-h-[40px] rounded-lg border border-[#262626] bg-[#000000] px-3 text-xs font-medium text-[#FFFFFF] hover:border-[#404040]"
              >
                Slow 0.7x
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
            className="min-h-[52px] flex-1 rounded-xl bg-[#F59E0B] text-sm font-bold text-[#000000] transition-all active:scale-[0.985] hover:bg-[#FBBF24]"
          >
            Continue → <span className="ml-1 text-xs opacity-75">(Enter)</span>
          </button>
          <button
            type="button"
            onClick={() => void handleToggleMic()}
            disabled={!speechSupported || isListening}
            className="min-h-[52px] rounded-xl border border-[#262626] bg-[#161616] px-4 text-xs font-semibold text-[#B3B3B3] transition-colors hover:border-[#404040] hover:text-[#FFFFFF] disabled:opacity-40"
          >
            Speak Again
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 border-t border-[#262626] pt-4">
          <button
            type="button"
            onClick={() => {
              captureRef.current?.stop();
              onSkip();
            }}
            className="min-h-[48px] w-full rounded-xl border border-[#262626] bg-[#161616] px-4 text-sm font-semibold text-[#FFFFFF] transition-colors hover:border-[#F59E0B]/70 hover:text-[#F59E0B] sm:w-auto sm:min-w-[240px]"
          >
            Can&apos;t speak now? Skip →
          </button>
          <p className="text-center text-[11px] text-[#B3B3B3]">
            You can also turn on Quiet Mode in Settings to skip speaking checks automatically.
          </p>
        </div>
      )}
    </div>
  );
}
