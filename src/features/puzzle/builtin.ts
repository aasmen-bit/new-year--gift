import house from './img/house.webp';
import tree from './img/tree.webp';
import cat from './img/cat.webp';
import lilies from './img/lilies.webp';

/** Картинки, которые идут вместе с сайтом (пока нет своих). Ключ хранится в PuzzlePhoto.builtin. */
const BUILTIN: Record<string, string> = { house, tree, cat, lilies };

export const builtinUrl = (key: string): string | null => BUILTIN[key] ?? null;
export const isBuiltin = (key: string) => key in BUILTIN;
