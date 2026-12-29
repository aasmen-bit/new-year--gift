import { newId } from '../../content/normalize';
import type { AnswerType, CatMood, PhotoAspect, ToyShape } from '../../content/types';
import type { Site } from '../../storage/useSite';
import { answerKinds } from '../quiz/answerTypes';
import { SLOTS } from '../tree/Tree';
import { toyShapes } from '../tree/toys';
import { Choice, Field, ImageField, ImageList, Item, move, Range } from './fields';

type P = { site: Site };

export function IntroPanel({ site: { draft, update } }: P) {
  const { intro } = draft;
  const { photo, questions } = intro;
  const texts = [
    ['title', 'Заголовок'], ['subtitle', 'Подзаголовок'], ['buttonLabel', 'Надпись на кнопке'], ['rightText', 'При верном ответе'],
    ['wrongText', 'При неверном ответе'], ['emptyText', 'Если поле пустое'], ['successText', 'Финальная надпись'],
  ] as const;
  return (
    <>
      <h3>Фотография</h3>
      <ImageField label="Файл" value={photo.assetId} onChange={(id) => update((d) => {
        const p = d.intro.photo;
        p.assetId = id;
        Object.assign(p, id ? { aspect: 'original', frame: 'soft', zoom: 1, x: 50, y: 50 } : { aspect: '4/5', frame: 'arch', zoom: 1, x: 50, y: 50 });
      })} />
      <Choice label="Рамка" value={photo.frame} options={[['arch', 'Арка'], ['soft', 'Скруглённая']]} onChange={(v) => update((d) => { d.intro.photo.frame = v; })} />
      <Choice<PhotoAspect> label="Пропорции кадра" value={photo.aspect}
        options={[['original', 'Как у фото (без обрезки)'], ['4/5', '4 на 5'], ['3/4', '3 на 4'], ['1/1', 'Квадрат'], ['4/3', 'Горизонтальный']]}
        onChange={(v) => update((d) => { d.intro.photo.aspect = v; })} />
      <Range label="Приближение" min={1} max={3} step={0.05} value={photo.zoom} onChange={(v) => update((d) => { d.intro.photo.zoom = v; })} />
      <Range label="Кадр влево и вправо" min={0} max={100} step={1} value={photo.x} onChange={(v) => update((d) => { d.intro.photo.x = v; })} />
      <Range label="Кадр вверх и вниз" min={0} max={100} step={1} value={photo.y} onChange={(v) => update((d) => { d.intro.photo.y = v; })} />

      <h3>Вопросы</h3>
      {questions.map((q, i) => (
        <Item key={q.id} title={`${i + 1}. ${q.prompt}`} index={i} count={questions.length}
          onMove={(dir) => update((d) => move(d.intro.questions, i, dir))}
          onRemove={questions.length > 1 ? () => update((d) => { d.intro.questions.splice(i, 1); }) : undefined}>
          <Field label="Вопрос" value={q.prompt} onChange={(v) => update((d) => { d.intro.questions[i].prompt = v; })} />
          <Choice<AnswerType> label="Тип ответа" value={q.type}
            options={Object.entries(answerKinds).map(([k, v]) => [k as AnswerType, v.label])}
            onChange={(v) => update((d) => { d.intro.questions[i].type = v; d.intro.questions[i].answers = []; })} />
          {q.type === 'date' ? (
            <label className="field"><span>Правильная дата</span>
              <input type="date" value={q.answers[0] ?? ''} onChange={(e) => update((d) => { d.intro.questions[i].answers = [e.target.value]; })} />
            </label>
          ) : (
            <Field label="Правильные ответы, каждый с новой строки" multiline value={q.answers.join('\n')}
              onChange={(v) => update((d) => { d.intro.questions[i].answers = v.split('\n'); })} />
          )}
          {!q.answers.some((a) => a.trim()) && <p className="error">Без правильного ответа этот вопрос нельзя пройти.</p>}
        </Item>
      ))}
      <button className="button button--quiet" onClick={() => update((d) => { d.intro.questions.push({ id: newId(), prompt: 'Новый вопрос', type: 'text', answers: [] }); })}>Добавить вопрос</button>

      <h3>Тексты</h3>
      {texts.map(([key, label]) => <Field key={key} label={label} value={intro[key]} onChange={(v) => update((d) => { d.intro[key] = v; })} />)}
    </>
  );
}

export function CatPanel({ site: { draft, update } }: P) {
  const moods: [CatMood, string][] = [['neutral', 'Ждёт ответа'], ['happy', 'Радуется'], ['sad', 'Грустит'], ['celebrate', 'Всё пройдено']];
  return (
    <>
      <p>Пустое поле означает, что показывается встроенная пиксельная кошка. Для своих картинок лучше всего подойдёт PNG с прозрачным фоном.</p>
      {moods.map(([m, label]) => <ImageField key={m} label={label} value={draft.cat.images[m]} onChange={(id) => update((d) => { d.cat.images[m] = id; })} />)}
    </>
  );
}

