// Tiến độ đọc — lưu trên trình duyệt (localStorage), không cần máy chủ.
//
// Dữ liệu (key `tcvn.progress.v1`):
// {
//   version: 1,
//   updatedAt: ISO,
//   docs: {
//     "<id tài liệu>": {
//       seen: [1, 2, 5],        // các trang đã xem (≥ 5 giây)
//       current: 5,             // trang đang đọc
//       total: 97,              // số trang thật của file (sửa theo file khi mở — F-07)
//       lastRead: ISO,          // lần đọc cuối
//       finished: false, finishedAt: ISO|null,
//       bookmarks: [{ page: 12, label: "Bảng 8", createdAt: ISO }]
//     }
//   }
// }
// Đổi cấu trúc dữ liệu thì tăng VERSION và viết hàm chuyển đổi trong migrate().

export const STORAGE_KEY = 'tcvn.progress.v1';
const SETTINGS_KEY = 'tcvn.settings.v1';
export const VERSION = 1;
export const DONE_SUGGEST = 0.95; // xem ≥ 95% số trang thì gợi ý "Đã đọc xong"

export const STATUS = {
  unread: 'Chưa đọc',
  reading: 'Đang đọc',
  done: 'Đã xong',
};

// ---------- Lưu / đọc ----------

/** Nơi lưu: localStorage; nếu trình duyệt chặn (chế độ riêng tư…) thì giữ tạm trong bộ nhớ. */
let storage = (() => {
  try {
    const k = '__tcvn_test__';
    globalThis.localStorage.setItem(k, '1');
    globalThis.localStorage.removeItem(k);
    return globalThis.localStorage;
  } catch {
    const mem = new Map();
    return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), memory: true };
  }
})();

/** Dùng cho kiểm thử: thay nơi lưu. */
export function _setStorage(s) { storage = s; cache = null; }

export const storageIsPersistent = () => !storage.memory;

const empty = () => ({ version: VERSION, updatedAt: null, docs: {} });

function migrate(data) {
  if (!data || typeof data !== 'object' || typeof data.docs !== 'object') return empty();
  // version 1 là bản đầu tiên — chưa có gì để chuyển đổi.
  return { ...data, version: VERSION };
}

let cache = null;
function load() {
  if (cache) return cache;
  try {
    cache = migrate(JSON.parse(storage.getItem(STORAGE_KEY) || 'null'));
  } catch {
    cache = empty();
  }
  return cache;
}

let lastSaveError = null;
function save() {
  const data = load();
  data.updatedAt = new Date().toISOString();
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    lastSaveError = null;
  } catch (e) {
    lastSaveError = e; // hết dung lượng… — vẫn giữ trong bộ nhớ của phiên này
  }
  listeners.forEach((fn) => fn());
}
export const saveError = () => lastSaveError;

const listeners = new Set();
/** Gọi `fn` mỗi khi tiến độ thay đổi. Trả về hàm huỷ đăng ký. */
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Mở webapp ở 2 tab: tab này ghi thì tab kia cập nhật theo.
globalThis.addEventListener?.('storage', (e) => {
  if (e.key === STORAGE_KEY) { cache = null; listeners.forEach((fn) => fn()); }
});

function rec(id, create = false) {
  const docs = load().docs;
  if (!docs[id] && create) docs[id] = { seen: [], current: 1, total: null, lastRead: null, finished: false, finishedAt: null, bookmarks: [] };
  return docs[id] ?? null;
}

const now = () => new Date().toISOString();

// ---------- Đọc tiến độ ----------

const totalOf = (doc, r) => r?.total || doc.soTrang || 1;

/**
 * Tiến độ của một tài liệu (dùng cho Thư viện và Trình đọc).
 * @returns {{currentPage:number, seenCount:number, total:number, percent:number,
 *   status:'unread'|'reading'|'done', lastRead:string|null, finished:boolean,
 *   suggestDone:boolean, bookmarks:{page:number,label:string}[]}}
 */
export function getProgress(doc) {
  const r = rec(doc.id);
  const total = totalOf(doc, r);
  if (!r) return { currentPage: 1, seenCount: 0, total, percent: 0, status: 'unread', lastRead: null, finished: false, suggestDone: false, bookmarks: [] };
  const seenCount = r.seen.filter((p) => p >= 1 && p <= total).length;
  const ratio = seenCount / total;
  // Đã xem ít nhất 1 trang thì hiện tối thiểu 1% (tài liệu dài: 1/193 trang không hiện "0%" khi đang đọc)
  const percent = r.finished ? 100 : seenCount === 0 ? 0 : Math.min(100, Math.max(1, Math.floor(ratio * 100)));
  const currentPage = Math.min(Math.max(1, r.current || 1), total);
  // "Đang đọc" khi đã xem ≥ 1 trang đủ 5 giây HOẶC đã lật qua trang 1 (lật nhanh vẫn tính là đang đọc;
  // % thì chỉ đếm trang xem đủ 5 giây). Chỉ mở rồi đóng ở trang 1 thì vẫn là "Chưa đọc".
  const status = r.finished ? 'done' : seenCount > 0 || currentPage > 1 ? 'reading' : 'unread';
  return {
    currentPage,
    seenCount,
    total,
    percent,
    status,
    lastRead: r.lastRead,
    finished: r.finished,
    suggestDone: !r.finished && ratio >= DONE_SUGGEST,
    bookmarks: [...r.bookmarks].sort((a, b) => a.page - b.page),
  };
}

/** Các trang đã xem (Set) — cho bản đồ trang. */
export function seenPages(docId) {
  return new Set(rec(docId)?.seen ?? []);
}

