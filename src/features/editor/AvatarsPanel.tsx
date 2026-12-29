import { useId, useState } from 'react';
import { PROFILE_LIMITS, defaultLabels, type AvatarProfile, type ProfileTextKey } from '../../content/avatars';
import { newId } from '../../content/normalize';
import { categories, type Character, type Gender } from '../avatar/characters';
import { useRoster } from '../avatar/roster';
import { editEntries, effectiveEntries } from '../companion/lineSets';
import { storeImage, useAssetUrl } from '../../storage/assets';
import type { Site } from '../../storage/useSite';

/** Пустое поле = «как в исходнике»; исходное значение видно в подсказке поля. */
function Text({ label, value, placeholder, onChange, rows, max }: { label: string; value: string; placeholder?: string; onChange: (v: string) => void; rows?: number; max: number }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {rows ? (
        <textarea id={id} rows={rows} maxLength={max} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} maxLength={max} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

const FRAME_NAMES: Record<string, string> = { stand: 'Стоит', hip: 'Рука на бедре', crossed: 'Руки скрещены', hair: 'Волосы', hands: 'Руки', peace: 'Победа', pocket: 'Рука в кармане', wink: 'Подмигивает', neck: 'Рука на шее', side: 'В сторону', walk: 'Шаг', sit: 'Сидит', squat: 'Присел', flex: 'Силач', ear: 'Ухо', kick: 'Пинок', shy: 'Смущается' };

/** Замена одного кадра. Пропорции должны совпадать с исходными, иначе персонаж исказится и сломаются анимации. */
function FrameSlot({ char, frame, url, assetId, onSet }: { char: Character; frame: string; url: string; assetId?: string; onSet: (id: string | null) => void }) {
  const [msg, setMsg] = useState('');
  const own = useAssetUrl(assetId ?? null);
  return (
    <div className="ave-frame">
      <img src={own ?? url} alt={FRAME_NAMES[frame] ?? frame} />
      <span>{FRAME_NAMES[frame] ?? frame}{assetId && <> <i className="ave-badge">своя</i></>}</span>
      <label className="button button--quiet file">
        Заменить
        <input
          type="file"
          accept="image/png,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            setMsg('');
            try {
              const bmp = await createImageBitmap(file);
              const want = char.size[0] / char.size[1];
              const got = bmp.width / bmp.height;
              bmp.close();
              if (Math.abs(got / want - 1) > 0.04) {
                setMsg(`Пропорции не подходят: нужно как ${char.size[0]}×${char.size[1]} (≈ ${want.toFixed(2)}), у файла ≈ ${got.toFixed(2)}. Кадр не заменён.`);
                return;
              }
              onSet(await storeImage(file));
            } catch (err) {
              setMsg((err as Error).message || 'Не удалось прочитать файл.');
            }
          }}
        />
      </label>
      {assetId && <button className="link" onClick={() => onSet(null)}>Исходный</button>}
      {msg && <p className="error" role="alert">{msg}</p>}
    </div>
  );
}

