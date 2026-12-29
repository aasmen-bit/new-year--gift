import { boy01Animations, boy02Animations, girl02Animations, poseAnimations, type AnimationDef } from './animations';
import crossed from './img/girl-01/crossed.webp';
import hair from './img/girl-01/hair.webp';
import hands from './img/girl-01/hands.webp';
import hip from './img/girl-01/hip.webp';
import peace from './img/girl-01/peace.webp';
import pocket from './img/girl-01/pocket.webp';
import stand from './img/girl-01/stand.webp';
import wink from './img/girl-01/wink.webp';
import b1Stand from './img/boy-01/stand.webp';
import b1Crossed from './img/boy-01/crossed.webp';
import b1Neck from './img/boy-01/neck.webp';
import b1Side from './img/boy-01/side.webp';
import b1Walk from './img/boy-01/walk.webp';
import b1Sit from './img/boy-01/sit.webp';
import b1Squat from './img/boy-01/squat.webp';
import b1Flex from './img/boy-01/flex.webp';
import b1Blink from './img/boy-01/blink.webp';
import b2Stand from './img/boy-02/stand.webp';
import b2Crossed from './img/boy-02/crossed.webp';
import b2Blink from './img/boy-02/blink.webp';
import g2Stand from './img/girl-02/stand.webp';
import g2Ear from './img/girl-02/ear.webp';
import g2Peace from './img/girl-02/peace.webp';
import g2Kick from './img/girl-02/kick.webp';
import g2Shy from './img/girl-02/shy.webp';
import g2Blink from './img/girl-02/blink.webp';

export type Gender = 'male' | 'female';

export interface Character {
  /** Уникальный и неизменный: по нему запоминается выбор. */
  id: string;
  name: string;
  gender: Gender;
  /** Порядок в своей категории: меньше — раньше. */
  order: number;
  description?: string;
  /** Исходные «Характер» и «Манера общения» (то, как написаны реплики персонажа); в редакторе их можно переписать. */
  traits?: { character: string; manner: string };
  /** Подробности, собранные из правок редактора (roster.tsx); у исходных персонажей их нет. */
  info?: { long: string; character: string; manner: string; extras: string };
  /** Подписи карточки из редактора; пусто — стандартные. */
  chip?: string;
  badge?: string;
  /** Скрыт от посетителей (редактор). */
  hidden?: boolean;
  /** Кадры (позы). Обязателен `stand` — он показывается в покое; без остальных работает только лёгкое покачивание. */
  frames: Record<string, string> & { stand: string };
  /** Ширина и высота кадров в пикселях: от них зависят пропорции, изображение не растягивается. */
  size: [number, number];
  /** Доступные анимации. Пусто — персонаж просто стоит и покачивается. */
  animations: AnimationDef[];
  /**
   * «Каркас» кадра `stand`: голова отделяется от тела по линии шеи и двигается сама (поворот, наклон, кивок),
   * а поверх неё иногда накладывается слой с закрытыми глазами. Без `rig` кадр `stand` просто неподвижная картинка.
   * Числа — доли кадра; их печатает design/make_avatars.py.
   */
  rig?: Rig;
}

export interface Rig {
  /** Линия отделения головы: доля высоты кадра сверху (через шею, ниже подбородка). */
  cut: number;
  /** Точка вращения головы по горизонтали: доля ширины кадра (центр шеи). */
  pivotX: number;
  /** Прозрачный слой «глаза закрыты» того же размера, что и кадр. */
  blink?: string;
}

export const categories: { id: Gender; label: string; single: string; empty: string }[] = [
  { id: 'male', label: 'Мужские персонажи', single: 'Мужской персонаж', empty: 'Персонажи скоро появятся' },
  { id: 'female', label: 'Женские персонажи', single: 'Женский персонаж', empty: 'Персонажи скоро появятся' },
];

/**
 * Все персонажи. Новый добавляется одной записью — меню, счётчик, стрелки и сохранение выбора менять не нужно.
 * Инструкция: README, раздел «Аватар».
 */
export const characters: Character[] = [
  {
    id: 'girl-01',
    name: 'Девушка в белой рубашке',
    gender: 'female',
    order: 1,
    description: 'Белая рубашка, чёрная юбка и белые кроссовки',
    traits: { character: 'Мягкая, дружелюбная, немного застенчивая', manner: 'Говорит тихо и тепло, иногда стесняется' },
    frames: { stand, hip, crossed, hair, hands, peace, pocket, wink },
    size: [231, 610],
    animations: poseAnimations,
  },
  {
    id: 'boy-01',
    name: 'Парень в белой рубашке',
    gender: 'male',
    order: 1,
    description: 'Белая рубашка с коротким рукавом, чёрные брюки и белые кроссовки',
    traits: { character: 'Спокойный и уверенный', manner: 'Говорит ровно и немногословно' },
    frames: { stand: b1Stand, crossed: b1Crossed, neck: b1Neck, side: b1Side, walk: b1Walk, sit: b1Sit, squat: b1Squat, flex: b1Flex },
    size: [518, 974],
    animations: boy01Animations,
    rig: { cut: 0.1889, pivotX: 0.5019, blink: b1Blink },
  },
  {
    id: 'boy-02',
    name: 'Парень в куртке с нашивками',
    gender: 'male',
    order: 2,
    description: 'Чёрная куртка с нашивками, тёмные джинсы и кроссовки',
    traits: { character: 'Весёлый, активный, шутливый', manner: 'Любит шутки и неожиданные сравнения' },
    frames: { stand: b2Stand, crossed: b2Crossed },
    size: [356, 1002],
    animations: boy02Animations,
    rig: { cut: 0.1617, pivotX: 0.5478, blink: b2Blink },
  },
  {
    id: 'girl-02',
    name: 'Девушка с рыжими волосами',
    gender: 'female',
    order: 2,
    description: 'Розовая футболка, белая куртка, широкие джинсы и очки в волосах',
    traits: { character: 'Энергичная и любознательная', manner: 'Говорит быстро, с восклицаниями' },
    frames: { stand: g2Stand, ear: g2Ear, peace: g2Peace, kick: g2Kick, shy: g2Shy },
    size: [364, 932],
    animations: girl02Animations,
    rig: { cut: 0.1781, pivotX: 0.5934, blink: g2Blink },
  },
];

/** Показывается, пока посетитель ничего не выбирал. */
export const DEFAULT_CHARACTER_ID = 'girl-01';

export const findCharacter = (id: string | null | undefined) => characters.find((c) => c.id === id);

export const inCategory = (gender: Gender) =>
  characters.filter((c) => c.gender === gender).sort((a, b) => a.order - b.order);
