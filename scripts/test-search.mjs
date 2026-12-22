// Kiểm thử ô tìm bằng các câu tìm mẫu, trên danh mục thật.
// Chạy: npm run test:search

import { readFile } from 'node:fs/promises';
import { search, highlight } from '../src/search.js';

const cat = JSON.parse(await readFile(new URL('../public/data/documents.json', import.meta.url), 'utf8'));
const docs = cat.taiLieu;
const stt = (list) => list.map((d) => d.stt).sort();
const year2012 = stt(docs.filter((d) => d.nam === 2012));

// [câu tìm, kiểu so sánh, danh sách STT mong đợi]
//   'exact'    : kết quả phải đúng bằng danh sách
//   'includes' : kết quả phải chứa các STT này
const CASES = [
  ['coc khoan nhoi', 'exact', ['008', '026']],
  ['Cọc khoan nhồi', 'exact', ['008', '026']],
  ['4453', 'exact', ['002']],
  ['4453-1995', 'exact', ['002']],
  ['4453:1995', 'exact', ['002']],
  ['TCVN 5574', 'exact', ['031']],
  ['12705-5', 'exact', ['018']],
  ['qcvn', 'exact', ['021', '025']],
  ['nghi dinh', 'exact', ['024']],
  ['nd 207', 'exact', ['024']],
  ['son vecni', 'exact', ['018', '019', '020', '022']],
  ['2012', 'exact', year2012],
  ['be tong', 'includes', ['002', '005', '007', '009', '010', '029', '031', '034']],
  ['nen mong', 'includes', ['039']],
  ['xyz khong co', 'exact', []],
];

let fail = 0;
for (const [q, mode, expected] of CASES) {
  const got = stt(search(docs, q));
  const ok =
    mode === 'exact'
      ? got.join() === [...expected].sort().join()
      : expected.every((s) => got.includes(s));
  if (!ok) fail++;
  console.log(`${ok ? '✔' : '✘'} "${q}" → ${got.length} kết quả${ok ? '' : `  (mong đợi ${mode === 'exact' ? '' : 'có '}${expected.join(', ')}; nhận ${got.join(', ')})`}`);
}

// Tô sáng
const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const h = highlight('Cọc khoan nhồi - Thi công', ['coc', 'nhoi'], esc);
const hOk = h === '<mark>Cọc</mark> khoan <mark>nhồi</mark> - Thi công';
if (!hOk) fail++;
console.log(`${hOk ? '✔' : '✘'} tô sáng: ${h}`);

console.log(fail ? `\n${fail} trường hợp SAI` : '\nTất cả đều đúng ✔');
process.exit(fail ? 1 : 0);