function CharacterEditor({ char, site, index, count, onMove }: { char: Character; site: Site; index: number; count: number; onMove: (d: -1 | 1) => void }) {
  const { draft, update } = site;
  const roster = useRoster();
  const base = roster.settings.profiles[char.id] ?? {};
  const [confirm, setConfirm] = useState(false);
  const set = (patch: Partial<AvatarProfile>) =>
    update((d) => {
      const p = { ...(d.avatar.profiles[char.id] ?? {}), ...patch } as AvatarProfile;
      for (const k of Object.keys(p) as (keyof AvatarProfile)[]) if (p[k] === '' || p[k] === undefined || p[k] === false) delete p[k];
      if (p.images && !Object.keys(p.images).length) delete p.images;
      if (Object.keys(p).length) d.avatar.profiles[char.id] = p;
      else delete d.avatar.profiles[char.id];
    });
  const orig = (await_: ProfileTextKey) => ({ name: char.name, short: char.description ?? '', character: char.traits?.character ?? '', manner: char.traits?.manner ?? '', long: '', extras: '', chip: categories.find((c) => c.id === char.gender)!.single, badge: 'Твой выбор' })[await_];
  const text = (key: ProfileTextKey, label: string, rows?: number) => (
    <Text key={key} label={label} value={base[key] ?? ''} placeholder={orig(key) || 'не заполнено'} rows={rows} max={PROFILE_LIMITS[key]} onChange={(v) => set({ [key]: v })} />
  );
  const greet = effectiveEntries(draft.companion, char.id, 'greet').entries;
  const frames = Object.entries(roster.find(char.id)!.frames) as [string, string][];
  const setImage = (frame: string, id: string | null) => {
    const images = { ...(base.images ?? {}) };
    if (id) images[frame] = id;
    else delete images[frame];
    set({ images });
  };
  const edited = !!roster.settings.profiles[char.id];

  return (
    <details className="item">
      <summary>{char.name}{char.hidden && ' (скрыт)'}</summary>
      <div className="ave-card">
        <img src={char.frames.stand} alt="" />
        <div>
          <h4>{char.name}</h4>
          <p>{char.description}</p>
        </div>
      </div>
      <label className="check">
        <input type="checkbox" checked={!char.hidden} onChange={(e) => set({ hidden: !e.target.checked })} />
        Показывать посетителям
      </label>
      {text('name', 'Название (имя)')}
      {text('short', 'Краткое описание')}
      {text('long', 'Подробное описание', 4)}
      {text('character', 'Характер', 2)}
      {text('manner', 'Манера общения', 2)}
      {text('extras', 'Дополнительные особенности', 3)}
      <Text
        label="Приветственная реплика"
        value={greet[0]?.text ?? ''}
        placeholder="Что персонаж говорит, когда его выбрали"
        max={300}
        onChange={(v) => update((d) => editEntries(d.companion, char.id, 'greet', (list) => (list.length ? list.map((e, i) => (i === 0 ? { ...e, text: v } : e)) : [{ id: newId(), text: v, enabled: true }])))}
      />
      {text('chip', 'Подпись над именем на карточке')}
      {text('badge', 'Метка выбранного персонажа')}
      <h4>Кадры</h4>
      <p>Своя картинка должна быть тех же пропорций, что и исходная, с прозрачным фоном. Закрытые глаза (моргание) нарисованы под исходный кадр «Стоит»: если заменить его, моргание отключится.</p>
      <div className="ave-frames">
        {frames.map(([frame, url]) => (
          <FrameSlot key={frame} char={char} frame={frame} url={url} assetId={base.images?.[frame]} onSet={(id) => setImage(frame, id)} />
        ))}
      </div>
      <p>Реплики персонажа (добавить, править, выключить, привязать к ситуации) — на вкладке «Реплики аватаров».</p>
      <div className="row">
        <button className="link" disabled={index === 0} onClick={() => onMove(-1)}>Выше</button>
        <button className="link" disabled={index === count - 1} onClick={() => onMove(1)}>Ниже</button>
        <button className="link link--danger" disabled={!edited} onBlur={() => setConfirm(false)} onClick={() => {
          if (!confirm) return setConfirm(true);
          update((d) => { delete d.avatar.profiles[char.id]; });
          setConfirm(false);
        }}>{confirm ? 'Точно вернуть исходное?' : 'Вернуть исходные значения'}</button>
      </div>
    </details>
  );
}

/** «Аватары»: тексты, порядок, видимость и кадры каждого персонажа. Исходные персонажи и их id не меняются. */
export function AvatarsPanel({ site }: { site: Site }) {
  const { draft, update } = site;
  const roster = useRoster();
  const a = draft.avatar;
  const reorder = (g: Gender, i: number, d: -1 | 1) =>
    update((s) => {
      const all = roster.all.map((c) => c.id);
      const inCat = roster.inCategory(g, true).map((c) => c.id);
      const x = all.indexOf(inCat[i]), y = all.indexOf(inCat[i + d]);
      [all[x], all[y]] = [all[y], all[x]];
      s.avatar.order = all;
    });
  return (
    <>
      <p>Здесь можно переписать почти всё на вкладке «Аватары»: имена, описания, характер, порядок, скрыть персонажа, заменить кадры. Каждый персонаж хранится отдельно: правка одного не трогает остальных. Исходные данные не удаляются, их можно вернуть.</p>
      {categories.map((cat) => {
        const list = roster.inCategory(cat.id, true);
        return (
          <section key={cat.id}>
            <h3>{cat.label}</h3>
            {list.length ? list.map((c, i) => <CharacterEditor key={c.id} char={c} site={site} index={i} count={list.length} onMove={(d) => reorder(cat.id, i, d)} />) : <p>Здесь пока никого нет.</p>}
          </section>
        );
      })}
      <h3>Подписи и оформление карточки</h3>
      <Text label="Кнопка «Выбрать»" value={a.labels.select === defaultLabels.select ? '' : a.labels.select} placeholder={defaultLabels.select} max={40} onChange={(v) => update((d) => { d.avatar.labels.select = v.trim() || defaultLabels.select; })} />
      <Text label="Кнопка выбранного персонажа" value={a.labels.selected === defaultLabels.selected ? '' : a.labels.selected} placeholder={defaultLabels.selected} max={40} onChange={(v) => update((d) => { d.avatar.labels.selected = v.trim() || defaultLabels.selected; })} />
      <Text label="Кнопка анимации" value={a.labels.demo === defaultLabels.demo ? '' : a.labels.demo} placeholder={defaultLabels.demo} max={40} onChange={(v) => update((d) => { d.avatar.labels.demo = v.trim() || defaultLabels.demo; })} />
      <label className="check"><input type="checkbox" checked={a.decor} onChange={(e) => update((d) => { d.avatar.decor = e.target.checked; })} />Снежинки по бокам карточки</label>
      <button className="link link--danger" onClick={() => update((d) => { d.avatar.order = []; d.avatar.profiles = {}; d.avatar.labels = { ...defaultLabels }; d.avatar.decor = true; })}>Вернуть всё на вкладке «Аватары» к исходному</button>
    </>
  );
}
