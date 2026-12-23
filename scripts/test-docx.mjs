// Kiểm thử xuất Word (V03-P5): npm run test:docx
//   node scripts/test-docx.mjs --out <file.docx>   ghi thêm 1 file mẫu (dữ liệu giả) để mở thử bằng Word
import { crc32 as nodeCrc } from 'node:zlib';
import { writeFileSync } from 'node:fs';
const { zip, crc32, xml } = await import('../src/docx.js');
const { notesToDocx, wordFileName, filterText, imageKey } = await import('../src/note-word.js');

let bad = 0;
const check = (n, c, x = '') => { if (!c) bad++; console.log(`${c ? '✔' : '✘'} ${n}${c ? '' : `  ${JSON.stringify(x)}`}`); };

/** Đọc lại zip theo bảng mục lục cuối file, kiểm tra cả CRC. */
function unzip(u) {
  const v = new DataView(u.buffer, u.byteOffset, u.length);
  const end = u.length - 22;
  const out = {};
  let p = v.getUint32(end + 16, true);
  for (let i = 0; i < v.getUint16(end + 10, true); i++) {
    const nl = v.getUint16(p + 28, true), size = v.getUint32(p + 24, true), at = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl));
    const data = u.subarray(at + 30 + nl, at + 30 + nl + size);
    if (v.getUint32(p, true) !== 0x02014b50 || v.getUint32(at, true) !== 0x04034b50 || nodeCrc(data) !== v.getUint32(p + 16, true)) throw new Error('zip hỏng: ' + name);
    out[name] = data;
    p += 46 + nl;
  }
  return out;
}
/** Thẻ mở / đóng cân nhau, không có & lẻ. */
function wellFormed(s) {
  const stack = [];
  for (const [, close, name, self] of s.replace(/<\?.*?\?>/g, '').matchAll(/<(\/?)([\w:]+)[^<>]*?(\/?)>/g)) {
    if (self) continue;
    if (close) { if (stack.pop() !== name) return false; } else stack.push(name);
  }
  return !stack.length && !/&(?!amp;|lt;|gt;|quot;)/.test(s);
}

const bytes = new TextEncoder().encode('Đọc TCVN');
check('CRC đúng chuẩn', crc32(bytes) === nodeCrc(bytes));
check('Zip đọc lại được', new TextDecoder().decode(unzip(zip([['a.txt', 'Tiếng Việt'], ['b/c.bin', bytes]]))['a.txt']) === 'Tiếng Việt');
check('Ký tự làm hỏng Word bị bỏ', xml('a\u0000\u000b<&>"\ud83d b 😀') === 'a&lt;&amp;&gt;&quot; b 😀', xml('a\u0000\u000b<&>"\ud83d b 😀'));

// JPEG 1×1 điểm ảnh
const jpg = new Uint8Array(Buffer.from('/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oACAEBAAA/APn+v//Z', 'base64'));
const D1 = { id: 'a', soHieu: 'TCVN 4055:2012', ten: 'Tổ chức thi công' };
const D2 = { id: 'b', soHieu: 'TCVN 9393:2012', ten: 'Cọc – Phương pháp thử nghiệm', hieuLuc: { tinhTrang: 'het', thayTheBoi: [{ soHieu: 'TCVN 9393:2026' }], nguon: ['https://a.vn'], ngayTra: '2026-12-23' } };
const items = [
  { doc: D1, kind: 'dau', page: 3, quote: '', text: 'Bảng tiến độ' },
  { doc: D1, kind: 'to', page: 5, id: 'n1', color: 'yellow', quote: 'Đoạn trích mẫu: ắ ằ ẳ ẵ ặ ế ề ể ễ ệ ớ ờ ở ỡ ợ ứ ừ ử ữ ự đ Đ', text: 'Hỏi TVGS:\ndòng 2 <b>&' },
  { doc: D2, kind: 'khoanh', page: 7, id: 'n2', color: 'pink', quote: '', text: 'Có ảnh' },
  { doc: D2, kind: 'khoanh', page: 9, id: 'n3', color: 'blue', quote: '', text: '' },
];
const date = new Date(2026, 11, 3, 8, 5);
const file = notesToDocx(items, { names: { yellow: 'cần hỏi TVGS' }, filter: 'màu cần hỏi TVGS', images: new Map([[imageKey(items[2]), { bytes: jpg, w: 900, h: 300 }]]), date });
const z = unzip(file);
const text = (n) => new TextDecoder().decode(z[n]);
const doc = text('word/document.xml');
check('Đủ các phần của file Word', ['[Content_Types].xml', '_rels/.rels', 'word/document.xml', 'word/styles.xml', 'word/_rels/document.xml.rels', 'word/media/img1.jpg'].every((n) => z[n]));
check('Mọi XML đúng cấu trúc', Object.keys(z).filter((n) => /\.(xml|rels)$/.test(n)).every((n) => wellFormed(text(n))));
check('Giữ đúng dấu tiếng Việt', doc.includes(items[1].quote));
check('Xuống dòng và ký tự đặc biệt', doc.includes('<w:br/><w:t xml:space="preserve">dòng 2 &lt;b&gt;&amp;'));
check('Có số hiệu, trang, cảnh báo hiệu lực, tên màu, bộ lọc', ['TCVN 4055:2012 – Tổ chức thi công', 'Đã bị thay thế bởi TCVN 9393:2026 (tra ngày 23/12/2026)', 'cần hỏi TVGS', 'Chỉ gồm: màu', 'Xuất ngày 03/12/2026 · 4 mục, 2 tài liệu'].every((s) => doc.includes(s)));
check('Ảnh gắn đúng, không rộng quá khổ giấy', (doc.match(/r:embed="rImg1"/g) || []).length === 1 && Number(doc.match(/extent cx="(\d+)"/)[1]) <= 390 * 12700);
check('Vùng khoanh không có ảnh vẫn ghi rõ trang', doc.includes('Vùng khoanh ở trang 9'));
check('Không ghi tên người dùng vào file', !/creator|lastModifiedBy/.test(text('docProps/core.xml')));
check('Tên file theo ngày trên máy', wordFileName(date) === 'ghi-chu-tcvn-2026-12-03.docx');
const cat = { taiLieu: [D1], nhom: [{ id: 'g', name: 'Bê tông' }] };
check('Mô tả bộ lọc', filterText({ q: 'cọc', mau: ['pink'], loai: ['dau'], doc: 'a', nhom: 'g' }, cat, {}) === 'có chữ “cọc”; màu hồng; dấu trang; TCVN 4055:2012; lĩnh vực Bê tông' && filterText({ q: '', mau: [], loai: [], doc: '', nhom: '' }, cat, {}) === '');
const o = process.argv.indexOf('--out');
if (o > 0) { writeFileSync(process.argv[o + 1], file); console.log('Đã ghi file mẫu'); }
console.log(bad ? `\n${bad} mục SAI` : '\nTất cả đạt');
process.exit(bad ? 1 : 0);
