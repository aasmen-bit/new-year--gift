/**
 * Анимации персонажей. Это последовательности кадров (поз) персонажа:
 * показать кадр `frame` на `ms` миллисекунд, перейти к следующему.
 * Чтобы добавить новый вариант, достаточно описать его и указать в `animations` персонажа.
 */
export type AnimationKind = 'idle' | 'select' | 'demo' | 'state';

export interface Step {
  /** Имя кадра из `frames` персонажа. Если такого кадра нет, шаг пропускается. */
  frame: string;
  ms: number;
  /** Дополнительное движение всего тела поверх кадра. */
  fx?: 'hop';
  /** Поворот или наклон головы на этом шаге. Работает на кадре `stand` у персонажа с `rig` (см. characters.ts). */
  head?: HeadMove;
}

export type HeadMove = 'left' | 'right' | 'tilt-left' | 'tilt-right' | 'nod' | 'up';

export interface AnimationDef {
  id: string;
  kind: AnimationKind;
  steps: Step[];
}

/** Набор для персонажа со стандартными восемью позами (см. design/make_avatar.py). */
export const poseAnimations: AnimationDef[] = [
  // ожидание: по одному короткому эпизоду, между ними пауза
  { id: 'idle-hair', kind: 'idle', steps: [{ frame: 'hair', ms: 1900 }] },
  { id: 'idle-hip', kind: 'idle', steps: [{ frame: 'hip', ms: 2600 }] },
  { id: 'idle-hands', kind: 'idle', steps: [{ frame: 'hands', ms: 2200 }] },
  { id: 'idle-crossed', kind: 'idle', steps: [{ frame: 'crossed', ms: 2200 }] },
  { id: 'idle-pocket', kind: 'idle', steps: [{ frame: 'pocket', ms: 2600 }] },
  { id: 'idle-wink', kind: 'idle', steps: [{ frame: 'wink', ms: 1100 }] },
  { id: 'idle-shift', kind: 'idle', steps: [{ frame: 'hip', ms: 1200 }, { frame: 'pocket', ms: 1700 }] },
  // радость после «Выбрать»: подпрыгивает и показывает «викторию»
  { id: 'select-joy', kind: 'select', steps: [{ frame: 'peace', ms: 2100, fx: 'hop' }] },
  // показ по кнопке «Посмотреть анимацию»
  {
    id: 'demo',
    kind: 'demo',
    steps: [
      { frame: 'stand', ms: 700 },
      { frame: 'hip', ms: 1100 },
      { frame: 'crossed', ms: 1100 },
      { frame: 'hands', ms: 1100 },
      { frame: 'hair', ms: 1300 },
      { frame: 'pocket', ms: 1100 },
      { frame: 'wink', ms: 1000 },
      { frame: 'peace', ms: 1400 },
    ],
  },
];

/**
 * Парень в белой рубашке (boy-01). Кадры: stand, crossed, neck, side, walk, sit, squat, flex.
 * Ожидание: короткие эпизоды (голова, руки, поворот боком) вперемешку с паузами и морганием (оно идёт само).
 */
export const boy01Animations: AnimationDef[] = [
  { id: 'idle-neck', kind: 'idle', steps: [{ frame: 'neck', ms: 2300 }] },
  { id: 'idle-crossed', kind: 'idle', steps: [{ frame: 'crossed', ms: 2600 }] },
  { id: 'idle-side', kind: 'idle', steps: [{ frame: 'side', ms: 2100 }] },
  { id: 'idle-look', kind: 'idle', steps: [{ frame: 'stand', ms: 1300, head: 'right' }, { frame: 'stand', ms: 1500, head: 'left' }] },
  { id: 'idle-tilt', kind: 'idle', steps: [{ frame: 'stand', ms: 1700, head: 'tilt-left' }] },
  { id: 'idle-nod', kind: 'idle', steps: [{ frame: 'stand', ms: 700, head: 'nod' }, { frame: 'stand', ms: 350 }, { frame: 'stand', ms: 700, head: 'nod' }] },
  { id: 'idle-turn', kind: 'idle', steps: [{ frame: 'side', ms: 1500 }, { frame: 'stand', ms: 600, head: 'right' }, { frame: 'neck', ms: 1500 }] },
  { id: 'select-joy', kind: 'select', steps: [{ frame: 'flex', ms: 2100, fx: 'hop' }] },
  {
    id: 'demo',
    kind: 'demo',
    steps: [
      { frame: 'stand', ms: 800, head: 'right' },
      { frame: 'crossed', ms: 1100 },
      { frame: 'neck', ms: 1200 },
      { frame: 'side', ms: 1000 },
      { frame: 'walk', ms: 900 },
      { frame: 'sit', ms: 1200 },
      { frame: 'squat', ms: 1200 },
      { frame: 'flex', ms: 1400 },
    ],
  },
];

