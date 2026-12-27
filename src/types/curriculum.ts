export type CEFRLevel = 'A0' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export type ScriptMode = 'cyrillic' | 'latin' | 'dual';
export type DrillType = 'study' | 'speak' | 'fill_blank' | 'sound_trap';

export interface BilingualText {
  cyrillic: string;
  latin: string;
  english: string;
  ipa_hint?: string;
}

export interface FillBlankOptionSpec {
  cyrillic: string;
  latin: string;
  english?: string;
}

export interface FillBlankSpec {
  prompt_cyrillic: string;
  prompt_latin: string;
  answer_cyrillic: string;
  answer_latin: string;
  target_script: 'cyrillic' | 'latin' | 'active';
  require_speak_after: boolean;
  hint?: string;
  sentence_english?: string;
  options?: FillBlankOptionSpec[];
  explanation?: string;
}

export interface SoundTrapSpec {
  options: Array<{
    cyrillic: string;
    latin: string;
    english: string;
    audio_key: string;
  }>;
  correct_index: number;
  prompt?: string;
  explanation?: string;
}

export interface LetterPracticeWord {
  cyrillic: string;
  latin: string;
  english: string;
  ipa_hint?: string;
  audio_key: string;
  voice: 'male' | 'female';
  highlight_cyrillic?: string;
  highlight_latin?: string;
}

export interface LetterSpec {
  index: number;
  total: number;
  upper_cyrillic: string;
  lower_cyrillic: string;
  upper_latin: string;
  lower_latin: string;
  sound_ipa: string;
  english_cue: string;
  category: 'vowel' | 'shared' | 'false_friend' | 'unique' | 'digraph';
  is_vowel: boolean;
  examples: LetterPracticeWord[];
}

export interface LessonItem {
  id: string;
  audio_key: string;
  image_key?: string;
  voice: 'male' | 'female';
  text: BilingualText;
  speak_target?: BilingualText;
  note?: string;
  drills: DrillType[];
  fill_blank?: FillBlankSpec;
  sound_trap?: SoundTrapSpec;
  letter?: LetterSpec;
}

export interface UnitData {
  unit_id: string;
  level: CEFRLevel;
  title: string;
  grammar_points: string[];
  items: LessonItem[];
}

export type UnitStatus = 'active' | 'coming_soon';

export interface SyllabusUnitMeta {
  unit_id: string;
  level: CEFRLevel;
  order: number;
  title: string;
  subtitle: string;
  status: UnitStatus;
  item_count?: number;
}

export interface SyllabusIndex {
  version: string;
  levels: Array<{
    level: CEFRLevel;
    name: string;
    description: string;
  }>;
  units: SyllabusUnitMeta[];
}
