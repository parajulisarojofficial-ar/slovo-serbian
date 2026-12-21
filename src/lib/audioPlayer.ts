export type AudioSpeed = 'normal' | 'slow';

let currentAudio: HTMLAudioElement | null = null;
let currentResolve: (() => void) | null = null;
let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function stopCurrentAudio(): void {
  if (currentAudio) {
    try {
      currentAudio.onended = null;
      currentAudio.onerror = null;
      currentAudio.pause();
      currentAudio.currentTime = 0;
      currentAudio.removeAttribute('src');
      currentAudio.load();
    } catch {
      // Ignore cleanup errors on mobile WebKit
    }
    currentAudio = null;
  }
  if (currentResolve) {
    const settle = currentResolve;
    currentResolve = null;
    settle();
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function speakWithBrowserFallback(text: string, speed: AudioSpeed): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
      resolve();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'sr-RS';
    utterance.rate = speed === 'slow' ? 0.7 : 1.0;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}

/**
 * Plays pre-generated static MP3 at /audio/{audioKey}_{speed}.mp3.
 * Falls back gracefully to browser sr-RS SpeechSynthesis if the MP3 has not
 * yet been generated locally, while never hijacking mobile autoplay blocks.
 */
export async function playItemAudio(
  audioKey: string,
  speed: AudioSpeed = 'normal',
  fallbackText?: string
): Promise<void> {
  stopCurrentAudio();
  const src = `/audio/${audioKey}_${speed}.mp3`;

  return new Promise((resolve) => {
    const audio = new Audio(src);
    audio.setAttribute('playsinline', 'true');
    currentAudio = audio;
    currentResolve = resolve;

    const finish = () => {
      if (currentAudio === audio) currentAudio = null;
      if (currentResolve === resolve) currentResolve = null;
      resolve();
    };

    audio.onended = finish;

    audio.onerror = () => {
      if (currentAudio !== audio) return;
      currentAudio = null;
      currentResolve = null;
      if (import.meta.env.DEV) {
        console.warn(
          `[Slovo] Audio file ${src} failed to load (404 or decode error); falling back to browser speechSynthesis.`
        );
      }
      if (fallbackText) {
        speakWithBrowserFallback(fallbackText, speed).then(resolve);
      } else {
        resolve();
      }
    };

    audio.play().catch((err: unknown) => {
      if (currentAudio !== audio) return;
      currentAudio = null;
      currentResolve = null;
      const errName =
        err && typeof err === 'object' && 'name' in err
          ? String((err as { name?: unknown }).name)
          : '';
      // Mobile browsers block uninitiated autoPlay with NotAllowedError.
      // Never fall back to robotic speechSynthesis on autoplay blocks or aborts.
      if (errName === 'NotAllowedError' || errName === 'AbortError') {
        resolve();
        return;
      }
      if (import.meta.env.DEV) {
        console.warn(
          `[Slovo] Audio playback failed for ${src}; falling back to browser speechSynthesis.`,
          err
        );
      }
      if (fallbackText) {
        speakWithBrowserFallback(fallbackText, speed).then(resolve);
      } else {
        resolve();
      }
    });
  });
}

export function playAudioUrl(url: string): Promise<void> {
  stopCurrentAudio();
  return new Promise((resolve) => {
    const audio = new Audio(url);
    audio.setAttribute('playsinline', 'true');
    currentAudio = audio;
    currentResolve = resolve;
    const finish = () => {
      if (currentAudio === audio) currentAudio = null;
      if (currentResolve === resolve) currentResolve = null;
      resolve();
    };
    audio.onended = finish;
    audio.onerror = finish;
    audio.play().catch(finish);
  });
}

function playToneSequence(
  notes: Array<{ freq: number; duration: number; delay: number; gain: number }>
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  for (const n of notes) {
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(n.freq, now + n.delay);
    gainNode.gain.setValueAtTime(0.0001, now + n.delay);
    gainNode.gain.exponentialRampToValueAtTime(n.gain, now + n.delay + 0.015);
    gainNode.gain.exponentialRampToValueAtTime(
      0.0001,
      now + n.delay + n.duration
    );
    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    osc.start(now + n.delay);
    osc.stop(now + n.delay + n.duration + 0.02);
  }
}

export function playPassChime(): void {
  playToneSequence([
    { freq: 587.33, duration: 0.11, delay: 0, gain: 0.08 },
    { freq: 880.0, duration: 0.18, delay: 0.09, gain: 0.09 },
  ]);
}

export function playCloseChime(): void {
  playToneSequence([
    { freq: 440.0, duration: 0.12, delay: 0, gain: 0.07 },
    { freq: 493.88, duration: 0.14, delay: 0.11, gain: 0.06 },
  ]);
}

export function playFailChime(): void {
  playToneSequence([
    { freq: 293.66, duration: 0.14, delay: 0, gain: 0.08 },
    { freq: 220.0, duration: 0.2, delay: 0.12, gain: 0.08 },
  ]);
}
