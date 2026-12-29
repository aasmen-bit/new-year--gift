/**
 * Хеш пароля редактора. crypto.subtle недоступен по http с телефона в локальной сети,
 * поэтому PBKDF2 не используется: это защита от случайного входа, а не от взлома.
 */
export function hashPassword(password: string, salt: string): string {
  let a = 0x811c9dc5, b = 0x01000193;
  const text = `${salt}\u0000${password}`;
  for (let round = 0; round < 2000; round++)
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i) + round;
      a = Math.imul(a ^ c, 0x01000193) >>> 0;
      b = Math.imul(b ^ (c + a), 0x85ebca6b) >>> 0;
    }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}
