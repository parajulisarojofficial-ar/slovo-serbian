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
  badgeLabel = 'Listen, speak, and verify',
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

      {!passed && (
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
              {isListening ? 'Listening (sr-RS)... Tap to stop' : 'Speak Now (sr-RS)'}
            </span>
          </button>

          {errorMsg && (
            <p className="text-center text-xs text-[#E8C078]">{errorMsg}</p>
          )}
        </div>
      )}

      {gradeResult && (
        <div
          className={`rounded-2xl border p-4 ${
            gradeResult.grade === 'pass'
              ? 'border-[#6FB587]/45 bg-[#6FB587]/10'
              : gradeResult.grade === 'close'
                ? 'border-[#D9A14A]/45 bg-[#D9A14A]/10'
                : 'border-[#D96B6B]/45 bg-[#D96B6B]/10'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span
              className={`font-semibold ${
                gradeResult.grade === 'pass'
                  ? 'text-[#6FB587]'
                  : gradeResult.grade === 'close'
                    ? 'text-[#E8C078]'
                    : 'text-[#E8A0A0]'
              }`}
            >
              {gradeResult.grade === 'pass'
                ? 'Pronunciation passed'
                : gradeResult.grade === 'close'
                  ? 'Close — check sound details'
                  : 'Try again (replaying 0.7x)'}
            </span>
            <span className="font-mono text-[#A89F94]">
              {Math.round(gradeResult.score * 100)}% match
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-sm">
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
            {gradeResult.grade !== 'pass' && (
              <span className="text-xs text-[#A89F94]">
                → Target:{' '}
                <strong className="font-mono text-[#F3EFEA]">
                  {gradeResult.normalizedTarget}
                </strong>
              </span>
            )}
          </div>

          {recordedUrl && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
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
            </div>
          )}
        </div>
      )}

      {passed ? (
        <button
          type="button"
          onClick={() => onPass(failedAttempts > 0)}
          className="w-full rounded-xl bg-[#F3EFEA] py-3.5 text-sm font-semibold text-[#0B0A09] transition-all active:scale-[0.985] hover:bg-white"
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
              className="rounded-xl border border-[#26221E] bg-[#0B0A09] px-4 py-2 text-xs font-medium text-[#A89F94] transition-colors hover:border-[#3D362F] hover:text-[#F3EFEA]"
            >
              Skip / Mark Self-Verified
            </button>
          </div>
        )
      )}
    </div>
  );
}
