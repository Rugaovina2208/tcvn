// Kiểm thử module tiến độ (src/progress.js) với nơi lưu giả trong bộ nhớ.
// Chạy: npm run test:progress

const mem = new Map();
const fakeStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.localStorage = fakeStorage;

const P = await import('../src/progress.js');
P._setStorage(fakeStorage);
// Đồng hồ giả: mỗi lần hỏi giờ thì tiến 1 giây (để các thao tác liên tiếp có thời điểm khác nhau)
let fakeNow = Date.parse('2026-12-23T08:00:00Z');
P._setClock(() => new Date((fakeNow += 1000)));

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

P.removeBookmark(doc.id, 2);
check('xoá dấu trang → còn 1 dấu', P.getProgress(doc).bookmarks.length === 1);

// ---------- V02-P1: chuyển dữ liệu V01 → v2 ----------
console.log('\n— Chuyển dữ liệu V01 —');
const v1 = {
  version: 1,
  updatedAt: '2026-12-22T06:42:19.654Z',
  docs: {
    'tcvn-5575-2024': { seen: [2, 3], current: 3, total: null, lastRead: '2026-12-22T06:41:47.262Z', finished: false, finishedAt: null, bookmarks: [] },
    'tcvn-3116-2022': { seen: [1, 2, 3, 4, 5, 6, 7, 8], current: 8, total: 8, lastRead: '2026-12-22T07:00:00.000Z', finished: true, finishedAt: '2026-12-22T07:00:00.000Z', bookmarks: [{ page: 4, label: 'Bảng 1', createdAt: '2026-12-22T06:59:00.000Z' }] },
  },
};
mem.clear();
mem.set(P.OLD_KEY, JSON.stringify(v1));
P._setStorage(fakeStorage);
const d5575 = { id: 'tcvn-5575-2024', soTrang: 40 };
p = P.getProgress(d5575);
check('mở bản V02 trên máy có dữ liệu V01 → giữ nguyên tiến độ', p.seenCount === 2 && p.currentPage === 3 && p.status === 'reading' && p.lastRead === v1.docs['tcvn-5575-2024'].lastRead, JSON.stringify(p));
p = P.getProgress(doc);
check('… Đã xong + dấu trang cũng giữ', p.status === 'done' && p.bookmarks.length === 1 && p.bookmarks[0].label === 'Bảng 1', JSON.stringify(p));
check('… đã ghi bản v2, bản V01 vẫn còn (giữ 30 ngày)', JSON.parse(mem.get(P.STORAGE_KEY)).version === 2 && mem.has(P.OLD_KEY));
fakeNow += 31 * 86_400_000;
P._setStorage(fakeStorage);
P.getProgress(doc);
check('sau 30 ngày → tự xoá bản V01', !mem.has(P.OLD_KEY) && mem.has(P.STORAGE_KEY));

// ---------- V02-P1: khớp dữ liệu 2 máy ----------
console.log('\n— Khớp dữ liệu 2 máy —');
// "Máy A" và "máy B" = 2 nơi lưu riêng; dùng chung module, đổi qua lại bằng _setStorage.
const memA = new Map(), memB = new Map();
const store = (m) => ({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) });
const A = store(memA), B = store(memB);
const onA = (fn) => { P._setStorage(A); fn(); return P.snapshot(); };
const onB = (fn) => { P._setStorage(B); fn(); return P.snapshot(); };
const D = { id: 'tcvn-5574-2018', soTrang: 193 };

let a = onA(() => { P.markSeen(D.id, 1); P.markSeen(D.id, 2); P.addBookmark(D.id, 34, 'Bảng 8'); P.addBookmark(D.id, 50, 'Mục 6'); });
let b = onB(() => { P.markSeen(D.id, 2); P.markSeen(D.id, 3); P.setCurrentPage(D.id, 40); });
let m = P.mergeData(a, b);
onA(() => P._replaceAll(m));
p = P.getProgress(D);
check('trang đã xem ở 2 máy được cộng dồn (1,2 + 2,3 = 3 trang)', p.seenCount === 3, JSON.stringify(p));
check('trang đang đọc: lấy bản mới hơn (máy B, trang 40)', p.currentPage === 40);
check('dấu trang ở máy A vẫn còn', p.bookmarks.length === 2);
check('khớp 2 lần ra cùng kết quả (khớp A+B = B+A)', JSON.stringify(P.mergeData(a, b).docs) === JSON.stringify(P.mergeData(b, a).docs));

b = onB(() => P._replaceAll(m));
a = onA(() => P.removeBookmark(D.id, 50));
b = onB(() => P.markSeen(D.id, 10)); // máy B vẫn còn dấu trang 50 (bản cũ)
m = P.mergeData(a, b);
onA(() => P._replaceAll(m));
p = P.getProgress(D);
check('dấu trang xoá ở máy A KHÔNG sống lại khi khớp với máy B', p.bookmarks.length === 1 && p.bookmarks[0].page === 34, JSON.stringify(p.bookmarks));
check('… trang 10 xem ở máy B vẫn được cộng', P.seenPages(D.id).has(10));

