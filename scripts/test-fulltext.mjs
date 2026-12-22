// Kiểm thử tìm trong nội dung (src/fulltext.js) với dữ liệu giả (không dùng chữ thật của tài liệu).
// Chạy: npm run test:fulltext

import { tokenize, highlight } from '../src/search.js';
import * as FT from '../src/fulltext.js';
import { joinItems, indexPage, phraseRegex, findInPage, fromTcvn3 } from '../src/pagetext.js';

let fail = 0;
const check = (name, cond, extra = '') => {
  if (!cond) fail++;
  console.log(`${cond ? '✔' : '✘'} ${name}${cond ? '' : '  ' + extra}`);
};
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

FT._setData({ docs: { a: { textPages: 3 }, b: { textPages: 2 } } }, {
  a: [
    'Trang mở đầu. Phạm vi áp dụng.',
    'Chiều dày lớp bê tông bảo vệ cốt thép không nhỏ hơn 20 mm đối với bản sàn.',
    'Bê tông phải được bảo dưỡng. Lớp phủ bề mặt chống thấm. Cốt thép bảo vệ chống gỉ.',
  ],
  b: [
    'Cọc khoan nhồi - Thi công và nghiệm thu.',
    'Kiểm tra lớp bê tông bảo vệ của cọc.',
  ],
});

let r = FT.searchPages(tokenize('lop be tong bao ve'));
check('gõ không dấu "lop be tong bao ve" → tìm được ở 2 tài liệu', r.size === 2 && r.has('a') && r.has('b'), JSON.stringify([...r]));
check('… tài liệu a: trang 2 (đúng cả cụm) đứng trước trang 3 (chỉ có đủ từ rời)', r.get('a')[0].page === 2 && r.get('a')[0].exact && r.get('a').some((h) => h.page === 3 && !h.exact), JSON.stringify(r.get('a')));
r = FT.searchPages(tokenize('khoan nhoi'));
check('"khoan nhoi" → chỉ tài liệu b, trang 1', r.size === 1 && r.get('b')[0].page === 1);
r = FT.searchPages(tokenize('xyz bê tông'));
check('có từ không xuất hiện → không ra kết quả', r.size === 0);
r = FT.searchPages(tokenize('tông'));
check('khớp đầu từ: "tông" không khớp giữa từ', [...r.values()].flat().length === 3);
r = FT.searchPages(tokenize('20 mm'));
check('tìm số + đơn vị "20 mm"', r.get('a')?.[0].page === 2);
r = FT.searchPages(tokenize('bê tông'), new Set(['b']));
check('chỉ tìm trong tài liệu đã lọc', r.size === 1 && r.has('b'));

const sn = FT.snippet('a', 2, tokenize('bao ve'), 60);
check('đoạn trích chứa chỗ khớp, có dấu "…" khi bị cắt', sn.includes('bảo vệ') && sn.includes('…'), sn);
const html = highlight(sn, tokenize('bao ve'), esc);
check('tô sáng đúng chữ gốc có dấu', html.includes('<mark>bảo</mark>') && html.includes('<mark>vệ</mark>'), html);
check('đoạn trích tài liệu không có → chuỗi rỗng', FT.snippet('zzz', 1, ['a']) === '');

// ---------- Tìm trong 1 trang (Trình đọc, P4) ----------
const item = (str, x, y = 700, w = str.length * 5) => ({ str, transform: [10, 0, 0, 10, x, y], width: w, height: 10, hasEOL: false });
// "bê tông" lưu từng chữ cái rời (như nhiều PDF), rồi 1 dòng mới
const chars = [...'bê'].map((c, i) => item(c, 100 + i * 5, 700, 5)).concat([...'tông'].map((c, i) => item(c, 115 + i * 5, 700, 5)));
const { raw, starts } = joinItems([...chars, item('cốt thép', 100, 680)]);
check('ghép chữ rời theo toạ độ: "bê tông / cốt thép"', raw === 'bê tông\ncốt thép', JSON.stringify(raw));
check('vị trí từng mẩu chữ đúng', starts[0] === 0 && starts[2] === 3 && starts[6] === 8, JSON.stringify(starts));
const idx = indexPage(raw);
let hits = findInPage(idx, phraseRegex(tokenize('tong cot')));
check('tìm cụm qua xuống dòng "tong cot" → 1 chỗ, đúng vị trí chữ gốc', hits.length === 1 && raw.slice(hits[0].s, hits[0].e) === 'tông\ncốt', JSON.stringify(hits));
hits = findInPage(idx, phraseRegex(tokenize('ong')));
check('không khớp giữa từ ("ong" ≠ "tông")', hits.length === 0);
const nfd = indexPage('Be\u0302 to\u0302ng be tong');
hits = findInPage(nfd, phraseRegex(tokenize('bê tông')));
check('chữ dạng NFD (dấu rời) vẫn tìm được, 2 chỗ', hits.length === 2 && hits[0].s === 0 && hits[0].e === 9, JSON.stringify(hits));
const old = 'Bª t«ng cèt thÐp ph¶i ®¹t yªu cÇu. Bª t«ng b¶o vÖ.';
const oi = indexPage(old);
check('nhận ra font cũ TCVN3', oi.tcvn3 === true);
check('đổi TCVN3 → Unicode', fromTcvn3('Bª t«ng cèt thÐp') === 'Bê tông cốt thép', fromTcvn3('Bª t«ng cèt thÐp'));
hits = findInPage(oi, phraseRegex(tokenize('be tong')));
check('tìm được trong chữ font cũ, tô đúng chỗ', hits.length === 2 && old.slice(hits[0].s, hits[0].e) === 'Bª t«ng', JSON.stringify(hits));

console.log(fail ? `\n${fail} trường hợp SAI` : '\nTất cả đều đúng ✔');
process.exit(fail ? 1 : 0);
