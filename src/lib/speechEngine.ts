interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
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
  onAudioRecorded?: (blobUrl: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

export interface SpeechCaptureHandle {
  stop: () => void;
}

/**
 * Starts a simultaneous Serbian Web Speech API session (sr-RS, maxAlternatives=3)
 * and local MediaRecorder capture for A/B voice comparison against native audio.
 */
export async function startSpeechCapture(
  callbacks: SpeechCaptureCallbacks
): Promise<SpeechCaptureHandle> {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    callbacks.onError(
      'Web Speech API is unavailable in this browser. Use Chrome/Edge or tap Self-Verify.'
    );
    callbacks.onEnd();
    return { stop: () => {} };
  }

  let mediaStream: MediaStream | null = null;
  let mediaRecorder: MediaRecorder | null = null;
  const audioChunks: Blob[] = [];
  let finished = false;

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
  recognition.interimResults = false;
  recognition.maxAlternatives = 3;

  recognition.onresult = (event) => {
    const alternatives: string[] = [];
    const firstResult = event.results[0];
    if (firstResult) {
      for (let i = 0; i < firstResult.length; i++) {
        const transcript = firstResult[i]?.transcript?.trim();
        if (transcript) {
          alternatives.push(transcript);
        }
      }
    }
    stopRecorder();
    if (!finished) {
      finished = true;
      callbacks.onTranscripts(alternatives);
    }
  };

  recognition.onerror = (event) => {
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
    stopRecorder();
    callbacks.onEnd();
  };

  try {
    recognition.start();
  } catch {
    stopRecorder();
    callbacks.onError('Could not start speech recognition. Please try again.');
    callbacks.onEnd();
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore
      }
      stopRecorder();
    },
  };
}
