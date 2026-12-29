import type { AnimationDef, Step } from '../avatar/animations';

export type CompanionMood = 'greet' | 'talk' | 'joy' | 'surprise';

/**
 * Состояния помощника собраны из тех же поз, что уже есть у персонажа (см. avatar/characters.ts).
 * Покой — обычное ожидание useAnimator. Появление и исчезновение — это CSS (companion.css).
 */
const steps = (...s: Step[]): AnimationDef => ({ id: 'state', kind: 'state', steps: s });

export const moods: Record<string, Record<CompanionMood, AnimationDef>> = {
  'girl-01': {
    greet: steps({ frame: 'hands', ms: 1000 }, { frame: 'wink', ms: 1000 }),
    talk: steps({ frame: 'hands', ms: 1300 }, { frame: 'stand', ms: 400 }, { frame: 'hands', ms: 1300 }),
    joy: steps({ frame: 'peace', ms: 2100, fx: 'hop' }),
    surprise: steps({ frame: 'hair', ms: 1500 }),
  },
  'girl-02': {
    greet: steps({ frame: 'peace', ms: 1400 }),
    talk: steps({ frame: 'ear', ms: 1500 }, { frame: 'stand', ms: 500, head: 'tilt-right' }, { frame: 'ear', ms: 1200 }),
    joy: steps({ frame: 'peace', ms: 2100, fx: 'hop' }),
    surprise: steps({ frame: 'shy', ms: 1500 }),
  },
  'boy-01': {
    greet: steps({ frame: 'stand', ms: 600, head: 'nod' }, { frame: 'crossed', ms: 1400 }),
    talk: steps({ frame: 'stand', ms: 900, head: 'tilt-left' }, { frame: 'neck', ms: 1300 }, { frame: 'stand', ms: 700, head: 'right' }),
    joy: steps({ frame: 'flex', ms: 2100, fx: 'hop' }),
    surprise: steps({ frame: 'stand', ms: 1400, head: 'up' }),
  },
  'boy-02': {
    greet: steps({ frame: 'stand', ms: 600, head: 'nod' }, { frame: 'crossed', ms: 1400 }),
    talk: steps({ frame: 'stand', ms: 900, head: 'tilt-right' }, { frame: 'crossed', ms: 1400 }, { frame: 'stand', ms: 700, head: 'left' }),
    joy: steps({ frame: 'crossed', ms: 2100, fx: 'hop' }),
    surprise: steps({ frame: 'stand', ms: 1400, head: 'up' }),
  },
};
