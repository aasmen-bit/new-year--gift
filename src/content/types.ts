import type { CompanionSettings } from './companion';
import type { SleeperSettings } from './sleeper';
import type { AvatarSettings } from './avatars';
import type { SurpriseSettings } from './surprise';

export type AnswerType = 'number' | 'text' | 'date';

export interface Question {
  id: string;
  prompt: string;
  type: AnswerType;
  /** Допустимые варианты ответа. Посетителю не показываются. */
  answers: string[];
}

export type PhotoAspect = 'original' | '4/5' | '3/4' | '1/1' | '4/3';

export interface PhotoSettings {
  assetId: string | null;
  frame: 'arch' | 'soft';
  aspect: PhotoAspect;
  zoom: number; // 1..3
  x: number; // 0..100, смещение кадра
  y: number;
}

export type CatMood = 'neutral' | 'happy' | 'sad' | 'celebrate';

export type ToyShape = 'ball' | 'star' | 'heart' | 'bell' | 'snowflake' | 'gift';

export interface Toy {
  id: string;
  name: string;
  shape: ToyShape;
  color: string;
  imageId: string | null;
  sectionId: string;
  visible: boolean;
}

export interface Section {
  id: string;
  title: string;
  text: string;
  imageIds: string[];
}

export interface Letter {
  id: string;
  text: string;
  imageIds: string[];
}

export interface LettersSettings {
  /** Раздел, вместо обычной страницы которого показываются конверты. */
  sectionId: string;
  finaleTitle: string;
  finaleText: string;
  items: Letter[];
}

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';

export interface YearEvent {
  id: string;
  title: string;
  /** ГГГГ-ММ-ДД или пустая строка. */
  date: string;
  /** ЧЧ:ММ, не обязательно. */
  time: string;
  text: string;
  imageIds: string[];
  /** 'auto' — сезон определяется по дате. */
  season: Season | 'auto';
}

export interface YearSettings {
  /** Раздел, вместо обычной страницы которого показывается хронология. */
  sectionId: string;
  events: YearEvent[];
}

export interface PuzzlePhoto {
  id: string;
  title: string;
  /** Загруженный файл. Если его нет, берётся встроенный рисунок `builtin`. */
  assetId: string | null;
  builtin: string;
  /** Выключенная фотография остаётся в редакторе, но в галерее её нет. */
  enabled: boolean;
  /** Точка кадра при обрезке до квадрата, 0..100 (50/50 — по центру). */
  x: number;
  y: number;
}

export interface PuzzleSettings {
  /** Раздел, вместо обычной страницы которого показывается головоломка. */
  sectionId: string;
  photos: PuzzlePhoto[];
  /** Поздравление после сборки. */
  winTitle: string;
  winText: string;
}

export type { AvatarSettings };

export interface SiteContent {
  version: 1;
  intro: {
    title: string;
    subtitle: string;
    photo: PhotoSettings;
    questions: Question[];
    buttonLabel: string;
    wrongText: string;
    emptyText: string;
    rightText: string;
    successText: string;
  };
  cat: { images: Record<CatMood, string | null> };
  home: {
    title: string;
    greeting: string;
    backgroundImageId: string | null;
    toys: Toy[];
    sections: Section[];
  };
  flowers: {
    /** 0.6..1.4 — множитель размера стаи (чем больше, тем плотнее). */
    density: number;
    /** Длительность падения в секундах. */
    fallSeconds: number;
    colors: string[];
    customImageIds: string[];
  };
  letters: LettersSettings;
  year: YearSettings;
  avatar: AvatarSettings;
  companion: CompanionSettings;
  puzzle: PuzzleSettings;
  sleeper: SleeperSettings;
  surprise: SurpriseSettings;
  /** Пароль редактора: хранится только хеш. Пустые строки — пароль не задан. */
  lock: { salt: string; hash: string };
  showEditorButton: boolean;
}
