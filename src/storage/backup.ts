import { assetIds, normalizeContent } from '../content/normalize';
import type { SiteContent } from '../content/types';
import { readAsset } from './assets';

export interface Backup {
  format: 'new-year-gift';
  version: 1;
  content: SiteContent;
  assets: Record<string, string>; // id → data URL
  /** Какие письма прочитаны. Применяется только при ручном импорте. */
  progress?: unknown;
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

function toBlob(dataUrl: string): Blob {
  const m = /^data:(image\/(?:png|jpeg|webp|gif));base64,(.*)$/.exec(dataUrl);
  if (!m) throw new Error('В файле есть повреждённое изображение.');
  const bin = atob(m[2]);
  return new Blob([Uint8Array.from(bin, (ch) => ch.charCodeAt(0))], { type: m[1] });
}

export async function makeBackup(content: SiteContent, progress?: unknown): Promise<Blob> {
  const assets: Record<string, string> = {};
  for (const id of new Set(assetIds(content))) {
    const blob = await readAsset(id);
    if (blob) assets[id] = await toDataUrl(blob);
  }
  const backup: Backup = { format: 'new-year-gift', version: 1, content, assets, progress };
  return new Blob([JSON.stringify(backup)], { type: 'application/json' });
}

/** Разбирает файл целиком до записи: при ошибке ничего не меняется. */
export function parseBackup(text: string): { content: SiteContent; files: [string, Blob][]; hasLetters: boolean; hasYear: boolean; hasCompanion: boolean; hasPuzzle: boolean; hasSleeper: boolean; hasSurprise: boolean; hasAvatarEdits: boolean; progress: unknown } {
  let data: Backup;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Это не JSON-файл резервной копии.');
  }
  if (data?.format !== 'new-year-gift' || data.version !== 1 || !data.content)
    throw new Error('Этот файл не похож на резервную копию этого сайта.');
  const files = Object.entries(data.assets ?? {}).map(([id, url]) => [id, toBlob(url)] as [string, Blob]);
  return { content: normalizeContent(data.content), files, hasLetters: 'letters' in data.content, hasYear: 'year' in data.content, hasCompanion: 'companion' in data.content, hasPuzzle: 'puzzle' in data.content, hasSleeper: 'sleeper' in data.content, hasSurprise: 'surprise' in data.content, hasAvatarEdits: typeof (data.content as { avatar?: unknown }).avatar === 'object' && (data.content as { avatar?: object }).avatar !== null && 'profiles' in (data.content as { avatar: object }).avatar, progress: data.progress };
}
