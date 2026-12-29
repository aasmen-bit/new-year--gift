import { isBuiltin } from '../features/puzzle/builtin';
import type { PuzzlePhoto, PuzzleSettings } from './types';

const SAMPLE: PuzzlePhoto[] = [
  { id: 'p-house', title: 'Зимний вечер', assetId: null, builtin: 'house', enabled: true, x: 50, y: 50 },
  { id: 'p-tree', title: 'Наша ёлка', assetId: null, builtin: 'tree', enabled: true, x: 50, y: 50 },
  { id: 'p-cat', title: 'Котик у камина', assetId: null, builtin: 'cat', enabled: true, x: 50, y: 50 },
  { id: 'p-lilies', title: 'Зимние лилии', assetId: null, builtin: 'lilies', enabled: true, x: 50, y: 50 },
];

export const defaultPuzzle: PuzzleSettings = { sectionId: 's3', photos: SAMPLE, winTitle: 'Ура! Ты справилась!', winText: 'Поздравляю! У тебя получилось собрать картинку!' };

const clamp = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : d);

/** Список фотографий из черновика, сохранения или импорта: лишнее отбрасывается, id уникальны. */
export function cleanPhotos(raw: unknown): PuzzlePhoto[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: PuzzlePhoto[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue;
    const r = item as Record<string, unknown>;
    const assetId = typeof r.assetId === 'string' && r.assetId ? r.assetId : null;
    const builtin = typeof r.builtin === 'string' && isBuiltin(r.builtin) ? r.builtin : '';
    if (!assetId && !builtin) continue;
    let id = typeof r.id === 'string' && r.id ? r.id : `p-x${out.length}`;
    while (seen.has(id)) id += '-2';
    seen.add(id);
    out.push({
      id,
      title: typeof r.title === 'string' ? r.title.slice(0, 120) : '',
      assetId,
      builtin: assetId ? '' : builtin,
      enabled: typeof r.enabled === 'boolean' ? r.enabled : true,
      x: clamp(r.x, 50),
      y: clamp(r.y, 50),
    });
  }
  return out;
}
