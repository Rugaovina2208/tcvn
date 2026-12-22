// Kiểm thử module tiến độ (src/progress.js) với nơi lưu giả trong bộ nhớ.
// Chạy: npm run test:progress

const mem = new Map();
const fakeStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.localStorage = fakeStorage;

const P = await import('../src/progress.js');
P._setStorage(fakeStorage);

const doc = { id: 'tcvn-3116-2022', soTrang: 8 };
const doc2 = { id: 'tcvn-4453-1995', soTrang: 39 };
let fail = 0;
const check = (name, cond, extra = '') => {
  if (!cond) fail++;
  console.log(`${cond ? '✔' : '✘'} ${name}${cond ? '' : '  ' + extra}`);
};

let p = P.getProgress(doc);
check('chưa có dữ liệu → Chưa đọc, 0%', p.status === 'unread' && p.percent === 0);

P.setCurrentPage(doc.id, 1);
check('chỉ mở tài liệu ở trang 1 (chưa xem trang nào) → vẫn Chưa đọc', P.getProgress(doc).status === 'unread');

P.setCurrentPage(doc.id, 3);
p = P.getProgress(doc);
check('lật nhanh tới trang 3 (chưa xem đủ 5 giây trang nào) → Đang đọc, 0%', p.status === 'reading' && p.percent === 0, JSON.stringify(p));

P.markSeen(doc.id, 1); P.markSeen(doc.id, 2); P.markSeen(doc.id, 2);
p = P.getProgress(doc);
check('xem 2/8 trang → Đang đọc 25%', p.status === 'reading' && p.percent === 25 && p.seenCount === 2, JSON.stringify(p));
check('trang đang đọc = 3', p.currentPage === 3);
check('dữ liệu đã ghi vào localStorage, có version', JSON.parse(mem.get(P.STORAGE_KEY)).version === P.VERSION);

for (let i = 1; i <= 7; i++) P.markSeen(doc.id, i);
check('xem 7/8 (87%) → chưa gợi ý xong', !P.getProgress(doc).suggestDone);
P.markSeen(doc.id, 8);
check('xem 8/8 → gợi ý "Đã đọc xong"', P.getProgress(doc).suggestDone);

P.setFinished(doc.id, true);
p = P.getProgress(doc);
check('bấm Đã đọc xong → Đã xong 100%', p.status === 'done' && p.percent === 100);

P.setActualPages(doc.id, 6);
p = P.getProgress(doc);
check('file thật chỉ 6 trang → tổng = 6, bỏ trang 7-8', p.total === 6 && p.seenCount === 6, JSON.stringify(p));

P.addBookmark(doc.id, 4, 'Bảng 1'); P.addBookmark(doc.id, 2, 'Mục 2'); P.addBookmark(doc.id, 4, 'Bảng 1 – mác chống thấm');
p = P.getProgress(doc);
check('dấu trang: 2 dấu, sắp theo trang, sửa nhãn', p.bookmarks.length === 2 && p.bookmarks[0].page === 2 && p.bookmarks[1].label.includes('mác'));

const backup = P.exportBackup();
P.resetDoc(doc.id);
p = P.getProgress(doc);
check('Đặt lại → Chưa đọc, giữ dấu trang', p.status === 'unread' && p.bookmarks.length === 2);

// Nhập sao lưu: gộp
P.markSeen(doc2.id, 5);
const r = P.importBackup(backup);
p = P.getProgress(doc);
check('nhập sao lưu → khôi phục Đã xong', p.status === 'done' && p.seenCount === 6 && r.docs === 1, JSON.stringify(p));
check('nhập sao lưu không xoá tài liệu khác', P.getProgress(doc2).seenCount === 1);

let err = '';
try { P.importBackup('{"foo":1}'); } catch (e) { err = e.message; }
check('file sai định dạng → báo lỗi', err.includes('không phải file sao lưu'), err);
try { P.importBackup('không phải json'); err = ''; } catch (e) { err = e.message; }
check('file không phải JSON → báo lỗi', err.includes('JSON'), err);

const long = { id: 'tcvn-5574-2018', soTrang: 193 };
P.markSeen(long.id, 1);
check('tài liệu 193 trang, xem 1 trang → hiện 1% (không phải 0%)', P.getProgress(long).percent === 1);

const s = P.summary([doc, doc2, { id: 'x', soTrang: 10 }]);
check('tổng quan: 1 xong, 1 đang đọc, 1 chưa đọc', s.done === 1 && s.reading === 1 && s.unread === 1, JSON.stringify(s));

console.log(fail ? `\n${fail} trường hợp SAI` : '\nTất cả đều đúng ✔');
process.exit(fail ? 1 : 0);
