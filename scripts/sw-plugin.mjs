// Plugin Vite (V02-P7): sau khi build, tạo dist/sw.js từ src/sw-template.js với danh sách file + mã kiểm tra.
// Nội dung web đổi → __VERSION__ đổi → trình duyệt biết có phiên bản mới.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

const sha = (x) => createHash('sha256').update(x).digest('hex');

export function swPlugin() {
  let outDir = 'dist';
  let root = '.';
  return {
    name: 'tcvn-sw',
    apply: 'build',
    configResolved(c) { outDir = join(c.root, c.build.outDir); root = c.root; },
    closeBundle() {
      const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => relative(outDir, join(f.parentPath, f.name)).replaceAll('\\', '/'))
        .filter((f) => f !== 'sw.js')
        .sort();
      const hashed = files.map((f) => [f, sha(readFileSync(join(outDir, f)))]);
      const isPdfjs = ([f]) => f.startsWith('pdfjs/');
      const isText = ([f]) => f.startsWith('data/text/') && f !== 'data/text/index.json';
      const shell = hashed.filter((f) => !isPdfjs(f) && !isText(f));
      const pdfjs = hashed.filter(isPdfjs);
      const tpl = readFileSync(join(root, 'src/sw-template.js'), 'utf8').replace(/^\/\* global .*$/m, '');
      const pdfjsHash = sha(JSON.stringify(pdfjs)).slice(0, 10);
      const textHash = sha(JSON.stringify(hashed.filter(isText))).slice(0, 10);
      const version = sha(tpl + JSON.stringify(shell) + pdfjsHash + textHash).slice(0, 10);
      const values = { __VERSION__: version, __SHELL__: shell, __PDFJS__: pdfjs.map(([f]) => f), __PDFJS_HASH__: pdfjsHash, __TEXT_HASH__: textHash };
      const code = tpl.replace(/__(VERSION|SHELL|PDFJS_HASH|PDFJS|TEXT_HASH)__/g, (k) => JSON.stringify(values[k]));
      writeFileSync(join(outDir, 'sw.js'), code);
      console.log(`sw.js: phiên bản ${version}, ${shell.length} file chính, ${pdfjs.length} file PDF.js`);
    },
  };
}