/** Tài liệu đang đọc dở, mới nhất trước. */
export function recentlyRead(docs, limit = 3) {
  return docs
    .map((d) => ({ doc: d, p: getProgress(d) }))
    .filter((x) => x.p.status === 'reading' && x.p.lastRead)
    .sort((a, b) => b.p.lastRead.localeCompare(a.p.lastRead))
    .slice(0, limit);
}

/** Tổng quan: số đã xong / đang đọc / chưa đọc. */
export function summary(docs) {
  const s = { done: 0, reading: 0, unread: 0, total: docs.length };
  for (const d of docs) s[getProgress(d).status]++;
  return s;
}

// ---------- Ghi tiến độ ----------

/** Ghi trang đang đọc (mỗi khi đổi trang). */
export function setCurrentPage(docId, page) {
  const r = rec(docId, true);
  if (r.current === page && r.lastRead && Date.now() - Date.parse(r.lastRead) < 60_000) return;
  r.current = page;
  r.lastRead = now();
  save();
}

/** Đánh dấu một trang đã xem. Trả về true nếu là trang mới. */
export function markSeen(docId, page) {
  const r = rec(docId, true);
  r.lastRead = now();
  if (r.seen.includes(page)) { save(); return false; }
  r.seen.push(page);
  r.seen.sort((a, b) => a - b);
  save();
  return true;
}

/** Số trang thật của file (F-07): nếu danh mục ghi lệch thì dùng số của file. */
export function setActualPages(docId, total) {
  const r = rec(docId, true);
  if (r.total === total) return;
  r.total = total;
  r.seen = r.seen.filter((p) => p <= total);
  if (r.current > total) r.current = total;
  save();
}

export function setFinished(docId, finished) {
  const r = rec(docId, true);
  r.finished = finished;
  r.finishedAt = finished ? now() : null;
  r.lastRead = now();
  save();
}

/** Đặt lại tiến độ (giữ dấu trang). */
export function resetDoc(docId) {
  const r = rec(docId);
  if (!r) return;
  Object.assign(r, { seen: [], current: 1, lastRead: null, finished: false, finishedAt: null });
  save();
}

export function addBookmark(docId, page, label) {
  const r = rec(docId, true);
  const existing = r.bookmarks.find((b) => b.page === page);
  if (existing) existing.label = label;
  else r.bookmarks.push({ page, label, createdAt: now() });
  save();
}

export function removeBookmark(docId, page) {
  const r = rec(docId);
  if (!r) return;
  r.bookmarks = r.bookmarks.filter((b) => b.page !== page);
  save();
}

// ---------- Cài đặt ----------

export function getSettings() {
  try {
    return { autoTrack: true, ...JSON.parse(storage.getItem(SETTINGS_KEY) || '{}') };
  } catch {
    return { autoTrack: true };
  }
}
export function setSetting(key, value) {
  const s = getSettings();
  s[key] = value;
  try { storage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* bỏ qua */ }
}

// ---------- Sao lưu (F-34) ----------

/** Nội dung file sao lưu (.json). */
export function exportBackup() {
  return JSON.stringify({ app: 'doc-tcvn', kind: 'progress-backup', exportedAt: now(), ...load() }, null, 2);
}

function validRecord(r) {
  return r && typeof r === 'object' && Array.isArray(r.seen ?? []);
}

/**
 * Nhập file sao lưu: GỘP với tiến độ đang có (không mất gì).
 * Trang đã xem: hợp lại · trang đang đọc & lần đọc cuối: lấy bản mới hơn ·
 * đã xong: một trong hai là xong thì xong · dấu trang: hợp lại.
 * @returns {{docs:number}} số tài liệu trong file
 * @throws {Error} nếu file không đúng định dạng
 */
export function importBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('File không phải JSON hợp lệ.'); }
  if (!data || typeof data.docs !== 'object' || (data.app && data.app !== 'doc-tcvn'))
    throw new Error('File này không phải file sao lưu tiến độ của Đọc TCVN.');
  if (Number(data.version) > VERSION)
    throw new Error('File sao lưu được tạo bởi phiên bản webapp mới hơn. Hãy cập nhật webapp rồi nhập lại.');
  const incoming = migrate(data).docs;
  const mine = load().docs;
  let count = 0;
  for (const [id, r] of Object.entries(incoming)) {
    if (!validRecord(r)) continue;
    count++;
    const m = mine[id];
    const clean = {
      seen: [...new Set((r.seen ?? []).map(Number).filter((p) => Number.isInteger(p) && p > 0))].sort((a, b) => a - b),
      current: Number(r.current) || 1,
      total: Number(r.total) || null,
      lastRead: r.lastRead ?? null,
      finished: Boolean(r.finished),
      finishedAt: r.finishedAt ?? null,
      bookmarks: Array.isArray(r.bookmarks) ? r.bookmarks.filter((b) => Number.isInteger(Number(b?.page))).map((b) => ({ page: Number(b.page), label: String(b.label ?? ''), createdAt: b.createdAt ?? now() })) : [],
    };
    if (!m) { mine[id] = clean; continue; }
    const newer = (clean.lastRead ?? '') > (m.lastRead ?? '');
    m.seen = [...new Set([...m.seen, ...clean.seen])].sort((a, b) => a - b);
    if (newer) { m.current = clean.current; m.lastRead = clean.lastRead; }
    m.total = m.total || clean.total;
    if (clean.finished && !m.finished) { m.finished = true; m.finishedAt = clean.finishedAt; }
    for (const b of clean.bookmarks) if (!m.bookmarks.some((x) => x.page === b.page)) m.bookmarks.push(b);
  }
  save();
  return { docs: count };
}
