import { useCallback, useEffect, useMemo, useState } from 'react';
import type { UnitData } from '../types/curriculum';
import type { UserProgressState } from '../lib/storageService';
import { loadAllActiveUnits } from '../data/curriculumLoader';
import {
  playItemAudio,
  stopCurrentAudio,
  type AudioSpeed,
} from '../lib/audioPlayer';
import {
  extractLearnedVocabulary,
  matchesVocabQuery,
  type LearnedLetterEntry,
} from '../lib/serbian/learnedVocabulary';
import { getWordVisual } from '../lib/serbian/wordVisuals';
import { SoundWave } from '../components/AudioBar';
import { WordImage } from '../components/WordImage';

interface LearnedProps {
  progress: UserProgressState;
  userEmail: string | null;
  isGuest: boolean;
  onStartUnit: (unitId: string) => void;
  onBackToToday: () => void;
  onOpenAuthModal: () => void;
}

type LearnedTab = 'words' | 'azbuka';

function SpeakerIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
}

export function Learned({
  progress,
  userEmail,
  isGuest,
  onStartUnit,
  onBackToToday,
  onOpenAuthModal,
}: LearnedProps) {
  const [units, setUnits] = useState<UnitData[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<LearnedTab>('words');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [playingTag, setPlayingTag] = useState<string | null>(null);
  const [selectedLetter, setSelectedLetter] = useState<LearnedLetterEntry | null>(
    null
  );

  useEffect(() => {
    let mounted = true;
    loadAllActiveUnits().then((loaded) => {
      if (!mounted) return;
      setUnits(loaded);
      setLoading(false);
    });
    return () => {
      mounted = false;
      stopCurrentAudio();
    };
  }, []);

  const vocab = useMemo(
    () => extractLearnedVocabulary(units, progress),
    [units, progress]
  );

  const availableLevels = useMemo(() => {
    const lvls = Array.from(new Set(vocab.words.map((w) => w.level)));
    return lvls;
  }, [vocab.words]);

  const filteredWords = useMemo(() => {
    return vocab.words.filter((w) => {
      if (levelFilter !== 'ALL' && w.level !== levelFilter) return false;
      return matchesVocabQuery(searchQuery, {
        cyrillic: w.cyrillic,
        latin: w.latin,
        english: w.english,
        extra: `${w.serial} ${w.level} ${w.unitId}`,
      });
    });
  }, [levelFilter, searchQuery, vocab.words]);

  const handlePlay = useCallback(
    async (
      tag: string,
      audioKey: string,
      speed: AudioSpeed,
      fallbackText: string
    ) => {
      setPlayingTag(tag);
      await playItemAudio(audioKey, speed, fallbackText);
      setPlayingTag((curr) => (curr === tag ? null : curr));
    },
    []
  );

  const handleTapLetterTile = (entry: LearnedLetterEntry) => {
    if (!entry.learned) return;
    setSelectedLetter(entry);
    void handlePlay(
      `tile:${entry.id}:normal`,
      entry.primaryAudioKey,
      'normal',
      entry.primaryWordCyrillic
    );
  };

  const hasAnyLearned = vocab.words.length > 0 || vocab.letters.length > 0;
  const letterPct = Math.round(
    (vocab.letters.length / Math.max(1, vocab.totalAzbukaLetters)) * 100
  );

  return (
    <main className="slovo-fade-up mx-auto max-w-4xl space-y-5 px-4 py-6 pb-24 sm:py-8 sm:pb-12">
      {/* Compact Visual Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 text-2xl"
            aria-hidden="true"
          >
            📚
          </span>
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#FFFFFF]">
              My Words
            </h1>
            <p className="text-xs text-[#B3B3B3]">
              <span className="font-semibold text-[#FFFFFF] tabular-nums">
                {vocab.words.length}
              </span>{' '}
              {vocab.words.length === 1 ? 'word' : 'words'} ·{' '}
              <span className="font-semibold text-[#F59E0B] tabular-nums">
                {vocab.letters.length}/{vocab.totalAzbukaLetters}
              </span>{' '}
              {vocab.letters.length === 1 ? 'letter' : 'letters'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBackToToday}
          className="min-h-[44px] shrink-0 rounded-xl border border-[#262626] bg-[#0D0D0D] px-4 text-xs font-semibold text-[#FFFFFF] transition-colors hover:border-[#404040] hover:bg-[#161616]"
        >
          ← Back
        </button>
      </div>

      {isGuest && !userEmail && hasAnyLearned && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#F59E0B]/40 bg-[#0D0D0D] px-4 py-2">
          <p className="text-xs text-[#B3B3B3]">
            <span className="font-semibold text-[#F59E0B]">Guest mode</span> — your words are not saved.{' '}
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="inline-flex min-h-[44px] items-center font-semibold text-[#F59E0B] underline underline-offset-4 hover:text-[#FBBF24]"
            >
              Log in to save
            </button>
          </p>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#262626] bg-[#0D0D0D] p-10 text-center text-sm text-[#B3B3B3]">
          Loading...
        </div>
      ) : !hasAnyLearned ? (
        <section className="rounded-3xl border border-[#262626] bg-[#0D0D0D] p-8 text-center sm:p-10">
          <div
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 text-3xl"
            aria-hidden="true"
          >
            🔤
          </div>
          <h2 className="mt-4 font-display text-xl font-extrabold text-[#FFFFFF]">
            Start your first word
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#B3B3B3]">
            Every letter and word you learn shows up here with Serbian audio.
          </p>
          <button
            type="button"
            onClick={() => onStartUnit('A0-U01')}
            className="slovo-tactile mt-6 inline-flex min-h-[52px] items-center justify-center rounded-2xl border-b-[#B45309] bg-[#F59E0B] px-7 text-sm font-extrabold text-[#000000] hover:bg-[#FBBF24]"
          >
            Start Lesson →
          </button>
        </section>
      ) : (
        <>
          {/* Clean 2-Tab Switcher (Words vs Azbuka — ZERO duplication!) */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="tablist"
              aria-label="Learned view"
              className="grid grid-cols-2 gap-1 rounded-2xl border border-[#262626] bg-[#0D0D0D] p-1 sm:inline-grid sm:w-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'words'}
                onClick={() => setActiveTab('words')}
                className={`min-h-[44px] rounded-xl px-5 text-sm font-bold transition-colors ${
                  activeTab === 'words'
                    ? 'bg-[#F59E0B] text-[#000000]'
                    : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                }`}
              >
                Words ({vocab.words.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'azbuka'}
                onClick={() => setActiveTab('azbuka')}
                className={`min-h-[44px] rounded-xl px-5 text-sm font-bold transition-colors ${
                  activeTab === 'azbuka'
                    ? 'bg-[#F59E0B] text-[#000000]'
                    : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                }`}
              >
                А–Ш ({vocab.letters.length}/30)
              </button>
            </div>

            {activeTab === 'words' && (
              <div className="relative flex-1 sm:max-w-xs">
                <label htmlFor="learned-search" className="sr-only">
                  Search words
                </label>
                <span
                  className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm text-[#A3A3A3]"
                  aria-hidden="true"
                >
                  🔍
                </span>
                <input
                  id="learned-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search word..."
                  className="min-h-[46px] w-full rounded-2xl border border-[#262626] bg-[#0D0D0D] pl-10 pr-11 text-base text-[#FFFFFF] placeholder-[#A3A3A3] focus:border-[#F59E0B] sm:text-sm"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute inset-y-0 right-0.5 my-auto flex h-11 w-11 items-center justify-center rounded-xl text-sm text-[#B3B3B3] hover:text-[#FFFFFF]"
                  >
                    ×
                  </button>
                )}
              </div>
            )}
          </div>

          {/* TAB 1: Clutter-Free Serial-Numbered Unique Words List (1 word = 1 row) */}
          {activeTab === 'words' && (
            <section aria-label="Learned Words List" className="space-y-3">
              {availableLevels.length > 1 && (
                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="group"
                  aria-label="Filter learned words by CEFR level"
                >
                  {['ALL', ...availableLevels].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setLevelFilter(lvl)}
                      aria-pressed={levelFilter === lvl}
                      className={`min-h-[44px] min-w-[44px] rounded-xl px-3.5 text-xs font-bold transition-colors ${
                        levelFilter === lvl
                          ? 'bg-[#F59E0B] text-[#000000]'
                          : 'border border-[#262626] bg-[#0D0D0D] text-[#B3B3B3] hover:border-[#404040] hover:text-[#FFFFFF]'
                      }`}
                    >
                      {lvl === 'ALL' ? 'All levels' : lvl}
                    </button>
                  ))}
                </div>
              )}

              {filteredWords.length === 0 ? (
                <div className="rounded-2xl border border-[#262626] bg-[#0D0D0D] p-8 text-center text-sm text-[#B3B3B3]">
                  No words found for “{searchQuery}”.
                </div>
              ) : (
                <ol className="divide-y divide-[#1E1E1E] overflow-hidden rounded-3xl border border-[#262626] bg-[#0D0D0D]">
                  {filteredWords.map((word) => {
                    const normTag = `word:${word.id}:normal`;
                    const slowTag = `word:${word.id}:slow`;
                    const isNormPlaying = playingTag === normTag;
                    const isSlowPlaying = playingTag === slowTag;

                    return (
                      <li
                        key={word.id}
                        className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[#141414] sm:flex-row sm:items-center sm:gap-4 sm:px-5"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
                          {/* Proper Serial Number (1, 2, 3...) */}
                          <span
                            className="w-6 shrink-0 text-right text-xs font-bold text-[#A3A3A3] tabular-nums sm:w-7"
                            aria-label={`Word ${word.serial}`}
                          >
                            {word.serial}
                          </span>

                          {/* Visual Word Artwork (256x256 WebP with emoji fallback) */}
                          <WordImage
                            audioKey={word.imageKey}
                            alt={word.english}
                            size="sm"
                            fallback={
                              <span
                                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#262626] bg-[#000000] text-xl"
                                aria-hidden="true"
                              >
                                {word.visual}
                              </span>
                            }
                          />

                          {/* Cyrillic + Latin + English (Full readable width on mobile & desktop) */}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                              <span className="font-display text-lg font-extrabold leading-tight text-[#FFFFFF] sm:text-xl">
                                {word.cyrillic}
                              </span>
                              <span className="text-sm font-semibold text-[#D4D4D4]">
                                {word.latin}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs leading-snug text-[#B3B3B3]">
                              {word.english}
                            </p>
                          </div>
                        </div>

                        {/* Authentic Serbian Audio Controls (Speaker + Turtle Slow) */}
                        <div className="flex shrink-0 items-center gap-2 pl-9 sm:pl-0">
                          <button
                            type="button"
                            onClick={() =>
                              void handlePlay(
                                normTag,
                                word.audioKey,
                                'normal',
                                word.cyrillic
                              )
                            }
                            aria-label={`Play normal Serbian audio for ${word.cyrillic} (${word.latin})`}
                            aria-pressed={isNormPlaying}
                            className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border px-3 text-xs font-bold transition-all active:scale-95 sm:h-11 sm:w-11 sm:flex-none sm:px-0 ${
                              isNormPlaying
                                ? 'border-[#F59E0B] bg-[#F59E0B] text-[#000000]'
                                : 'border-[#262626] bg-[#161616] text-[#F59E0B] hover:border-[#F59E0B]'
                            }`}
                          >
                            {isNormPlaying ? (
                              <SoundWave active />
                            ) : (
                              <SpeakerIcon className="h-4 w-4" />
                            )}
                            <span className="sm:hidden">1.0x</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void handlePlay(
                                slowTag,
                                word.audioKey,
                                'slow',
                                word.cyrillic
                              )
                            }
                            aria-label={`Play slow 0.7x Serbian audio for ${word.cyrillic} (${word.latin})`}
                            aria-pressed={isSlowPlaying}
                            title="Slow 0.7x"
                            className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl border px-3 text-xs font-bold transition-all active:scale-95 sm:h-11 sm:w-11 sm:flex-none sm:px-0 sm:text-base ${
                              isSlowPlaying
                                ? 'border-[#F59E0B] bg-[#F59E0B] text-[#000000]'
                                : 'border-[#262626] bg-[#161616] text-[#B3B3B3] hover:border-[#F59E0B]/70'
                            }`}
                          >
                            {isSlowPlaying ? (
                              <SoundWave active />
                            ) : (
                              <span aria-hidden="true">🐢</span>
                            )}
                            <span className="sm:hidden">0.7x</span>
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          )}

          {/* TAB 2: Clean Visual 30-Letter Azbuka Soundboard (1–30, zero repeated cards!) */}
          {activeTab === 'azbuka' && (
            <section aria-label="Serbian Azbuka Soundboard" className="space-y-4">
              {/* Progress Bar */}
              <div className="rounded-2xl border border-[#262626] bg-[#0D0D0D] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#FFFFFF]">
                    Azbuka Progress
                  </span>
                  <span className="font-bold text-[#F59E0B] tabular-nums">
                    {vocab.letters.length} / {vocab.totalAzbukaLetters} ({letterPct}%)
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#161616]">
                  <div
                    className="h-full rounded-full bg-[#F59E0B] transition-all duration-500"
                    style={{ width: `${letterPct}%` }}
                  />
                </div>
              </div>

              {/* Compact Audio Spotlight when a letter tile is tapped */}
              {selectedLetter && (
                <div className="slovo-fade-up flex items-center justify-between gap-3 rounded-2xl border border-[#F59E0B]/50 bg-[#0D0D0D] px-4 py-3">
                  <div className="flex items-center gap-3">
                    <WordImage
                      audioKey={selectedLetter.primaryAudioKey}
                      alt={selectedLetter.primaryWordEnglish}
                      size="sm"
                      fallback={
                        <span
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#262626] bg-[#000000] text-xl"
                          aria-hidden="true"
                        >
                          {getWordVisual(selectedLetter.primaryWordCyrillic)}
                        </span>
                      }
                    />
                    <div>
                      <p className="font-display text-lg font-extrabold text-[#FFFFFF]">
                        {selectedLetter.letter.upper_cyrillic}{' '}
                        {selectedLetter.letter.lower_cyrillic}{' '}
                        <span className="text-[#F59E0B]">
                          · {selectedLetter.letter.upper_latin}
                        </span>
                      </p>
                      <p className="text-xs text-[#B3B3B3]">
                        {selectedLetter.primaryWordCyrillic} ·{' '}
                        {selectedLetter.primaryWordLatin} ·{' '}
                        {selectedLetter.primaryWordEnglish}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void handlePlay(
                          `spot:${selectedLetter.id}:normal`,
                          selectedLetter.primaryAudioKey,
                          'normal',
                          selectedLetter.primaryWordCyrillic
                        )
                      }
                      aria-label={`Play ${selectedLetter.primaryWordCyrillic}`}
                      className={`flex h-11 w-11 items-center justify-center rounded-xl border ${
                        playingTag === `spot:${selectedLetter.id}:normal`
                          ? 'border-[#F59E0B] bg-[#F59E0B] text-[#000000]'
                          : 'border-[#262626] bg-[#161616] text-[#F59E0B]'
                      }`}
                    >
                      {playingTag === `spot:${selectedLetter.id}:normal` ? (
                        <SoundWave active />
                      ) : (
                        <SpeakerIcon className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handlePlay(
                          `spot:${selectedLetter.id}:slow`,
                          selectedLetter.primaryAudioKey,
                          'slow',
                          selectedLetter.primaryWordCyrillic
                        )
                      }
                      aria-label={`Play ${selectedLetter.primaryWordCyrillic} slowly`}
                      className={`flex h-11 w-11 items-center justify-center rounded-xl border text-base ${
                        playingTag === `spot:${selectedLetter.id}:slow`
                          ? 'border-[#F59E0B] bg-[#F59E0B] text-[#000000]'
                          : 'border-[#262626] bg-[#161616] text-[#B3B3B3]'
                      }`}
                    >
                      {playingTag === `spot:${selectedLetter.id}:slow` ? (
                        <SoundWave active />
                      ) : (
                        <span aria-hidden="true">🐢</span>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* 30-Letter Visual Numbered Tile Grid */}
              <div className="grid grid-cols-5 gap-2.5 sm:grid-cols-6">
                {vocab.allLetters.map((entry) => {
                  const isPlaying = playingTag === `tile:${entry.id}:normal`;
                  const isSelected = selectedLetter?.id === entry.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      disabled={!entry.learned}
                      onClick={() => handleTapLetterTile(entry)}
                      aria-label={
                        entry.learned
                          ? `${entry.letter.index}. ${entry.letter.upper_cyrillic} (${entry.letter.upper_latin}) — tap to listen`
                          : `${entry.letter.index}. ${entry.letter.upper_cyrillic} — not learned yet`
                      }
                      className={`relative flex min-h-[76px] flex-col items-center justify-center rounded-2xl border p-2 transition-all ${
                        entry.learned
                          ? isPlaying
                            ? 'border-[#F59E0B] bg-[#F59E0B] text-[#000000]'
                            : isSelected
                              ? 'border-[#F59E0B] bg-[#161616] text-[#FFFFFF]'
                              : 'border-[#262626] bg-[#0D0D0D] text-[#FFFFFF] hover:border-[#F59E0B]/70 active:scale-95'
                          : 'cursor-not-allowed border-[#171717] bg-[#060606] text-[#404040]'
                      }`}
                    >
                      <span
                        className={`absolute left-2 top-1.5 text-xs font-bold tabular-nums ${
                          isPlaying
                            ? 'text-[#000000]/75'
                            : entry.learned
                              ? 'text-[#A3A3A3]'
                              : 'text-[#666666]'
                        }`}
                      >
                        {entry.letter.index}
                      </span>

                      {entry.learned && (
                        <span
                          className={`absolute right-2 top-1.5 ${
                            isPlaying ? 'text-[#000000]' : 'text-[#F59E0B]'
                          }`}
                          aria-hidden="true"
                        >
                          <SpeakerIcon className="h-3.5 w-3.5" />
                        </span>
                      )}

                      <span className="mt-3 font-display text-2xl font-extrabold leading-none">
                        {entry.letter.upper_cyrillic}
                      </span>
                      <span
                        className={`mt-1 text-xs font-semibold ${
                          isPlaying
                            ? 'text-[#000000]/80'
                            : entry.learned
                              ? 'text-[#B3B3B3]'
                              : 'text-[#666666]'
                        }`}
                      >
                        {entry.letter.upper_latin}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
