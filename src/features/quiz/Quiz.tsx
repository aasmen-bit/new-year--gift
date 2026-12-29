import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { CatMood, SiteContent } from '../../content/types';
import { Cat } from '../cat/Cat';
import { answerKinds, isCorrect } from './answerTypes';
import { tidy } from '../../content/typography';
import './quiz.css';

interface Props {
  content: SiteContent;
  startSolved?: boolean;
  onDone: () => void;
}

export function Quiz({ content, startSolved = false, onDone }: Props) {
  const { intro, cat } = content;
  const total = intro.questions.length;
  const [step, setStep] = useState(startSolved ? total : 0);
  const [value, setValue] = useState('');
  const [mood, setMood] = useState<CatMood>('neutral');
  const [message, setMessage] = useState('');
  const [locked, setLocked] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef(0);
  const answered = useRef(false);
  const done = step >= total;
  const question = intro.questions[Math.min(step, total - 1)];

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    // Фокус только после ответа, чтобы на телефоне клавиатура не выскакивала сразу.
    if (answered.current && !done) input.current?.focus();
  }, [step, done]);

  // Короткая праздничная сцена с котиком, затем цветы.
  useEffect(() => {
    if (!done || startSolved) return;
    const t = window.setTimeout(onDone, 3200);
    return () => clearTimeout(t);
  }, [done]); // eslint-disable-line

  function submit(e: FormEvent) {
    e.preventDefault();
    if (locked) return;
    clearTimeout(timer.current);
    if (!value.trim()) {
      setMood('neutral');
      setMessage(intro.emptyText);
      input.current?.focus();
      return;
    }
    if (isCorrect(question, value)) {
      answered.current = true;
      setLocked(true);
      setMood('happy');
      setMessage(intro.rightText);
      timer.current = window.setTimeout(() => {
        setStep((s) => s + 1);
        setValue('');
        setMessage('');
        setMood('neutral');
        setLocked(false);
      }, 1300);
    } else {
      setMood('sad');
      setMessage(intro.wrongText);
      input.current?.focus();
      input.current?.select();
      timer.current = window.setTimeout(() => setMood('neutral'), 2600);
    }
  }

  return (
    <section className={`quiz ${done ? 'quiz--done' : ''}`} aria-label="Три вопроса">
      <Cat mood={done ? 'celebrate' : mood} images={cat.images} />
      <div className="quiz__card">
        {done ? (
          <h2 className="quiz__success" role="status">{tidy(intro.successText)}</h2>
        ) : (
          <form onSubmit={submit} noValidate>
            <ol className="quiz__progress" aria-label={`Пройдено ${step} из ${total}`}>
              {intro.questions.map((q, i) => (
                <li key={q.id} data-state={i < step ? 'done' : i === step ? 'now' : 'next'} />
              ))}
            </ol>
            <label className="quiz__prompt" htmlFor="answer">{tidy(question.prompt)}</label>
            <input
              key={question.id}
              ref={input}
              id="answer"
              className="quiz__input"
              autoComplete="off"
              {...answerKinds[question.type].input}
              value={value}
              readOnly={locked}
              aria-describedby="feedback"
              aria-invalid={mood === 'sad'}
              onChange={(e) => setValue(e.target.value)}
            />
            <button className="button" type="submit" disabled={locked}>{intro.buttonLabel}</button>
            <p id="feedback" className={`quiz__feedback quiz__feedback--${mood}`} aria-live="polite">{message}</p>
          </form>
        )}
      </div>
    </section>
  );
}
