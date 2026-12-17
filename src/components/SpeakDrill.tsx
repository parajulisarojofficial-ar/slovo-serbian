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

export function SpeakDrill({
  item,
  scriptMode,
  badgeLabel = 'Listen → Speak → Verify',
  onPass,
  onMiss,
}: SpeakDrillProps) {
  const target = item.speak_target ?? item.text;
  const [isListening, setIsListening] = useState(false);
  const [gradeResult, setGradeResult] = useState<PhoneticGradeResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [passed, setPassed] = useState(false);
  const captureRef = useRef<SpeechCaptureHandle | null>(null);
  const speechSupported = isSpeechRecognitionSupported();

  const cleanupRecording = useCallback((prevUrl: string | null) => {
    if (prevUrl) {
      URL.revokeObjectURL(prevUrl);
    }
  }, []);

  useEffect(() => {
    setIsListening(false);
    setGradeResult(null);
    setErrorMsg(null);
    setFailedAttempts(0);
    setPassed(false);
    setRecordedUrl((prev) => {
      cleanupRecording(prev);
      return null;
    });
    return () => {
      captureRef.current?.stop();
    };
  }, [item.id, cleanupRecording]);

  useEffect(() => {
    if (!passed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        onPass(failedAttempts > 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [passed, failedAttempts, onPass]);

  const handleToggleMic = async () => {
    if (isListening) {
      captureRef.current?.stop();
      setIsListening(false);
      return;
    }

    setErrorMsg(null);
    setIsListening(true);

    captureRef.current = await startSpeechCapture({
      onTranscripts: (alternatives) => {
        const result = gradePronunciation(target.latin, alternatives);
        setGradeResult(result);

        if (result.grade === 'pass') {
          playPassChime();
          setPassed(true);
        } else if (result.grade === 'close') {
          playCloseChime();
          setFailedAttempts((n) => n + 1);
          onMiss();
        } else {
          playFailChime();
          setFailedAttempts((n) => n + 1);
          onMiss();
          // Automatically replay 0.7x slow native audio on fail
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
        setErrorMsg(msg);
        setFailedAttempts((n) => n + 1);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });
  };

  const showSelfVerifyOverride = !speechSupported || failedAttempts >= 3;

  return (
    <div className="space-y-6">
      <div className="text-center">
        <span className="inline-block rounded-full border border-[#1F1F1F] bg-black px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-[#8A8A8A]">
          {badgeLabel}
        </span>

        <div className="mt-4 space-y-1.5">
          {(scriptMode === 'cyrillic' || scriptMode === 'dual') && (
            <h2 className="text-4xl font-bold tracking-tight text-[#F5F5F5]">
              {target.cyrillic}
            </h2>
          )}
          {(scriptMode === 'latin' || scriptMode === 'dual') && (
            <p
              className={
                scriptMode === 'dual'
                  ? 'text-xl text-[#8A8A8A]'
                  : 'text-4xl font-bold tracking-tight text-[#F5F5F5]'
              }
            >
              {target.latin}
            </p>
          )}
          <p className="text-sm text-[#8A8A8A]">
            {target.english}
            {item.text.ipa_hint && (
              <span className="ml-2 font-mono text-xs text-[#666666]">
                {item.text.ipa_hint}
              </span>
            )}
          </p>
        </div>

        {item.note && (
          <p className="mx-auto mt-3 max-w-lg rounded-xl border border-[#1F1F1F] bg-black px-3.5 py-2.5 text-xs leading-relaxed text-[#A3A3A3]">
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

      {!passed && (
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={handleToggleMic}
            disabled={!speechSupported}
            className={`flex w-full items-center justify-center gap-2.5 rounded-xl py-4 text-sm font-semibold transition-all sm:max-w-xs ${
              isListening
                ? 'border border-[#EF4444] bg-[#EF4444]/15 text-[#FCA5A5]'
                : speechSupported
                  ? 'bg-white text-black hover:opacity-90'
                  : 'cursor-not-allowed border border-[#1F1F1F] bg-[#0D0D0D] text-[#666666]'
            }`}
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isListening ? 'animate-pulse bg-[#EF4444]' : 'bg-current'
              }`}
            />
            <span>{isListening ? 'Listening (sr-RS)... Tap to stop' : 'Speak Now (sr-RS)'}</span>
          </button>

          {errorMsg && (
            <p className="text-center text-xs text-[#F59E0B]">{errorMsg}</p>
          )}
        </div>
      )}

      {gradeResult && (
        <div
          className={`rounded-2xl border p-4 ${
            gradeResult.grade === 'pass'
              ? 'border-[#10B981]/50 bg-[#10B981]/10'
              : gradeResult.grade === 'close'
                ? 'border-[#F59E0B]/50 bg-[#F59E0B]/10'
                : 'border-[#EF4444]/50 bg-[#EF4444]/10'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span
              className={`font-semibold uppercase tracking-wider ${
                gradeResult.grade === 'pass'
                  ? 'text-[#10B981]'
                  : gradeResult.grade === 'close'
                    ? 'text-[#F59E0B]'
                    : 'text-[#EF4444]'
              }`}
            >
              {gradeResult.grade === 'pass'
                ? 'Pronunciation Passed'
                : gradeResult.grade === 'close'
                  ? 'Close — Check Sound Details'
                  : 'Try Again (Replaying 0.7x)'}
            </span>
            <span className="font-mono text-[#8A8A8A]">
              {Math.round(gradeResult.score * 100)}% match
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-xs text-[#8A8A8A]">Heard:</span>
            <span className="font-mono tracking-wide">
              {gradeResult.diff.map((tok, i) => {
                if (tok.status === 'match') {
                  return (
                    <span key={i} className="text-[#10B981]">
                      {tok.char}
                    </span>
                  );
                }
                if (tok.status === 'mismatch') {
                  return (
                    <span
                      key={i}
                      className="rounded bg-[#F59E0B]/25 px-0.5 text-[#F59E0B] underline decoration-[#F59E0B]"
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
                      className="rounded bg-[#EF4444]/20 px-0.5 text-[#EF4444]"
                      title={`Missing "${tok.expected}"`}
                    >
                      [{tok.char}]
                    </span>
                  );
                }
                return (
                  <span key={i} className="text-[#EF4444] line-through">
                    {tok.char}
                  </span>
                );
              })}
            </span>
            {gradeResult.grade !== 'pass' && (
              <span className="text-xs text-[#8A8A8A]">
                → Target:{' '}
                <strong className="font-mono text-[#F5F5F5]">
                  {gradeResult.normalizedTarget}
                </strong>
              </span>
            )}
          </div>

          {recordedUrl && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
              <span className="text-[11px] uppercase tracking-wider text-[#8A8A8A]">
                A/B Compare:
              </span>
              <button
                type="button"
                onClick={() => playAudioUrl(recordedUrl)}
                className="rounded-lg border border-[#1F1F1F] bg-black px-3 py-1.5 text-xs font-medium text-[#F5F5F5] hover:border-[#3A3A3A]"
              >
                Play My Voice
              </button>
              <button
                type="button"
                onClick={() => playItemAudio(item.audio_key, 'normal', target.cyrillic)}
                className="rounded-lg border border-[#1F1F1F] bg-black px-3 py-1.5 text-xs font-medium text-[#F5F5F5] hover:border-[#3A3A3A]"
              >
                Play Native 1.0x
              </button>
            </div>
          )}
        </div>
      )}

      {passed ? (
        <button
          type="button"
          onClick={() => onPass(failedAttempts > 0)}
          className="w-full rounded-xl bg-white py-3.5 text-sm font-semibold text-black transition-opacity hover:opacity-90"
        >
          Continue <span className="ml-1 text-xs opacity-60">(Enter)</span>
        </button>
      ) : (
        showSelfVerifyOverride && (
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={() => {
                playPassChime();
                onPass(true);
              }}
              className="rounded-xl border border-[#1F1F1F] bg-black px-4 py-2 text-xs font-medium text-[#8A8A8A] transition-colors hover:border-[#3A3A3A] hover:text-[#F5F5F5]"
            >
              Skip / Mark Self-Verified
            </button>
          </div>
        )
      )}
    </div>
  );
}
