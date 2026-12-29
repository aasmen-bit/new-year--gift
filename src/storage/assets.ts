import { useEffect, useState } from 'react';
import { getAsset, putAsset } from './db';
import { newId } from '../content/normalize';

/** Файлы из опубликованного site-content.json (только чтение). */
const published = new Map<string, Blob>();
export const registerPublished = (id: string, blob: Blob) => published.set(id, blob);
export const readAsset = async (id: string) => (await getAsset(id).catch(() => undefined)) ?? published.get(id);

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_SIDE = 1800;

/** Проверяет, при необходимости уменьшает и сохраняет картинку. Возвращает id. */
export async function storeImage(file: File): Promise<string> {
  if (!ALLOWED.includes(file.type)) throw new Error('Подойдут только JPG, PNG, WebP или GIF. Фото из iPhone в HEIC сначала сохраните как JPG.');
  if (file.size > 25 * 1024 * 1024) throw new Error('Файл больше 25 МБ. Выберите файл поменьше.');
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Не получилось прочитать изображение. Возможно, файл повреждён.');
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  let blob: Blob = file;
  // GIF не трогаем (анимация), маленькие файлы тоже (чтобы пиксель-арт остался чётким).
  if (file.type !== 'image/gif' && (scale < 1 || file.size > 700 * 1024)) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.88));
    if (out) blob = out;
  }
  bitmap.close();
  const id = 'a_' + newId() + newId();
  try {
    await putAsset(id, blob);
  } catch {
    throw new Error('Браузер не смог сохранить файл: не хватает места или хранилище отключено.');
  }
  return id;
}

export function useAssetUrl(id: string | null): string | null {
  const [state, setState] = useState<{ id: string; url: string } | null>(null);
  useEffect(() => {
    if (!id) return;
    let url = '';
    let alive = true;
    readAsset(id).then((blob) => {
      if (!alive || !blob) return;
      url = URL.createObjectURL(blob);
      setState({ id, url });
    });
    return () => {
      alive = false;
      setState(null);
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);
  return id && state?.id === id ? state.url : null;
}
