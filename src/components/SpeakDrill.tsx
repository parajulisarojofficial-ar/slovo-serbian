import { useCallback, useEffect, useRef, useState } from 'react';
import type { LessonItem, ScriptMode } from '../types/curriculum';
import {
  playAudioUrl,
  playCloseChime,
  playFailChime,
  playItemAudio,
  playPassChime,
  stopCurrentAudio,
  type AudioSpeed,
} from '../lib/audioPlayer';
import {
  gradePronunciation,
  PASS_THRESHOLD_PERCENT,
  type PhoneticGradeResult,
} from '../lib/serbian/phoneticGrader';
import { formatScriptCopy } from '../lib/serbian/scriptFormat';
import { getWordVisual } from '../lib/serbian/wordVisuals';
import {
  isMediaRecorderSupported,
  isSpeechRecognitionSupported,
  startSpeechCapture,
  startVoiceRecordingOnly,
  type SpeechCaptureHandle,
} from '../lib/speechEngine';
import { AudioBar } from './AudioBar';
import { WordImage } from './WordImage';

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
            className="font-display text-2xl font-extrabold tabular-nums"
            style={{ color: accentColor }}
          >
            {clamped}%
          </span>
          <span className="mt-0.5 text-xs font-medium text-[#B3B3B3]">
            out of 100
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2.5 text-center sm:text-left">
        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-between">
          <span className="text-sm font-bold" style={{ color: accentColor }}>
            {passed
              ? 'Pronunciation passed'
              : close
                ? `Close — ${needed}% short of ${PASS_THRESHOLD_PERCENT}%`
                : `Try again — ${needed}% short of ${PASS_THRESHOLD_PERCENT}%`}
          </span>
          <span className="text-xs font-semibold text-[#B3B3B3] tabular-nums">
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

        <div className="flex justify-between text-xs font-semibold text-[#B3B3B3] tabular-nums">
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
  badgeLabel = 'Speak aloud',
  onPass,
  onMiss,
  onSkip,
}: SpeakDrillProps) {
  const target = item.speak_target ?? item.text;
  const [micState, setMicState] = useState<'idle' | 'starting' | 'ready' | 'hearing'>(
    'idle'
  );
  const [interimText, setInterimText] = useState('');
  const [gradeResult, setGradeResult] = useState<PhoneticGradeResult | null>(null);
  const [bestScorePercent, setBestScorePercent] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [usedFallbackRecorder, setUsedFallbackRecorder] = useState(false);

  const captureRef = useRef<SpeechCaptureHandle | null>(null);
  const speechSupported = isSpeechRecognitionSupported();
  const recorderSupported = isMediaRecorderSupported();
  const isListening = micState !== 'idle';

  const canContinue =
    bestScorePercent >= PASS_THRESHOLD_PERCENT ||
    (usedFallbackRecorder && Boolean(recordedUrl));

  const cleanupRecording = useCallback((prevUrl: string | null) => {
    if (prevUrl) {
      URL.revokeObjectURL(prevUrl);
    }
  }, []);

  useEffect(() => {
    setMicState('idle');
    setInterimText('');
    setGradeResult(null);
    setBestScorePercent(0);
    setErrorMsg(null);
    setFailedAttempts(0);
    setUsedFallbackRecorder(false);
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

  // Must remain synchronous (no async/await before startSpeechCapture)
  // so iOS Safari and Android Chrome preserve the user-gesture activation!
  const handleToggleMic = () => {
    if (isListening) {
      captureRef.current?.stop();
      setMicState('idle');
      return;
    }

    stopCurrentAudio();
    setErrorMsg(null);
    setInterimText('');

    if (speechSupported) {
      setMicState('starting');
      captureRef.current = startSpeechCapture({
        onReady: () => setMicState('ready'),
        onSpeechStart: () => setMicState('hearing'),
        onInterim: (partial) => {
          setMicState('hearing');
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
              void playItemAudio(item.audio_key, 'slow', target.cyrillic);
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
          setMicState('idle');
        },
      });
      return;
    }

    // Fallback for mobile browsers without Web Speech API (e.g. Chrome on iOS, Firefox Android)
    if (recorderSupported) {
      setMicState('starting');
      setUsedFallbackRecorder(true);
      captureRef.current = startVoiceRecordingOnly({
        onReady: () => setMicState('ready'),
        onRecorded: (url) => {
          playPassChime();
          setRecordedUrl((prev) => {
            cleanupRecording(prev);
            return url;
          });
        },
        onError: (msg) => {
          setErrorMsg(msg);
        },
        onEnd: () => {
          setMicState('idle');
        },
      });
    }
  };

  const handleManualRecordFallback = () => {
    if (isListening) {
      captureRef.current?.stop();
      setMicState('idle');
      return;
    }
    stopCurrentAudio();
    setErrorMsg(null);
    setMicState('starting');
    setUsedFallbackRecorder(true);
    captureRef.current = startVoiceRecordingOnly({
      onReady: () => setMicState('ready'),
      onRecorded: (url) => {
        playPassChime();
        setRecordedUrl((prev) => {
          cleanupRecording(prev);
          return url;
        });
      },
      onError: (msg) => setErrorMsg(msg),
      onEnd: () => setMicState('idle'),
    });
  };

  const micLabel =
    micState === 'starting'
      ? 'Opening mic...'
      : micState === 'ready'
        ? speechSupported && !usedFallbackRecorder
          ? 'Speak now... Tap to stop'
          : 'Recording... Tap to stop'
        : micState === 'hearing'
          ? 'Hearing you... Tap to stop'
          : speechSupported
            ? gradeResult
              ? 'Try Speaking Again'
              : 'Speak Now'
            : recorderSupported
              ? 'Record & Compare Voice'
              : 'Microphone Unavailable';

  return (
    <div className="space-y-3.5 sm:space-y-4">
      <div className="space-y-2.5 text-center">
        <p className="text-xs font-extrabold uppercase tracking-wide text-[#F59E0B]">
          {formatScriptCopy(badgeLabel, scriptMode)}
        </p>

        <div className="flex justify-center">
          <WordImage
            audioKey={item.image_key ?? item.audio_key}
            alt={target.english}
            size="md"
            fallback={
              <div
                className="flex h-24 w-24 items-center justify-center rounded-2xl border border-[#262626] bg-[#000000] text-4xl sm:h-28 sm:w-28"
                aria-hidden="true"
              >
                {getWordVisual(target.cyrillic)}
              </div>
            }
          />
        </div>

        <div className="space-y-1">
          {(scriptMode === 'cyrillic' || scriptMode === 'dual') && (
            <h2
              className={`font-display font-extrabold tracking-tight text-[#FFFFFF] ${
                target.cyrillic.length > 16
                  ? 'text-2xl leading-snug sm:text-3xl'
                  : 'text-3xl sm:text-4xl'
              }`}
            >
              {target.cyrillic}
            </h2>
          )}
          {(scriptMode === 'latin' || scriptMode === 'dual') && (
            <p
              className={
                scriptMode === 'dual'
                  ? target.latin.length > 16
                    ? 'font-display text-base font-semibold leading-snug text-[#B3B3B3] sm:text-lg'
                    : 'font-display text-lg font-semibold text-[#B3B3B3] sm:text-xl'
                  : target.latin.length > 16
                    ? 'font-display text-2xl font-extrabold leading-snug tracking-tight text-[#FFFFFF] sm:text-3xl'
                    : 'font-display text-3xl font-extrabold tracking-tight text-[#FFFFFF] sm:text-4xl'
              }
            >
              {target.latin}
            </p>
          )}
          <p className="text-sm font-medium text-[#B3B3B3]">{target.english}</p>
        </div>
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
            onClick={handleToggleMic}
            disabled={!speechSupported && !recorderSupported}
            className={`slovo-tactile flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl border px-5 font-display text-base font-extrabold sm:max-w-xs ${
              isListening
                ? 'border-[#EF4444] border-b-[#991B1B] bg-[#EF4444]/20 text-[#FCA5A5]'
                : speechSupported || recorderSupported
                  ? 'border-[#F59E0B] border-b-[#B45309] bg-[#F59E0B] text-[#000000] hover:bg-[#FBBF24]'
                  : 'cursor-not-allowed border-[#262626] bg-[#161616] text-[#B3B3B3]'
            }`}
          >
            {isListening ? (
              <span
                className="inline-flex h-3.5 items-end gap-[2px]"
                aria-hidden="true"
              >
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
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" x2="12" y1="19" y2="22" />
              </svg>
            )}
            <span>{micLabel}</span>
          </button>

          {!isListening && !gradeResult && speechSupported && (
            <p className="text-xs text-[#A3A3A3]">
              Serbian (sr-RS) · {PASS_THRESHOLD_PERCENT}% match to pass
            </p>
          )}

          {isListening && interimText && (
            <p className="text-xs font-medium text-[#B3B3B3]">
              Hearing: “{interimText}”
            </p>
          )}

          {(errorMsg || (failedAttempts >= 1 && speechSupported && recorderSupported && !isListening)) && (
            <div className="space-y-2 text-center">
              {errorMsg && <p className="text-xs text-[#F59E0B]">{errorMsg}</p>}
              {speechSupported && recorderSupported && !isListening && (
                <button
                  type="button"
                  onClick={handleManualRecordFallback}
                  className="min-h-[44px] rounded-xl border border-[#262626] bg-[#161616] px-4 text-xs font-semibold text-[#FFFFFF] hover:border-[#F59E0B]"
                >
                  Use Voice Recorder Instead
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {usedFallbackRecorder && recordedUrl && !gradeResult && (
        <div className="slovo-fade-up space-y-3 rounded-2xl border border-[#10B981]/50 bg-[#10B981]/10 p-4 text-center">
          <p className="text-sm font-bold text-[#34D399]">
            Voice recorded — compare with the native audio above
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => void playAudioUrl(recordedUrl)}
              className="min-h-[44px] rounded-xl bg-[#F59E0B] px-5 text-xs font-extrabold text-[#000000] hover:bg-[#FBBF24]"
            >
              ▶ Play My Voice
            </button>
            <button
              type="button"
              onClick={handleManualRecordFallback}
              className="min-h-[44px] rounded-xl border border-[#262626] bg-[#000000] px-4 text-xs font-semibold text-[#FFFFFF] hover:border-[#404040]"
            >
              Record Again
            </button>
          </div>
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
            <span className="font-semibold tracking-wide">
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
                <strong className="text-[#FFFFFF]">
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
                className="min-h-[40px] rounded-xl border border-[#262626] bg-[#000000] px-3 text-xs font-semibold text-[#FFFFFF] hover:border-[#404040]"
              >
                Play My Voice
              </button>
              <button
                type="button"
                onClick={() =>
                  void playItemAudio(item.audio_key, 'normal', target.cyrillic)
                }
                className="min-h-[40px] rounded-xl border border-[#262626] bg-[#000000] px-3 text-xs font-semibold text-[#FFFFFF] hover:border-[#404040]"
              >
                Play 1.0x
              </button>
              <button
                type="button"
                onClick={() =>
                  void playItemAudio(item.audio_key, 'slow', target.cyrillic)
                }
                className="min-h-[40px] rounded-xl border border-[#262626] bg-[#000000] px-3 text-xs font-semibold text-[#FFFFFF] hover:border-[#404040]"
              >
                Slow 0.7x
              </button>
            </div>
          )}
        </div>
      )}

      {canContinue ? (
        <div className="fixed inset-x-0 bottom-0 z-30 flex flex-col gap-2.5 border-t border-[#262626] bg-[#000000]/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md sm:static sm:inset-auto sm:flex-row sm:border-t-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
          <button
            type="button"
            onClick={() => onPass(failedAttempts > 0)}
            className="slovo-tactile min-h-[54px] flex-1 rounded-2xl border-b-[#B45309] bg-[#F59E0B] font-display text-base font-extrabold text-[#000000] hover:bg-[#FBBF24]"
          >
            Continue →
          </button>
          <button
            type="button"
            onClick={handleToggleMic}
            disabled={(!speechSupported && !recorderSupported) || isListening}
            className="min-h-[54px] rounded-2xl border border-[#262626] bg-[#161616] px-4 text-xs font-bold text-[#B3B3B3] transition-colors hover:border-[#404040] hover:text-[#FFFFFF] disabled:opacity-40"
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
            className="min-h-[48px] w-full rounded-2xl border border-[#262626] bg-[#161616] px-5 text-sm font-bold text-[#FFFFFF] transition-colors hover:border-[#F59E0B]/70 hover:text-[#F59E0B] sm:w-auto sm:min-w-[240px]"
          >
            Can&apos;t speak now? Skip →
          </button>
        </div>
      )}
    </div>
  );
}
