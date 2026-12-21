import { stopCurrentAudio } from './audioPlayer';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart?: (() => void) | null;
  onaudiostart?: (() => void) | null;
  onspeechstart?: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isMediaRecorderSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

/**
 * Mobile browsers (Android Chrome, iOS Safari, WebViews) enforce an exclusive
 * hardware microphone session. Running getUserMedia (MediaRecorder) alongside
 * SpeechRecognition steals the mic on mobile and causes silent recognition
 * failures. Keep SpeechRecognition exclusive on mobile/touch devices.
 */
export function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile|IEMobile|Opera Mini/i.test(ua)) {
    return true;
  }
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    navigator.maxTouchPoints > 1 &&
    window.matchMedia('(pointer: coarse)').matches
  ) {
    return true;
  }
  return false;
}

export interface SpeechCaptureCallbacks {
  onTranscripts: (alternatives: string[]) => void;
  onInterim?: (transcript: string) => void;
  onReady?: () => void;
  onSpeechStart?: () => void;
  onAudioRecorded?: (blobUrl: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

export interface SpeechCaptureHandle {
  stop: () => void;
}

const MAX_CAPTURE_MS = 10000;
const FALLBACK_LANGS = ['sr-RS', 'sr', 'hr-HR'];

/**
 * Starts a Serbian Web Speech API session synchronously inside the user's tap
 * handler (critical for iOS Safari and Android Chrome user-gesture rules).
 *
 * Key mobile fixes:
 * - Stops any active lesson <audio> playback first so the OS audio session
 *   releases cleanly for microphone input.
 * - Never calls `await getUserMedia()` before `recognition.start()` (preserves
 *   the synchronous user gesture and avoids hardware mic lock on Android/iOS).
 * - Automatically falls back from `sr-RS` to `sr` if the device lacks the
 *   regional tag.
 * - Falls back to grading captured interim hypotheses when mobile engines end
 *   before emitting a final result on short single words.
 */
export function startSpeechCapture(
  callbacks: SpeechCaptureCallbacks
): SpeechCaptureHandle {
  // Always release any active lesson playback before opening the microphone
  stopCurrentAudio();

  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    callbacks.onError(
      'Automatic speech scoring is unavailable in this browser. Use "Record & Compare" below or skip.'
    );
    callbacks.onEnd();
    return { stop: () => {} };
  }

  const mobile = isMobileBrowser();
  let mediaStream: MediaStream | null = null;
  let mediaRecorder: MediaRecorder | null = null;
  const audioChunks: Blob[] = [];

  let activeRecognition: SpeechRecognitionLike | null = null;
  let finished = false;
  let manuallyStopped = false;
  let langAttemptIdx = 0;
  let guardTimer: number | null = null;
  let lastInterimAlternatives: string[] = [];

  const clearGuardTimer = () => {
    if (guardTimer !== null) {
      window.clearTimeout(guardTimer);
      guardTimer = null;
    }
  };

  const stopRecorder = () => {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      try {
        mediaRecorder.stop();
      } catch {
        // Ignore stop race conditions
      }
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach((track) => track.stop());
      mediaStream = null;
    }
  };

