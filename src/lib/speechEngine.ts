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

export interface SpeechCaptureCallbacks {
  onTranscripts: (alternatives: string[]) => void;
  onInterim?: (transcript: string) => void;
  onAudioRecorded?: (blobUrl: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

export interface SpeechCaptureHandle {
  stop: () => void;
}

const MAX_CAPTURE_MS = 8000;

/**
 * Starts a simultaneous Serbian Web Speech API session (sr-RS, maxAlternatives=5)
 * with live interim feedback and local MediaRecorder capture for A/B comparison.
 */
export async function startSpeechCapture(
  callbacks: SpeechCaptureCallbacks
): Promise<SpeechCaptureHandle> {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    callbacks.onError(
      'Speech recognition is unavailable in this browser. Open Slovo in Chrome, Edge, or Safari to test pronunciation (85% required).'
    );
    callbacks.onEnd();
    return { stop: () => {} };
  }

  let mediaStream: MediaStream | null = null;
  let mediaRecorder: MediaRecorder | null = null;
  const audioChunks: Blob[] = [];
  let finished = false;
  let guardTimer: number | null = null;
  // Latest interim hypotheses: used as a fallback when the browser ends the
  // session without ever emitting a final result (common for short words).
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

  if (isMediaRecorderSupported()) {
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t));
      mediaRecorder = mimeType
        ? new MediaRecorder(mediaStream, { mimeType })
        : new MediaRecorder(mediaStream);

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
    } catch {
      // Proceed with Web Speech API even if MediaRecorder capture fails
    }
  }

  const recognition = new Ctor();
  recognition.lang = 'sr-RS';
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 5;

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

    // Collect combined top phrase + per-alternative variants across segments
    const candidateMap = new Map<string, number>();
    const combinedTop = finalResults
      .map((r) => r[0]?.transcript?.trim() ?? '')
      .filter(Boolean)
      .join(' ')
      .trim();
    if (combinedTop) {
      candidateMap.set(combinedTop, finalResults[0]?.[0]?.confidence ?? 1);
    }

    // If multi-segment, also expand single-segment alternatives with the remaining prefix/suffix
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
    clearGuardTimer();
    stopRecorder();
    if (!finished) {
      finished = true;
      const friendlyMap: Record<string, string> = {
        'no-speech': 'No speech detected. Speak clearly closer to the mic.',
        'not-allowed': 'Microphone permission denied. Allow mic access in browser settings.',
        'audio-capture': 'No microphone found on this device.',
        network: 'Speech recognition requires an active internet connection.',
      };
      callbacks.onError(
        friendlyMap[event.error] ?? `Speech recognition error: ${event.error}`
      );
    }
  };

  recognition.onend = () => {
    clearGuardTimer();
    stopRecorder();
    if (!finished) {
      finished = true;
      if (lastInterimAlternatives.length > 0) {
        // Grade what the browser heard even though it never finalized it
        callbacks.onTranscripts(lastInterimAlternatives);
      } else {
        callbacks.onError(
          "Didn't catch that. Tap Speak, wait a moment, then say the word clearly."
        );
      }
    }
    callbacks.onEnd();
  };

  guardTimer = window.setTimeout(() => {
    try {
      recognition.stop();
    } catch {
      // Ignore
    }
    stopRecorder();
  }, MAX_CAPTURE_MS);

  try {
    recognition.start();
  } catch {
    clearGuardTimer();
    stopRecorder();
    callbacks.onError('Could not start speech recognition. Please try again.');
    callbacks.onEnd();
  }

  return {
    stop: () => {
      clearGuardTimer();
      try {
        recognition.stop();
      } catch {
        // Ignore
      }
      stopRecorder();
    },
  };
}
