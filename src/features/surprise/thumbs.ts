import { useEffect, useState } from 'react';
import { readAsset } from '../../storage/assets';

/**
 * Уменьшенные копии для сетки сердца: 74 полноразмерных снимка сразу на телефоне — это сотни мегабайт памяти.
 * Оригинал остаётся нетронутым и показывается только в увеличенном виде.
 */
const SIDE = 520;
const cache = new Map<string, Promise<string | null>>();

function make(id: string): Promise<string | null> {
  const hit = cache.get(id);
  if (hit) return hit;
  const job = (async () => {
    const blob = await readAsset(id);
    if (!blob) return null;
    try {
      const probe = await createImageBitmap(blob);
      const k = Math.min(1, SIDE / Math.max(probe.width, probe.height));
      const w = Math.max(1, Math.round(probe.width * k)), h = Math.max(1, Math.round(probe.height * k));
      if (k === 1) {
        probe.close();
        return URL.createObjectURL(blob);
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const g = canvas.getContext('2d')!;
      g.imageSmoothingQuality = 'high';
      g.drawImage(probe, 0, 0, w, h);
      probe.close();
      const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.86));
      return URL.createObjectURL(out ?? blob);
    } catch {
      return URL.createObjectURL(blob);
    }
  })();
  cache.set(id, job);
  job.then((u) => !u && cache.delete(id));
  return job;
}

/** Адрес уменьшенной копии (или null, пока готовится). Копия живёт, пока открыт сайт, и берётся из кэша повторно. */
export function useThumb(id: string | null): string | null {
  const [state, setState] = useState<{ id: string; url: string } | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    make(id).then((url) => alive && url && setState({ id, url }));
    return () => {
      alive = false;
    };
  }, [id]);
  return id && state?.id === id ? state.url : null;
}

/** Файл заменён или удалён в редакторе: копия больше не нужна. */
export const forgetThumb = (id: string) => {
  const job = cache.get(id);
  cache.delete(id);
  job?.then((u) => u && URL.revokeObjectURL(u));
};
