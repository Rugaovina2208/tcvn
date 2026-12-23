// Kiểm thử sổ ghi chú chung (V03-P4): npm run test:notebook
const mem = new Map();
const store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.localStorage = store;
const P = await import('../src/progress.js');
const N = await import('../src/notebook.js');
P._setStorage(store);

let bad = 0;
const check = (n, c, x = '') => { if (!c) bad++; console.log(`${c ? '✔' : '✘'} ${n}${c ? '' : `  ${JSON.stringify(x)}`}`); };
const docs = [
  { id: 'b', stt: '002', soHieu: 'TCVN 4453:1995', ten: 'Kết cấu bê tông', nhom: 'bt', soTrang: 39 },
  { id: 'a', stt: '001', soHieu: 'TCVN 4055:2012', ten: 'Tổ chức thi công', nhom: 'tc', soTrang: 25 },
];
const r = (y) => [[0.1, y, 0.3, 0.02]];
P.addNote('b', { page: 5, rects: r(0.6), color: 'yellow', quote: 'Cường độ chịu nén', text: '' });
const area = P.addNote('b', { page: 5, rects: r(0.2), color: 'pink', text: 'Hỏi TVGS về mạch ngừng' });
P.addNote('a', { page: 9, rects: r(0.1), color: 'green', quote: 'nhật ký thi công', text: 'Đưa vào báo cáo' });
P.addBookmark('b', 5, 'Bảng 8');
P.addBookmark('b', 2, '');
const gone = P.addNote('a', { page: 1, rects: r(0.1), color: 'blue', text: 'đã xoá' });
P.removeNote('a', gone);

const all = N.collect(docs);
const f = (o) => N.filterItems(all, { ...N.emptyFilter(), ...o });
check('Gom đủ, bỏ mục đã xoá', all.length === 5, all.length);
check('Xếp theo tài liệu → trang → từ trên xuống', all.map((x) => `${x.doc.id}${x.page}${x.kind}`).join() === 'a9to,b2dau,b5dau,b5khoanh,b5to', all.map((x) => `${x.doc.id}${x.page}${x.kind}`));
check('Tìm không dấu trong ghi chú', f({ q: 'hoi tvgs' }).length === 1 && f({ q: 'mach ngung' })[0].id === area);
check('Tìm trong đoạn tô, nhãn dấu trang, số hiệu', f({ q: 'cuong do' }).length === 1 && f({ q: 'bang 8' }).length === 1 && f({ q: '4453' }).length === 4);
check('Mọi từ đều phải có', f({ q: 'hoi xyz' }).length === 0);
check('Lọc màu (bỏ dấu trang)', f({ mau: ['yellow', 'pink'] }).length === 2);
check('Lọc loại, tài liệu, lĩnh vực', f({ loai: ['dau'] }).length === 2 && f({ doc: 'a' }).length === 1 && f({ nhom: 'bt', loai: ['to'] }).length === 1);
check('Gom theo tài liệu', N.groupByDoc(all).map((g) => g.items.length).join() === '1,4');
const full = { q: 'bê tông', mau: ['yellow', 'pink'], loai: ['to'], doc: 'b', nhom: 'bt' };
check('Bộ lọc ↔ địa chỉ', JSON.stringify(N.filterFromHash(N.hashFromFilter(full))) === JSON.stringify(full) && N.hashFromFilter(N.emptyFilter()) === '#/ghi-chu');
check('Địa chỉ có giá trị lạ thì bỏ qua', N.filterFromHash('#/ghi-chu?mau=tim,yellow&loai=x').mau.join() === 'yellow');
check('Đường dẫn mở đúng trang, đúng vùng', N.itemHref(all[3]) === `#/doc/b?p=5&n=${area}` && N.itemHref(all[1]) === '#/doc/b?p=2');

P.setColorName('yellow', '  cần hỏi TVGS ');
check('Đặt tên màu', N.colorLabel('yellow') === 'vàng – cần hỏi TVGS' && N.colorLabel('pink') === 'hồng');
P.setColorName('pink', 'x');
P.setColorName('pink', '');
check('Để trống = bỏ tên', !('pink' in P.getColorNames()));
const file = P.exportBackup();
P.claimGuest('a@thu.test');
check('Nhận dữ liệu khách thì tên màu đi theo', P.getColorNames().yellow === 'cần hỏi TVGS');
P.useAccount('b@thu.test');
check('Người khác không thấy tên màu của mình', !P.getColorNames().yellow);
P.setColorName('yellow', 'của B');
P.importBackup(file);
check('Nhập sao lưu: không đè tên đang có', P.getColorNames().yellow === 'của B');
P.setColorName('yellow', '');
P.importBackup(file);
check('Nhập sao lưu: khôi phục tên còn thiếu', P.getColorNames().yellow === 'cần hỏi TVGS');
P.eraseAccount('b@thu.test');
check('Xoá khỏi máy: xoá cả tên màu', !P.getColorNames().yellow && ![...mem.keys()].some((k) => k.includes('b@thu.test')), [...mem.keys()]);
P.importBackup(JSON.stringify({ app: 'doc-tcvn', version: 2, docs: {}, colorNames: { yellow: 5, la: 'x', green: 'y'.repeat(99) } }));
const odd = P.getColorNames();
check('Tên màu hỏng trong file: bỏ qua / cắt ngắn', !odd.yellow && !odd.la && odd.green.length === 40, odd);
console.log(bad ? `\n${bad} mục SAI` : '\nTất cả đạt');
process.exit(bad ? 1 : 0);
