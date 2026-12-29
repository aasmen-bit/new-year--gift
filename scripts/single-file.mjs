// Склеивает сборку в один HTML, который открывается двойным щелчком.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const dir = 'dist/assets';
const files = readdirSync(dir);
const read = (f) => readFileSync(`${dir}/${f}`);
let css = files.filter((f) => f.endsWith('.css')).map((f) => read(f).toString()).join('\n');
for (const f of files.filter((f) => /\.woff2?$/.test(f))) {
  const uri = `data:font/${f.split('.').pop()};base64,${read(f).toString('base64')}`;
  css = css.replaceAll(`./${f}`, uri);
}
// кадры персонажей (.webp) в обычной сборке лежат отдельными файлами; здесь вшиваем их в код
const inlineWebp = (code) =>
  code.replace(/new URL\((['"`])([^'"`]+\.webp)\1,\s*import\.meta\.url\)\.href/g, (_, _q, f) => JSON.stringify(`data:image/webp;base64,${read(f).toString('base64')}`));
const js = inlineWebp(files.filter((f) => f.endsWith('.js')).map((f) => read(f).toString()).join('\n')).replace(/<\/script/g, '<\\/script');
const html = readFileSync('dist/index.html', 'utf8')
  .replace(/<script type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
  .replace('</body>', () => `<script type="module">${js}</script></body>`);
writeFileSync('dist/gift-single.html', html);
