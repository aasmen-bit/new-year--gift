/**
 * Логика пятнашек без интерфейса. Поле — массив длины n·n: board[позиция] = номер плитки.
 * Плитки пронумерованы 0…n·n−1 по правильному порядку; последняя (n·n−1) — «пустая».
 * Собранное поле: board[i] === i.
 */
export type Size = 3 | 4 | 5;
export const SIZES: { size: Size; label: string; level: string }[] = [
  { size: 3, label: '3×3', level: 'лёгкий' },
  { size: 4, label: '4×4', level: 'средний' },
  { size: 5, label: '5×5', level: 'сложный' },
];

export const solvedBoard = (n: number): number[] => Array.from({ length: n * n }, (_, i) => i);
export const isSolved = (b: number[]) => b.every((t, i) => t === i);
export const blankPos = (b: number[]) => b.indexOf(b.length - 1);

/** Соседи клетки по горизонтали и вертикали (не по диагонали). */
export function neighbors(pos: number, n: number): number[] {
  const r = Math.floor(pos / n), c = pos % n, out: number[] = [];
  if (r > 0) out.push(pos - n);
  if (r < n - 1) out.push(pos + n);
  if (c > 0) out.push(pos - 1);
  if (c < n - 1) out.push(pos + 1);
  return out;
}

/** Двигает плитку с позиции pos в пустую клетку, если они соседние. Иначе null. */
export function moveTile(b: number[], n: number, pos: number): number[] | null {
  const blank = blankPos(b);
  if (pos === blank || !neighbors(blank, n).includes(pos)) return null;
  const next = b.slice();
  [next[pos], next[blank]] = [next[blank], next[pos]];
  return next;
}

/**
 * Перемешивание: серия случайных допустимых ходов из собранного состояния (без шага назад).
 * Любая позиция, полученная такими ходами, решаема по построению. Собранное поле не возвращается.
 */
export function shuffleBoard(n: number, rnd: () => number = Math.random): number[] {
  const steps = n * n * 24;
  for (;;) {
    let b = solvedBoard(n), prevBlank = -1;
    for (let i = 0; i < steps; i++) {
      const blank = blankPos(b);
      const options = neighbors(blank, n).filter((p) => p !== prevBlank);
      const pos = options[Math.floor(rnd() * options.length)];
      prevBlank = blank;
      b = moveTile(b, n, pos)!;
    }
    if (!isSolved(b)) return b;
  }
}

/** Независимая проверка решаемости (чётность перестановки + строка пустой клетки). Используется в тестах. */
export function isSolvable(b: number[], n: number): boolean {
  const blank = b.length - 1;
  const seq = b.filter((t) => t !== blank);
  let inv = 0;
  for (let i = 0; i < seq.length; i++) for (let j = i + 1; j < seq.length; j++) if (seq[i] > seq[j]) inv++;
  const rowFromBottom = n - Math.floor(b.indexOf(blank) / n);
  return n % 2 === 1 ? inv % 2 === 0 : (inv + rowFromBottom) % 2 === 1;
}

export const formatTime = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