b = onB(() => P._replaceAll(m));
a = onA(() => P.resetDoc(D.id));
m = P.mergeData(b, a); // máy B (cũ, còn 4 trang đã xem) khớp với máy A vừa Đặt lại
p = (onB(() => P._replaceAll(m)), P.getProgress(D));
check('Đặt lại ở máy A thắng trang đã xem cũ ở máy B → Chưa đọc', p.status === 'unread' && p.seenCount === 0 && p.lastRead === null, JSON.stringify(p));
check('… Đặt lại vẫn giữ dấu trang', p.bookmarks.length === 1);
onB(() => P.markSeen(D.id, 5));
m = P.mergeData(P.snapshot(), a);
check('xem trang mới SAU khi Đặt lại thì vẫn được tính', P.mergeData(m, a).docs[D.id].seen[5] !== undefined);

a = onA(() => { P.setFinished(D.id, true); });
b = onB(() => { P.setFinished(D.id, false); }); // bấm bỏ "Đã xong" sau đó ở máy B
m = P.mergeData(a, b);
check('Đã xong: lần bấm sau cùng thắng (máy B bỏ → chưa xong)', m.docs[D.id].finished.value === false);

// ---------- V02-P1: sao lưu v2 + nhập file V01 ----------
console.log('\n— Sao lưu —');
P._setStorage(store(new Map()));
P.markSeen(D.id, 7); P.addBookmark(D.id, 7, 'Hình 3');
const bk2 = P.exportBackup();
check('file sao lưu mới có version 2', JSON.parse(bk2).version === 2 && JSON.parse(bk2).kind === 'progress-backup');
P.resetDoc(D.id); P.removeBookmark(D.id, 7);
P.importBackup(bk2);
p = P.getProgress(D);
check('Đặt lại + xoá dấu trang, rồi nhập file sao lưu → khôi phục cả hai', p.seenCount === 1 && p.bookmarks.length === 1 && p.status === 'reading' && p.lastRead, JSON.stringify(p));

P._setStorage(store(new Map()));
P.markSeen('tcvn-9395-2012', 1);
const r1 = P.importBackup(JSON.stringify({ app: 'doc-tcvn', kind: 'progress-backup', ...v1 }));
check('nhập file sao lưu của V01 → được 2 tài liệu', r1.docs === 2 && P.getProgress(d5575).seenCount === 2 && P.getProgress(doc).status === 'done');
check('… không mất tài liệu đang có trên máy', P.getProgress({ id: 'tcvn-9395-2012', soTrang: 20 }).seenCount === 1);
try { P.importBackup(JSON.stringify({ app: 'doc-tcvn', version: 3, docs: {} })); err = ''; } catch (e) { err = e.message; }
check('file của phiên bản mới hơn → báo lỗi', err.includes('mới hơn'), err);
check('dữ liệu hỏng trong file bị bỏ qua, không làm vỡ webapp', (() => { try { P.importBackup(JSON.stringify({ version: 2, docs: { x: { seen: { abc: 1, 3: 'không phải giờ' }, current: 'x', bookmarks: { 0: {} } } } })); return P.getProgress({ id: 'x', soTrang: 5 }).seenCount === 0; } catch { return false; } })());

