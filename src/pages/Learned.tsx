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
} from '../lib/serbian/learnedVocabulary';
import { SoundWave } from '../components/AudioBar';

interface LearnedProps {
  progress: UserProgressState;
  userEmail: string | null;
  isGuest: boolean;
  onStartUnit: (unitId: string) => void;
  onBackToToday: () => void;
  onOpenAuthModal: () => void;
}

type VocabTab = 'all' | 'letters' | 'words';

function SpeakerIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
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

const CATEGORY_LABEL: Record<string, string> = {
  vowel: 'Vowel',
  false_friend: 'False friend',
  shared: 'Shared',
  digraph: 'Digraph',
  unique: 'Unique',
};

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
  const [activeFilter, setActiveFilter] = useState<VocabTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [playingTag, setPlayingTag] = useState<string | null>(null);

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

  const filteredLetters = useMemo(() => {
    return vocab.letters.filter((entry) =>
      matchesVocabQuery(searchQuery, {
        cyrillic: `${entry.letter.upper_cyrillic} ${entry.letter.lower_cyrillic} ${entry.letter.examples.map((e) => e.cyrillic).join(' ')}`,
        latin: `${entry.letter.upper_latin} ${entry.letter.lower_latin} ${entry.letter.examples.map((e) => e.latin).join(' ')}`,
        english: `${entry.letter.english_cue} ${entry.letter.examples.map((e) => e.english).join(' ')}`,
        extra: entry.letter.sound_ipa,
      })
    );
  }, [searchQuery, vocab.letters]);

  const filteredWords = useMemo(() => {
    return vocab.words.filter((w) =>
      matchesVocabQuery(searchQuery, {
        cyrillic: w.cyrillic,
        latin: w.latin,
        english: w.english,
        extra: `${w.unitId} ${w.letterTag ?? ''}`,
      })
    );
  }, [searchQuery, vocab.words]);

  const handlePlay = useCallback(
    async (tag: string, audioKey: string, speed: AudioSpeed, fallbackText: string) => {
      setPlayingTag(tag);
      await playItemAudio(audioKey, speed, fallbackText);
      setPlayingTag((curr) => (curr === tag ? null : curr));
    },
    []
  );

  const hasAnyLearned = vocab.letters.length > 0 || vocab.words.length > 0;
  const letterPct = Math.round(
    (vocab.letters.length / Math.max(1, vocab.totalAzbukaLetters)) * 100
  );

  const showLetters = activeFilter === 'all' || activeFilter === 'letters';
  const showWords = activeFilter === 'all' || activeFilter === 'words';

  return (
    <main className="slovo-fade-up mx-auto max-w-4xl space-y-6 px-4 py-6 pb-24 sm:py-8 sm:pb-12">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#F59E0B]">
            Personal Vocabulary Bank
          </p>
          <h1 className="mt-0.5 font-serif text-2xl font-semibold tracking-tight text-[#FFFFFF] sm:text-3xl">
            Learned Letters &amp; Words
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#B3B3B3]">
            Every letter and word you have practiced — displayed in Cyrillic, Latin, and English with authentic Serbian audio.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToToday}
          className="min-h-[44px] shrink-0 rounded-xl border border-[#262626] bg-[#0D0D0D] px-4 text-xs font-semibold text-[#FFFFFF] transition-colors hover:border-[#404040] hover:bg-[#161616]"
        >
          ← Back to Today
        </button>
      </div>

      {isGuest && !userEmail && hasAnyLearned && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#F59E0B]/40 bg-[#0D0D0D] p-4 sm:flex-row sm:items-center">
          <p className="text-xs leading-relaxed text-[#B3B3B3]">
            <strong className="text-[#F59E0B]">Guest session:</strong> Log in or create an account to save these {vocab.letters.length} letters and {vocab.words.length} words permanently.
          </p>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="min-h-[42px] w-full shrink-0 rounded-xl bg-[#F59E0B] px-4 text-xs font-bold text-[#000000] transition-colors hover:bg-[#FBBF24] sm:w-auto"
          >
            Log In to Save
          </button>
        </div>
      )}

      {/* Summary Stats */}
      <section
        aria-label="Learned vocabulary summary"
        className="grid grid-cols-2 gap-3 sm:grid-cols-3"
      >
        <div className="rounded-2xl border border-[#262626] bg-[#0D0D0D] p-4">
          <p className="text-[11px] font-medium text-[#B3B3B3]">Azbuka letters</p>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <p className="font-serif text-2xl font-semibold text-[#FFFFFF]">
              {vocab.letters.length}
              <span className="text-sm font-normal text-[#B3B3B3]">
                /{vocab.totalAzbukaLetters}
              </span>
            </p>
            <span className="font-mono text-xs font-semibold text-[#F59E0B]">
              {letterPct}%
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#161616]">
            <div
              className="h-full rounded-full bg-[#F59E0B] transition-all duration-500"
              style={{ width: `${letterPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[#262626] bg-[#0D0D0D] p-4">
          <p className="text-[11px] font-medium text-[#B3B3B3]">
            Words &amp; phrases
          </p>
          <p className="mt-1 font-serif text-2xl font-semibold text-[#FFFFFF]">
            {vocab.words.length}
          </p>
          <p className="mt-2 text-[11px] text-[#B3B3B3]">
            Cyrillic · Latin · English
          </p>
        </div>

        <div className="col-span-2 rounded-2xl border border-[#262626] bg-[#0D0D0D] p-4 sm:col-span-1">
          <p className="text-[11px] font-medium text-[#B3B3B3]">
            Native pronunciation
          </p>
          <p className="mt-1 flex items-center gap-2 font-serif text-lg font-semibold text-[#FFFFFF]">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F59E0B]/15 text-[#F59E0B]">
              <SpeakerIcon className="h-4 w-4" />
            </span>
            <span>1.0x &amp; Slow 0.7x</span>
          </p>
          <p className="mt-2 text-[11px] text-[#B3B3B3]">
            Tap any speaker icon to listen
          </p>
        </div>
      </section>

      {loading ? (
        <div className="rounded-2xl border border-[#262626] bg-[#0D0D0D] p-10 text-center text-sm text-[#B3B3B3]">
          Loading your learned vocabulary...
        </div>
      ) : !hasAnyLearned ? (
        <section className="rounded-2xl border border-[#262626] bg-[#0D0D0D] p-8 text-center sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]">
            <SpeakerIcon className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-serif text-xl font-semibold text-[#FFFFFF]">
            No learned letters or words yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#B3B3B3]">
            Complete your first letter or word in A0-U01 and it will appear here automatically — with Cyrillic, Latin, English, and authentic Serbian audio ready to replay anytime.
          </p>
          <button
            type="button"
            onClick={() => onStartUnit('A0-U01')}
            className="mt-6 inline-flex min-h-[50px] items-center justify-center rounded-xl bg-[#F59E0B] px-6 text-sm font-bold text-[#000000] transition-colors hover:bg-[#FBBF24]"
          >
            Start A0-U01: The Serbian Azbuka →
          </button>
        </section>
      ) : (
        <>
          {/* Filter Tabs & Search */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="tablist"
              aria-label="Filter learned items"
              className="grid grid-cols-3 gap-1 rounded-xl border border-[#262626] bg-[#0D0D0D] p-1 sm:inline-flex"
            >
              {(
                [
                  { id: 'all', label: `All (${vocab.letters.length + vocab.words.length})` },
                  { id: 'letters', label: `Letters (${vocab.letters.length})` },
                  { id: 'words', label: `Words (${vocab.words.length})` },
                ] as Array<{ id: VocabTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeFilter === tab.id}
                  onClick={() => setActiveFilter(tab.id)}
                  className={`min-h-[40px] whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                    activeFilter === tab.id
                      ? 'bg-[#F59E0B] text-[#000000]'
                      : 'text-[#B3B3B3] hover:text-[#FFFFFF]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 sm:max-w-xs">
              <label htmlFor="learned-search" className="sr-only">
                Search learned letters and words
              </label>
              <input
                id="learned-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Cyrillic, Latin, or English..."
                className="min-h-[44px] w-full rounded-xl border border-[#262626] bg-[#0D0D0D] pl-3.5 pr-9 text-xs text-[#FFFFFF] placeholder-[#8A8A8A] focus:border-[#F59E0B]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute inset-y-0 right-1.5 my-auto flex h-8 w-8 items-center justify-center rounded-lg text-xs text-[#B3B3B3] hover:text-[#FFFFFF]"
                >
                  ×
                </button>
              )}
            </div>
          </div>

          {/* Learned Letters Section */}
          {showLetters && filteredLetters.length > 0 && (
            <section aria-label="Learned Azbuka Letters" className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h2 className="font-serif text-lg font-semibold text-[#FFFFFF]">
                  Learned Letters
                </h2>
                <span className="font-mono text-xs text-[#B3B3B3]">
                  {filteredLetters.length} shown
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredLetters.map((entry) => {
                  const { letter } = entry;
                  const mainTag = `letter:${entry.id}:normal`;
                  const isMainPlaying = playingTag === mainTag;

                  return (
                    <article
                      key={entry.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#262626] bg-[#0D0D0D] p-4 transition-colors hover:border-[#404040]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-serif text-3xl font-semibold leading-none text-[#FFFFFF]">
                              {letter.upper_cyrillic}{' '}
                              <span className="text-[#B3B3B3]">
                                {letter.lower_cyrillic}
                              </span>
                            </span>
                            <span className="rounded-md border border-[#262626] bg-[#161616] px-2 py-0.5 font-serif text-sm font-medium text-[#F59E0B]">
                              {letter.upper_latin} {letter.lower_latin}
                            </span>
                          </div>
                          <p className="mt-2 text-xs text-[#B3B3B3]">
                            <span className="mr-1.5 font-mono font-semibold text-[#FFFFFF]">
                              {letter.sound_ipa}
                            </span>
                            {letter.english_cue}
                          </p>
                          <span className="mt-1.5 inline-block rounded border border-[#262626] bg-[#161616] px-1.5 py-0.5 text-[10px] font-medium text-[#B3B3B3]">
                            {CATEGORY_LABEL[letter.category] ?? letter.category}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            void handlePlay(
                              mainTag,
                              entry.primaryAudioKey,
                              'normal',
                              entry.primaryWordCyrillic
                            )
                          }
                          aria-label={`Play Serbian pronunciation for letter ${letter.upper_cyrillic} / ${letter.upper_latin}`}
                          aria-pressed={isMainPlaying}
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-all active:scale-95 ${
                            isMainPlaying
                              ? 'border-[#F59E0B] bg-[#F59E0B] text-[#000000]'
                              : 'border-[#262626] bg-[#161616] text-[#F59E0B] hover:border-[#F59E0B]'
                          }`}
                        >
                          {isMainPlaying ? (
                            <SoundWave active />
                          ) : (
                            <SpeakerIcon className="h-4 w-4" />
                          )}
                        </button>
                      </div>

                      {/* Example words inside letter card */}
                      <div className="mt-3.5 space-y-1.5 border-t border-[#262626] pt-3">
                        {letter.examples.map((ex) => {
                          const exTag = `lex:${entry.id}:${ex.audio_key}:normal`;
                          const isExPlaying = playingTag === exTag;
                          return (
                            <div
                              key={ex.audio_key}
                              className="flex items-center justify-between gap-2 rounded-xl border border-[#1E1E1E] bg-[#000000] px-2.5 py-1.5"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs text-[#FFFFFF]">
                                  <span className="font-serif font-semibold">
                                    {ex.cyrillic}
                                  </span>
                                  <span className="mx-1.5 text-[#525252]">·</span>
                                  <span className="font-serif text-[#E5E5E5]">
                                    {ex.latin}
                                  </span>
                                </p>
                                <p className="truncate text-[11px] text-[#B3B3B3]">
                                  {ex.english}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  void handlePlay(
                                    exTag,
                                    ex.audio_key,
                                    'normal',
                                    ex.cyrillic
                                  )
                                }
                                aria-label={`Play pronunciation for ${ex.cyrillic} (${ex.latin})`}
                                aria-pressed={isExPlaying}
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                                  isExPlaying
                                    ? 'border-[#F59E0B] bg-[#F59E0B] text-[#000000]'
                                    : 'border-[#262626] bg-[#161616] text-[#FFFFFF] hover:border-[#F59E0B] hover:text-[#F59E0B]'
                                }`}
                              >
                                {isExPlaying ? (
                                  <SoundWave active />
                                ) : (
                                  <SpeakerIcon className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Learned Words & Phrases Section */}
          {showWords && filteredWords.length > 0 && (
            <section aria-label="Learned Serbian Words and Phrases" className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h2 className="font-serif text-lg font-semibold text-[#FFFFFF]">
                  Learned Words &amp; Phrases
                </h2>
                <span className="font-mono text-xs text-[#B3B3B3]">
                  {filteredWords.length} shown
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filteredWords.map((word) => {
                  const normTag = `word:${word.id}:normal`;
                  const slowTag = `word:${word.id}:slow`;
                  const isNormPlaying = playingTag === normTag;
                  const isSlowPlaying = playingTag === slowTag;

                  return (
                    <article
                      key={word.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-[#262626] bg-[#0D0D0D] p-4 transition-colors hover:border-[#404040] hover:bg-[#121212]"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#161616] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#F59E0B]">
                            {word.unitId}
                          </span>
                          {word.letterTag && (
                            <span className="rounded border border-[#262626] px-1.5 py-0.5 font-mono text-[10px] text-[#B3B3B3]">
                              {word.letterTag}
                            </span>
                          )}
                          {word.ipaHint && (
                            <span className="font-mono text-[11px] text-[#8A8A8A]">
                              {word.ipaHint}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                          <h3 className="font-serif text-2xl font-semibold tracking-tight text-[#FFFFFF]">
                            {word.cyrillic}
                          </h3>
                          <span className="font-serif text-base text-[#E5E5E5]">
                            {word.latin}
                          </span>
                        </div>

                        <p className="text-xs font-medium text-[#B3B3B3]">
                          {word.english}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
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
                          aria-label={`Play 1.0x Serbian pronunciation for ${word.cyrillic} (${word.latin})`}
                          aria-pressed={isNormPlaying}
                          className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-all active:scale-95 ${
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
                          aria-label={`Play slow 0.7x pronunciation for ${word.cyrillic} (${word.latin})`}
                          aria-pressed={isSlowPlaying}
                          className={`flex h-11 items-center justify-center rounded-xl border px-2.5 font-mono text-xs transition-all active:scale-95 ${
                            isSlowPlaying
                              ? 'border-[#F59E0B] bg-[#F59E0B] font-bold text-[#000000]'
                              : 'border-[#262626] bg-[#161616] font-semibold text-[#B3B3B3] hover:border-[#F59E0B]/70 hover:text-[#FFFFFF]'
                          }`}
                        >
                          0.7x
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* No search matches */}
          {((showLetters && filteredLetters.length === 0) &&
            (showWords && filteredWords.length === 0)) ||
          (activeFilter === 'letters' && filteredLetters.length === 0) ||
          (activeFilter === 'words' && filteredWords.length === 0) ? (
            <div className="rounded-2xl border border-[#262626] bg-[#0D0D0D] p-8 text-center text-sm text-[#B3B3B3]">
              No learned items match “{searchQuery}”.
            </div>
          ) : null}
        </>
      )}
    </main>
  );
}