  // On desktop only, optionally attach MediaRecorder AFTER SpeechRecognition
  // has started so it never blocks the user gesture or locks a mobile mic.
  const maybeStartDesktopRecorder = () => {
    if (mobile || !isMediaRecorderSupported() || !callbacks.onAudioRecorded) {
      return;
    }
    navigator.mediaDevices
      .getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      .then((stream) => {
        if (finished || manuallyStopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mediaStream = stream;
        const preferredTypes = [
          'audio/webm;codecs=opus',
          'audio/webm',
          'audio/mp4',
        ];
        const mimeType = preferredTypes.find((t) =>
          MediaRecorder.isTypeSupported(t)
        );
        mediaRecorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);

        mediaRecorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            audioChunks.push(ev.data);
          }
        };

        mediaRecorder.onstop = () => {
          if (audioChunks.length > 0 && callbacks.onAudioRecorded) {
            const blob = new Blob(audioChunks, {
              type: mediaRecorder?.mimeType || 'audio/webm',
            });
            const url = URL.createObjectURL(blob);
            callbacks.onAudioRecorded(url);
          }
        };

        mediaRecorder.start();
      })
      .catch(() => {
        // Continue normally with Web Speech API alone
      });
  };

  const launchRecognition = (langCode: string) => {
    const recognition = new Ctor();
    activeRecognition = recognition;
    recognition.lang = langCode;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 5;

    recognition.onstart = () => {
      callbacks.onReady?.();
    };

    recognition.onaudiostart = () => {
      callbacks.onReady?.();
    };

    recognition.onspeechstart = () => {
      callbacks.onSpeechStart?.();
    };

    recognition.onresult = (event) => {
      const finalResults: SpeechRecognitionResultLike[] = [];
      const interimParts: string[] = [];

      for (let idx = 0; idx < event.results.length; idx++) {
        const res = event.results[idx];
        if (!res) continue;
        if (res.isFinal === false) {
          const text = res[0]?.transcript?.trim();
          if (text) interimParts.push(text);
          const alts: string[] = [];
          for (let a = 0; a < res.length; a++) {
            const t = res[a]?.transcript?.trim();
            if (t) alts.push(t);
          }
          if (alts.length > 0) lastInterimAlternatives = alts;
        } else {
          finalResults.push(res);
        }
      }

      if (interimParts.length > 0 && callbacks.onInterim) {
        callbacks.onInterim(interimParts.join(' '));
      }

      if (finalResults.length === 0) {
        return;
      }

      const candidateMap = new Map<string, number>();
      const combinedTop = finalResults
        .map((r) => r[0]?.transcript?.trim() ?? '')
        .filter(Boolean)
        .join(' ')
        .trim();
      if (combinedTop) {
        candidateMap.set(combinedTop, finalResults[0]?.[0]?.confidence ?? 1);
      }

      if (finalResults.length === 1) {
        const firstResult = finalResults[0];
        for (let i = 0; i < firstResult.length; i++) {
          const alt = firstResult[i];
          const transcript = alt?.transcript?.trim();
          if (transcript && !candidateMap.has(transcript)) {
            candidateMap.set(transcript, alt.confidence ?? 0);
          }
        }
      } else {
        const lastIdx = finalResults.length - 1;
        const prefix = finalResults
          .slice(0, lastIdx)
          .map((r) => r[0]?.transcript?.trim() ?? '')
          .filter(Boolean)
          .join(' ');
        const lastResult = finalResults[lastIdx];
        for (let i = 0; i < lastResult.length; i++) {
          const alt = lastResult[i];
          const tail = alt?.transcript?.trim();
          if (!tail) continue;
          const merged = prefix ? `${prefix} ${tail}` : tail;
          if (!candidateMap.has(merged)) {
            candidateMap.set(merged, alt.confidence ?? 0);
          }
        }
      }

      const alternatives = Array.from(candidateMap.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([text]) => text)
        .slice(0, 5);

      clearGuardTimer();
      stopRecorder();
      if (!finished) {
        finished = true;
        callbacks.onTranscripts(alternatives);
      }
    };

    recognition.onerror = (event) => {
      // Retry with generic 'sr' tag if 'sr-RS' is not supported by this mobile OS
      if (
        event.error === 'language-not-supported' &&
        langAttemptIdx + 1 < FALLBACK_LANGS.length &&
        !manuallyStopped
      ) {
        langAttemptIdx += 1;
        try {
          recognition.abort();
        } catch {
          // Ignore
        }
        launchRecognition(FALLBACK_LANGS[langAttemptIdx]);
        return;
      }

      clearGuardTimer();
      stopRecorder();
      if (!finished) {
        finished = true;
        if (lastInterimAlternatives.length > 0 && (event.error === 'aborted' || event.error === 'no-speech')) {
          callbacks.onTranscripts(lastInterimAlternatives);
          return;
        }
        if (manuallyStopped) {
          return;
        }
        const friendlyMap: Record<string, string> = {
          'no-speech':
            'No voice heard. Tap Speak, wait for "Speak now", and say the word clearly.',
          'not-allowed':
            'Microphone blocked. Allow microphone permission in your browser settings.',
          'service-not-allowed':
            'Speech recognition is restricted in this browser. Try Chrome/Safari or use Record & Compare.',
          'audio-capture':
            'Microphone is busy or unavailable. Close other audio apps and try again.',
          network: 'Speech recognition needs an active internet connection.',
          'language-not-supported':
            'Serbian speech recognition is not installed on this device. Use Record & Compare or Skip.',
        };
        callbacks.onError(
          friendlyMap[event.error] ?? `Speech recognition error: ${event.error}`
        );
      }
    };

    recognition.onend = () => {
      // Ignore onend from an aborted first-attempt language retry
      if (activeRecognition !== recognition) return;
      clearGuardTimer();
      stopRecorder();
      if (!finished) {
        finished = true;
        if (lastInterimAlternatives.length > 0) {
          callbacks.onTranscripts(lastInterimAlternatives);
        } else if (!manuallyStopped) {
          callbacks.onError(
            "Didn't catch that. Tap Speak, wait a beat, then say the word clearly."
          );
        }
      }
      callbacks.onEnd();
    };

    try {
      recognition.start();
    } catch {
      clearGuardTimer();
      stopRecorder();
      if (!finished) {
        finished = true;
        callbacks.onError('Could not start microphone. Tap Speak again.');
      }
      callbacks.onEnd();
    }
  };

  guardTimer = window.setTimeout(() => {
    try {
      activeRecognition?.stop();
    } catch {
      // Ignore
    }
    stopRecorder();
  }, MAX_CAPTURE_MS);

  launchRecognition(FALLBACK_LANGS[0]);
  maybeStartDesktopRecorder();

  return {
    stop: () => {
      manuallyStopped = true;
      clearGuardTimer();
      try {
        activeRecognition?.stop();
      } catch {
        // Ignore
      }
      stopRecorder();
    },
  };
}

