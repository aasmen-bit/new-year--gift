import { useEffect, useState } from 'react';
import type { PuzzlePhoto } from '../../content/types';
import { useAssetUrl } from '../../storage/assets';
import { builtinUrl } from './builtin';

/** Адрес исходной картинки: загруженный файл или встроенный рисунок. */
export function usePhotoSource(photo: PuzzlePhoto | undefined): string | null {
  const asset = useAssetUrl(photo?.assetId ?? null);
  if (!photo) return null;
  return photo.assetId ? asset : builtinUrl(photo.builtin);
}

const cache = new Map<string, Promise<string>>();
const MAX_CACHED = 8;

/**
 * Готовит квадрат для игрового поля: обрезает исходную картинку по центру (или по точке кадра x, y — как object-position
 * в CSS), не растягивая её, и уменьшает до side пикселей. Результат один раз на картинку, плитки потом режутся на лету
 * через CSS для любого размера поля, поэтому отдельно для 3×3, 4×4 и 5×5 ничего готовить не нужно.
 */
export function prepareSquare(key: string, src: string, fx: number, fy: number, side: number): Promise<string> {
  const hit = cache.get(key);
  if (hit) return hit;
  const job = (async () => {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    await img.decode();
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - s) * (fx / 100);
    const sy = (img.naturalHeight - s) * (fy / 100);
    const out = Math.max(60, Math.min(s, side));
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = out;
    const g = canvas.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, sx, sy, s, s, 0, 0, out, out);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.9));
    if (!blob) throw new Error('canvas');
    return URL.createObjectURL(blob);
  })();
  cache.set(key, job);
  job.catch(() => cache.delete(key));
  // старые квадраты освобождаются; последний (текущий) всегда остаётся
  if (cache.size > MAX_CACHED) {
    const [oldKey] = cache.keys();
    const old = cache.get(oldKey);
    cache.delete(oldKey);
    old?.then((u) => setTimeout(() => URL.revokeObjectURL(u), 30_000)).catch(() => {});
  }
  return job;
}

/** Сторона квадрата для текущего экрана: хватает на самое большое поле, телефону не нужен лишний вес. */
export const squareSide = () => Math.min(1100, Math.max(600, Math.round(Math.min(innerWidth, 700) * Math.min(devicePixelRatio || 1, 2))));

export function useSquare(photo: PuzzlePhoto | undefined) {
  const src = usePhotoSource(photo);
  const [state, setState] = useState<{ key: string; url: string | null; failed: boolean }>({ key: '', url: null, failed: false });
  const key = photo && src ? `${photo.id}|${photo.assetId ?? photo.builtin}|${photo.x}|${photo.y}|${squareSide()}` : '';
  useEffect(() => {
    if (!photo || !src || !key) return;
    let alive = true;
    prepareSquare(key, src, photo.x, photo.y, squareSide())
      .then((url) => alive && setState({ key, url, failed: false }))
      .catch(() => alive && setState({ key, url: null, failed: true }));
    return () => {
      alive = false;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return { url: state.key === key ? state.url : null, failed: state.key === key && state.failed, source: src };
}
