import { defaultAvatar } from './avatars';
import { defaultCompanion } from './companion';
import { defaultPuzzle } from './puzzle';
import { defaultSleeper } from './sleeper';
import { defaultSurprise } from './surprise';
import type { SiteContent } from './types';

/** Временные заглушки. Всё это меняется в редакторе, без правки кода. */
export const defaultContent: SiteContent = {
  version: 1,
  intro: {
    title: 'Для тебя приготовлен подарок',
    subtitle: 'Ответь на три вопроса, и он откроется',
    photo: { assetId: null, frame: 'arch', aspect: '4/5', zoom: 1, x: 50, y: 50 },
    questions: [
      { id: 'q1', prompt: 'Временный вопрос № 1', type: 'number', answers: ['1'] },
      { id: 'q2', prompt: 'Временный вопрос № 2', type: 'number', answers: ['2'] },
      { id: 'q3', prompt: 'Временный вопрос № 3', type: 'number', answers: ['3'] },
    ],
    buttonLabel: 'Ответить',
    wrongText: 'Не совсем так. Попробуй ещё раз',
    emptyText: 'Сначала напиши ответ',
    rightText: 'Верно!',
    successText: 'Поздравляю, вы справились',
  },
  cat: { images: { neutral: null, happy: null, sad: null, celebrate: null } },
  home: {
    title: 'С Новым годом!',
    greeting: 'Нажми на любую игрушку',
    backgroundImageId: null,
    toys: [
      { id: 't1', name: 'Письма', shape: 'heart', color: '#f29cc0', imageId: null, sectionId: 's1', visible: true },
      { id: 't2', name: 'Фотографии', shape: 'ball', color: '#9b82dc', imageId: null, sectionId: 's2', visible: true },
      { id: 't3', name: 'Головоломка', shape: 'snowflake', color: '#8fc6ee', imageId: null, sectionId: 's3', visible: true },
      { id: 't4', name: 'Сюрприз', shape: 'gift', color: '#d5a6e6', imageId: null, sectionId: 's4', visible: true },
      { id: 't5', name: 'Аватар', shape: 'bell', color: '#f6c4da', imageId: null, sectionId: 's5', visible: true },
      { id: 't-year', name: 'Наш год', shape: 'star', color: '#f2c879', imageId: null, sectionId: 's-year', visible: true },
    ],
    sections: [
      { id: 's1', title: 'Письма', text: 'Здесь живут письма с пожеланиями.', imageIds: [] },
      { id: 's2', title: 'Фотографии', text: 'Здесь будут фотографии.', imageIds: [] },
      { id: 's3', title: 'Головоломка', text: 'Выбери фотографию и собери её из плиток: двигай соседние плитки в пустую клетку.', imageIds: [] },
      { id: 's4', title: 'Сюрприз', text: 'Сердце из наших фотографий', imageIds: [] },
      { id: 's5', title: 'Аватар', text: 'Выбери, кто будет с тобой', imageIds: [] },
      { id: 's-year', title: 'Наш год', text: 'Наши дни, один за другим.', imageIds: [] },
    ],
  },
  flowers: {
    density: 1,
    fallSeconds: 6,
    colors: ['#f7bcd6', '#cdb4f0', '#b59ce6', '#fdfaff', '#bcdcf7', '#8fd6d2'],
    customImageIds: [],
  },
  letters: {
    sectionId: 's1',
    finaleTitle: 'Все письма прочитаны!',
    finaleText: 'Копилка полна. Письма можно перечитывать сколько захочется.',
    items: Array.from({ length: 50 }, (_, i) => ({ id: `letter-${i + 1}`, text: `Здесь будет пожелание № ${i + 1}.`, imageIds: [] as string[] })),
  },
  year: { sectionId: 's-year', events: [] },
  avatar: defaultAvatar,
  companion: defaultCompanion,
  puzzle: defaultPuzzle,
  sleeper: defaultSleeper,
  surprise: defaultSurprise,
  lock: { salt: '', hash: '' },
  showEditorButton: true,
};