export interface VoiceRecordCallbacks {
  onReady?: () => void;
  onRecorded: (blobUrl: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

/**
 * Pure MediaRecorder fallback for mobile browsers without Web Speech API
 * (e.g., Chrome/Firefox on iOS, Firefox Android) so learners can still record
 * and compare their voice directly against the native Serbian audio.
 */
export function startVoiceRecordingOnly(
  callbacks: VoiceRecordCallbacks
): SpeechCaptureHandle {
  stopCurrentAudio();

  if (!isMediaRecorderSupported()) {
    callbacks.onError('Microphone recording is not supported in this browser.');
    callbacks.onEnd();
    return { stop: () => {} };
  }

  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let stopped = false;
  let autoStopTimer: number | null = null;
  const chunks: Blob[] = [];

  const cleanup = () => {
    if (autoStopTimer !== null) {
      window.clearTimeout(autoStopTimer);
      autoStopTimer = null;
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
  };

  navigator.mediaDevices
    .getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    })
    .then((mediaStream) => {
      if (stopped) {
        mediaStream.getTracks().forEach((t) => t.stop());
        callbacks.onEnd();
        return;
      }
      stream = mediaStream;
      const preferred = [
        'audio/mp4',
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
      ];
      const mimeType =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? preferred.find((t) => MediaRecorder.isTypeSupported(t))
          : undefined;
      recorder = mimeType
        ? new MediaRecorder(mediaStream, { mimeType })
        : new MediaRecorder(mediaStream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = () => {
        cleanup();
        if (chunks.length > 0) {
          const blob = new Blob(chunks, {
            type: chunks[0]?.type || recorder?.mimeType || 'audio/mp4',
          });
          callbacks.onRecorded(URL.createObjectURL(blob));
        } else {
          callbacks.onError('No audio captured. Tap Record and try again.');
        }
        callbacks.onEnd();
      };

      recorder.onerror = () => {
        cleanup();
        callbacks.onError('Recording failed. Please check mic permissions.');
        callbacks.onEnd();
      };

      // Use a 250ms timeslice so short mobile taps always flush audio chunks
      recorder.start(250);
      callbacks.onReady?.();

      autoStopTimer = window.setTimeout(() => {
        if (recorder && recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch {
            cleanup();
            callbacks.onEnd();
          }
        }
      }, 6000);
    })
    .catch(() => {
      cleanup();
      callbacks.onError(
        'Microphone permission denied. Allow mic access in browser settings.'
      );
      callbacks.onEnd();
    });

  return {
    stop: () => {
      stopped = true;
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          cleanup();
          callbacks.onEnd();
        }
      } else {
        cleanup();
        callbacks.onEnd();
      }
    },
  };
}
