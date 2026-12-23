// Kiểm thử quy tắc tự giữ tài liệu vừa mở (src/offline-rules.js). Chạy: npm run test:offline
import { autoToDrop } from '../src/offline-rules.js';
let fail = 0;
const check = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fail++;
  console.log(`${ok ? '✔' : '✘'} ${name}${ok ? '' : `  ${JSON.stringify(got)}`}`);
};
const r = (kind, size, t) => ({ kind, size, openedAt: `2026-12-0${t}T00:00:00.000Z` });
check('≤ 5 bản tự giữ: không bỏ gì', autoToDrop({ a: r('auto', 1, 1), b: r('auto', 1, 2) }), []);
const six = Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`d${i}`, r('auto', 1, i)]));
check('6 bản: bỏ bản mở lâu nhất', autoToDrop(six), ['d1']);
check('bản người dùng lưu không bao giờ bị bỏ', autoToDrop({ ...six, d1: r('saved', 1, 1) }), []);
check('quá dung lượng: bỏ bản cũ, giữ bản vừa mở', autoToDrop({ a: r('auto', 60, 1), b: r('auto', 60, 2) }, 5, 100), ['a']);
check('bản vừa mở luôn được giữ dù lớn', autoToDrop({ a: r('auto', 500, 1) }, 5, 100), []);
console.log(fail ? `\n${fail} trường hợp SAI` : '\nTất cả đều đúng ✔');
process.exit(fail ? 1 : 0);