/**
 * Парень в куртке (boy-02). Две позы (stand, crossed) — остальное движение даёт голова.
 * Если появятся ещё кадры, достаточно добавить их в characters.ts и описать здесь новые эпизоды.
 */
export const boy02Animations: AnimationDef[] = [
  { id: 'idle-crossed', kind: 'idle', steps: [{ frame: 'crossed', ms: 3000 }] },
  { id: 'idle-look', kind: 'idle', steps: [{ frame: 'stand', ms: 1500, head: 'left' }, { frame: 'stand', ms: 1600, head: 'right' }] },
  { id: 'idle-tilt', kind: 'idle', steps: [{ frame: 'stand', ms: 1800, head: 'tilt-right' }] },
  { id: 'idle-up', kind: 'idle', steps: [{ frame: 'stand', ms: 1500, head: 'up' }] },
  { id: 'idle-nod', kind: 'idle', steps: [{ frame: 'stand', ms: 800, head: 'nod' }, { frame: 'stand', ms: 400 }, { frame: 'stand', ms: 700, head: 'nod' }] },
  { id: 'idle-shift', kind: 'idle', steps: [{ frame: 'stand', ms: 900, head: 'right' }, { frame: 'crossed', ms: 2200 }] },
  { id: 'select-joy', kind: 'select', steps: [{ frame: 'crossed', ms: 2100, fx: 'hop' }] },
  {
    id: 'demo',
    kind: 'demo',
    steps: [
      { frame: 'stand', ms: 900, head: 'left' },
      { frame: 'stand', ms: 1100, head: 'right' },
      { frame: 'crossed', ms: 1600 },
      { frame: 'stand', ms: 900, head: 'tilt-right' },
      { frame: 'crossed', ms: 1500 },
    ],
  },
];

/** Девушка с рыжими волосами (girl-02). Кадры: stand, ear, peace, kick, shy. */
export const girl02Animations: AnimationDef[] = [
  { id: 'idle-ear', kind: 'idle', steps: [{ frame: 'ear', ms: 2200 }] },
  { id: 'idle-kick', kind: 'idle', steps: [{ frame: 'kick', ms: 1900 }] },
  { id: 'idle-shy', kind: 'idle', steps: [{ frame: 'shy', ms: 2000 }] },
  { id: 'idle-peace', kind: 'idle', steps: [{ frame: 'peace', ms: 1400 }] },
  { id: 'idle-look', kind: 'idle', steps: [{ frame: 'stand', ms: 1400, head: 'tilt-right' }, { frame: 'stand', ms: 1500, head: 'tilt-left' }] },
  { id: 'idle-nod', kind: 'idle', steps: [{ frame: 'stand', ms: 700, head: 'nod' }, { frame: 'stand', ms: 350 }, { frame: 'stand', ms: 700, head: 'nod' }] },
  { id: 'idle-shift', kind: 'idle', steps: [{ frame: 'shy', ms: 1300 }, { frame: 'ear', ms: 1700 }] },
  { id: 'select-joy', kind: 'select', steps: [{ frame: 'peace', ms: 2100, fx: 'hop' }] },
  {
    id: 'demo',
    kind: 'demo',
    steps: [
      { frame: 'stand', ms: 800, head: 'tilt-right' },
      { frame: 'ear', ms: 1200 },
      { frame: 'shy', ms: 1200 },
      { frame: 'kick', ms: 1300 },
      { frame: 'peace', ms: 1500 },
    ],
  },
];
