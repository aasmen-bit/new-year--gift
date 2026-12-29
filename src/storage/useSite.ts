import { useCallback, useEffect, useState } from 'react';
import { defaultContent } from '../content/defaults';
import { assetIds, normalizeContent } from '../content/normalize';
import type { SiteContent } from '../content/types';
import { registerPublished } from './assets';
import { parseBackup } from './backup';
import { useProgress } from './useProgress';
import { deleteAsset, listAssetIds, loadSaved, putAsset, saveContent } from './db';

/** Если рядом с сайтом лежит site-content.json, он становится основой для всех посетителей. */
async function loadPublished(): Promise<SiteContent> {
  if (location.protocol === 'file:') return defaultContent;
  try {
    const res = await fetch('./site-content.json', { cache: 'no-cache' });
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) return defaultContent;
    const { content, files } = parseBackup(await res.text());
    files.forEach(([id, blob]) => registerPublished(id, blob));
    return content;
  } catch {
    return defaultContent;
  }
}

async function collectGarbage(saved: SiteContent) {
  const used = new Set(assetIds(saved));
  for (const key of await listAssetIds()) if (!used.has(String(key))) await deleteAsset(String(key));
}

export type SaveState = 'clean' | 'dirty' | 'saving' | 'saved' | 'error';

export function useSite() {
  const [base, setBase] = useState(defaultContent);
  const [saved, setSaved] = useState<SiteContent | null>(null);
  const [draft, setDraft] = useState<SiteContent>(defaultContent);
  const [state, setState] = useState<SaveState>('clean');
  const [loadError, setLoadError] = useState('');
  const letters = useProgress();

  useEffect(() => {
    (async () => {
      const published = await loadPublished();
      let content = published;
      try {
        const raw = await loadSaved();
        if (raw) content = normalizeContent(raw, published);
        await collectGarbage(content);
      } catch {
        setLoadError('Хранилище браузера недоступно (например, в приватном окне). Изменения не сохранятся.');
      }
      setBase(published);
      setSaved(content);
      setDraft(content);
    })();
  }, []);

  const dirty = saved !== null && JSON.stringify(saved) !== JSON.stringify(draft);

  const update = useCallback((recipe: (d: SiteContent) => void) => {
    setDraft((prev) => {
      const next = structuredClone(prev);
      recipe(next);
      return next;
    });
    setState('dirty');
  }, []);

  const save = async () => {
    setState('saving');
    try {
      await saveContent(draft);
      setSaved(draft);
      setState('saved');
      await collectGarbage(draft).catch(() => {});
    } catch {
      setState('error');
    }
  };

  const cancel = () => {
    if (!saved) return;
    setDraft(saved);
    setState('clean');
    collectGarbage(saved).catch(() => {});
  };

  const restoreDefaults = () => {
    // пароль не сбрасывается вместе с содержимым
    setDraft((prev) => ({ ...structuredClone(base), lock: prev.lock }));
    setState('dirty');
  };

  /** Импорт попадает в черновик: его можно посмотреть и отменить. */
  const importBackup = async (file: File) => {
    const { content, files, hasLetters, hasYear, hasCompanion, hasPuzzle, hasSleeper, hasSurprise, hasAvatarEdits, progress } = parseBackup(await file.text());
    for (const [id, blob] of files) await putAsset(id, blob);
    // Копия старой версии сайта без писем не должна стирать уже написанные.
    // То же с «Нашим годом» и паролем.
    setDraft((prev) => ({
      ...content,
      letters: hasLetters ? content.letters : prev.letters,
      year: hasYear ? content.year : { ...prev.year, sectionId: content.year.sectionId },
      companion: hasCompanion ? content.companion : prev.companion,
      puzzle: hasPuzzle ? content.puzzle : { ...prev.puzzle, sectionId: content.puzzle.sectionId },
      sleeper: hasSleeper ? content.sleeper : prev.sleeper,
      surprise: hasSurprise ? content.surprise : { ...prev.surprise, sectionId: content.surprise.sectionId },
      avatar: hasAvatarEdits ? content.avatar : { ...prev.avatar, sectionId: content.avatar.sectionId },
      lock: content.lock.hash ? content.lock : prev.lock,
    }));
    if (progress) letters.restore(progress);
    setState('dirty');
  };

  return {
    ready: saved !== null,
    draft,
    dirty,
    state: dirty ? (state === 'saving' || state === 'error' ? state : 'dirty') : state === 'saved' ? 'saved' : ('clean' as SaveState),
    loadError,
    update,
    save,
    cancel,
    restoreDefaults,
    importBackup,
    letters,
  };
}
export type Site = ReturnType<typeof useSite>;