// ---------- V02-P6: ghi chú / tô sáng ----------
console.log('\n— Ghi chú / tô sáng —');
P._setStorage(store(new Map()));
const n1 = P.addNote(D.id, { page: 3, rects: [[0.1, 0.2, 0.5, 0.02]], color: 'green', quote: 'chữ bôi', text: '' });
const n2 = P.addNote(D.id, { page: 1, rects: [[0.1, 0.5, 0.3, 0.1]] });
let ns = P.getNotes(D.id);
check('thêm 2 ghi chú → xếp theo trang', ns.length === 2 && ns[0].id === n2 && ns[1].id === n1 && ns[0].color === 'yellow');
P.updateNote(D.id, n1, { text: 'Kiểm tra lại bảng này', color: 'pink' });
ns = P.getNotes(D.id);
check('sửa ghi chú: đổi màu + thêm lời ghi', ns[1].text === 'Kiểm tra lại bảng này' && ns[1].color === 'pink' && ns[1].quote === 'chữ bôi');
check('vùng tô không hợp lệ → báo lỗi', (() => { try { P.addNote(D.id, { page: 0, rects: [] }); return false; } catch { return true; } })());
const bk3 = P.exportBackup();
P.removeNote(D.id, n2);
check('xoá ghi chú → còn 1, ghi chú đã xoá vẫn lưu dấu (để đồng bộ)', P.noteCount(D.id) === 1 && P.snapshot().docs[D.id].notes[n2].deleted === true);
P.importBackup(bk3);
check('nhập file sao lưu → ghi chú đã xoá được khôi phục', P.noteCount(D.id) === 2);
// 2 máy: máy A sửa ghi chú, máy B xoá ghi chú khác, máy B thêm ghi chú mới
P._setStorage(store(new Map()));
const base = P.addNote(D.id, { page: 2, rects: [[0, 0, 1, 0.1]] });
const other = P.addNote(D.id, { page: 4, rects: [[0, 0, 1, 0.1]] });
const shared = P.snapshot();
const nA = onA(() => { P._replaceAll(shared); P.updateNote(D.id, base, { text: 'sửa ở máy A' }); });
const nB = onB(() => { P._replaceAll(shared); P.removeNote(D.id, other); P.addNote(D.id, { page: 9, rects: [[0.2, 0.2, 0.2, 0.2]], text: 'mới ở máy B' }); });
P._setStorage(store(new Map()));
P._replaceAll(P.mergeData(nA, nB));
ns = P.getNotes(D.id);
check('khớp 2 máy: giữ lời sửa ở A, ghi chú B xoá thì mất, ghi chú B thêm thì có', ns.length === 2 && ns[0].text === 'sửa ở máy A' && ns[1].page === 9, JSON.stringify(ns.map((n) => [n.page, n.text])));
check('ghi chú hỏng trong dữ liệu bị bỏ qua', Object.keys(P.normalize({ version: 2, docs: { x: { notes: { a: { page: 1, rects: [[5, 0, 0, 0]], at: '2026-12-22T00:00:00.000Z' }, b: { page: 2, at: '2026-12-22T00:00:00.000Z' } } } } }).docs.x.notes).length === 0);

console.log('\n— Nhiều người dùng chung một máy (V03) —');
{
  const m = new Map();
  const A = 'a@thu.test', B = 'b@thu.test';
  const box = [{ page: 2, rects: [[0.1, 0.1, 0.2, 0.2]], text: 'của A' }, { page: 3, rects: [[0.1, 0.1, 0.2, 0.2]], text: 'của khách' }];
  m.set(P.OLD_KEY, JSON.stringify(v1)); // máy đi từ V01 → V02 → V03
  P._setStorage(store(m));
  P.addNote(D.id, box[0]);
  const before = JSON.stringify(P.snapshot().docs);
  check('dữ liệu V02 chuyển vào ngăn của A, không mất gì', P.claimGuest(A) && P.account() === A && JSON.stringify(P.snapshot().docs) === before);
  check('… giữ bản chụp để phòng', JSON.parse(m.get(P.KEPT_KEY)).acct === A);
  check('chuyển lại lần nữa (tắt máy giữa chừng) → không đổi', P.claimGuest(A) && JSON.stringify(P.snapshot().docs) === before);
  P.useAccount(null);
  check('A đăng xuất → ngăn chưa đăng nhập trống, dữ liệu V01 cũ không hiện lại', P.guestData() === null && P.getNotes(D.id).length === 0);
  P.useAccount(B);
  check('B vào → không thấy gì của A', Object.keys(P.snapshot().docs).length === 0);
  P.markSeen(D.id, 7);
  P.useAccount(A);
  check('A quay lại → còn nguyên, không có trang của B', JSON.stringify(P.snapshot().docs) === before);
  P.useAccount(null);
  P.setCurrentPage(D.id, 2);
  check('chỉ lật trang lúc chưa đăng nhập → không cần hỏi', P.guestData() === null);
  P.addNote(D.id, box[1]);
  check('đếm đúng dữ liệu lúc chưa đăng nhập', P.guestData()?.docs === 1 && P.guestData()?.notes === 1, JSON.stringify(P.guestData()));
  P.claimGuest(B);
  check('gộp vào B: có cả trang đã xem lẫn ghi chú', P.seenPages(D.id).has(7) && P.getNotes(D.id)[0]?.text === 'của khách');
  P.eraseAccount(A);
  check('xoá A khỏi máy → không còn dấu vết', ![...m.values()].some((v) => v.includes('của A')) && !m.has(P.OLD_KEY));
  const full = store(m); const set = full.setItem;
  P.useAccount(null); P.addNote(D.id, box[1]);
  full.setItem = (k, v) => { if (k.includes(':')) throw new Error('đầy'); set(k, v); };
  P._setStorage(full);
  check('bộ nhớ đầy khi gộp → báo lỗi, không mất dữ liệu', P.claimGuest(B) === false && P.account() === null && P.getNotes(D.id).length === 1);
}

console.log(fail ? `\n${fail} trường hợp SAI` : '\nTất cả đều đúng ✔');
process.exit(fail ? 1 : 0);
