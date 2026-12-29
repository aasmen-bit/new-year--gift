import type { InputHTMLAttributes } from 'react';
import type { AnswerType, Question } from '../../content/types';

interface AnswerKind {
  label: string;
  input: InputHTMLAttributes<HTMLInputElement>;
  normalize: (raw: string) => string;
}

const text = (s: string) => s.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');

/** Новый тип ответа = новая запись здесь (и в AnswerType). Страницу менять не нужно. */
export const answerKinds: Record<AnswerType, AnswerKind> = {
  number: {
    label: 'Число',
    input: { type: 'text', inputMode: 'decimal', placeholder: 'Напиши число' },
    normalize: (s) => {
      const t = s.trim().replace(',', '.');
      return t !== '' && Number.isFinite(Number(t)) ? String(Number(t)) : text(t);
    },
  },
  text: { label: 'Текст', input: { type: 'text', placeholder: 'Напиши ответ' }, normalize: text },
  date: { label: 'Дата', input: { type: 'date' }, normalize: (s) => s.trim() },
};

export function isCorrect(q: Question, raw: string): boolean {
  const { normalize } = answerKinds[q.type];
  const value = normalize(raw);
  return value !== '' && q.answers.some((a) => normalize(a) === value);
}