export function TreePanel({ site: { draft, update } }: P) {
  const { home } = draft;
  return (
    <>
      <Field label="Название" value={home.title} onChange={(v) => update((d) => { d.home.title = v; })} />
      <Field label="Подсказка под названием" value={home.greeting} onChange={(v) => update((d) => { d.home.greeting = v; })} />
      <ImageField label="Свой фон вместо гостиной" value={home.backgroundImageId} onChange={(id) => update((d) => { d.home.backgroundImageId = id; })} />
      <h3>Игрушки</h3>
      <p>Порядок в списке задаёт место на ёлке. Мест всего {SLOTS.length}.</p>
      {home.toys.map((t, i) => (
        <Item key={t.id} title={t.visible ? t.name : `${t.name} (скрыта)`} index={i} count={home.toys.length}
          onMove={(dir) => update((d) => move(d.home.toys, i, dir))} onRemove={() => update((d) => { d.home.toys.splice(i, 1); })}>
          <Field label="Название игрушки" value={t.name} onChange={(v) => update((d) => { d.home.toys[i].name = v; })} />
          <label className="check"><input type="checkbox" checked={t.visible} onChange={(e) => update((d) => { d.home.toys[i].visible = e.target.checked; })} />Показывать на ёлке</label>
          <Choice<string> label="Открывает раздел" value={t.sectionId} options={home.sections.map((s) => [s.id, s.title])} onChange={(v) => update((d) => { d.home.toys[i].sectionId = v; })} />
          <Choice<ToyShape> label="Форма" value={t.shape} options={Object.entries(toyShapes).map(([k, v]) => [k as ToyShape, v.label])} onChange={(v) => update((d) => { d.home.toys[i].shape = v; })} />
          <label className="field"><span>Цвет</span><input type="color" value={t.color} onChange={(e) => update((d) => { d.home.toys[i].color = e.target.value; })} /></label>
          <ImageField label="Своя картинка вместо формы" value={t.imageId} onChange={(id) => update((d) => { d.home.toys[i].imageId = id; })} />
        </Item>
      ))}
      <button className="button button--quiet" disabled={home.toys.length >= SLOTS.length} onClick={() => update((d) => {
        const sectionId = newId();
        d.home.sections.push({ id: sectionId, title: 'Новый раздел', text: 'Здесь будет содержимое.', imageIds: [] });
        d.home.toys.push({ id: newId(), name: 'Новая игрушка', shape: 'ball', color: '#cdb4f0', imageId: null, sectionId, visible: true });
      })}>Добавить игрушку с разделом</button>
    </>
  );
}

export function SectionsPanel({ site: { draft, update } }: P) {
  const { sections, toys } = draft.home;
  return (
    <>
      {sections.map((s, i) => {
        const used = toys.some((t) => t.sectionId === s.id);
        return (
          <Item key={s.id} title={s.title} index={i} count={sections.length} onMove={(dir) => update((d) => move(d.home.sections, i, dir))}
            onRemove={used ? undefined : () => update((d) => { d.home.sections.splice(i, 1); })}>
            <Field label="Заголовок" value={s.title} onChange={(v) => update((d) => { d.home.sections[i].title = v; })} />
            <Field label="Текст" multiline value={s.text} onChange={(v) => update((d) => { d.home.sections[i].text = v; })} />
            <ImageList label="Картинки раздела" ids={s.imageIds} onChange={(change) => update((d) => { d.home.sections[i].imageIds = change(d.home.sections[i].imageIds); })} />
            {used && <p>Чтобы удалить раздел, сначала переназначьте или удалите ведущую к нему игрушку.</p>}
          </Item>
        );
      })}
      <button className="button button--quiet" onClick={() => update((d) => { d.home.sections.push({ id: newId(), title: 'Новый раздел', text: '', imageIds: [] }); })}>Добавить раздел</button>
    </>
  );
}

export function FlowersPanel({ site: { draft, update } }: P) {
  const f = draft.flowers;
  return (
    <>
      <Range label="Густота цветов" min={0.6} max={1.4} step={0.1} value={f.density} onChange={(v) => update((d) => { d.flowers.density = v; })} />
      <Range label={`Длительность падения: ${f.fallSeconds} с`} min={3} max={10} step={1} value={f.fallSeconds} onChange={(v) => update((d) => { d.flowers.fallSeconds = v; })} />
      <h3>Цвета</h3>
      <div className="row">
        {f.colors.map((c, i) => (
          <input key={i} type="color" aria-label={`Цвет ${i + 1}`} value={c} onChange={(e) => update((d) => { d.flowers.colors[i] = e.target.value; })} />
        ))}
      </div>
      <ImageList label="Свои цветы (добавляются к нарисованным)" ids={f.customImageIds} onChange={(change) => update((d) => { d.flowers.customImageIds = change(d.flowers.customImageIds); })} />
    </>
  );
}
