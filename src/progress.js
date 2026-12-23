// Tiến độ đọc — lưu trên trình duyệt (localStorage), không cần máy chủ.
//
// Dữ liệu phiên bản 2 (key `tcvn.progress.v2`, từ V02-P1) — mỗi mục có thời điểm sửa (`at`, ISO)
// để KHỚP được 2 bản dữ liệu (máy này ↔ Google Drive ↔ file sao lưu) mà không mất gì:
// {
//   version: 2, updatedAt: ISO,
//   docs: {
//     "<id tài liệu>": {
//       seen: { "5": ISO, ... },          // trang đã xem (≥ 5 giây) → lúc xem
//       resetAt: ISO|null,                // lần "Đặt lại" gần nhất: trang xem trước mốc này bị bỏ
//       current: { page: 5, at: ISO },    // trang đang đọc (bản sửa sau cùng thắng)
//       lastRead: ISO|null,               // lần đọc cuối (≤ resetAt thì coi như chưa đọc)
//       total: 97|null,                   // số trang thật của file (F-07)
//       finished: { value: true, at: ISO } | null,
//       bookmarks: { "12": { label, createdAt, at, deleted? } },  // xoá = đánh dấu deleted (không biến mất)
//       notes: { "<id>": { page, rects: [[x, y, w, h], …], color, text, quote, createdAt, at, deleted? } }
//                                         // tô sáng / ghi chú (V02-P6): rects tính theo tỉ lệ trang (0–1)
//     }
//   }
// }
// Bản V01 (`tcvn.progress.v1`: seen là mảng, current là số…) tự được chuyển sang v2 khi mở webapp;
// bản v1 giữ lại thêm 30 ngày để phòng.
//
// Nhiều người dùng chung một máy (V03-P1): mỗi tài khoản Google một NGĂN riêng, không trộn vào nhau:
//   `tcvn.progress.v2`          ngăn lúc chưa đăng nhập
//   `tcvn.progress.v2:<email>`  ngăn của tài khoản đó
//   `tcvn.account.v1`           đang dùng ngăn nào (không có = chưa đăng nhập)
//   `tcvn.progress.v2.kept`     bản chụp trước khi gộp ngăn chưa đăng nhập vào tài khoản (giữ 30 ngày)

export const STORAGE_KEY = 'tcvn.progress.v2';
export const OLD_KEY = 'tcvn.progress.v1';
const OLD_MIGRATED_KEY = 'tcvn.progress.v1.migratedAt';
const KEEP_OLD_DAYS = 30;
export const ACCOUNT_KEY = 'tcvn.account.v1';
export const KEPT_KEY = 'tcvn.progress.v2.kept';
const SETTINGS_KEY = 'tcvn.settings.v1';
const COLORS_KEY = 'tcvn.colors.v1'; // tên màu tự đặt, mỗi tài khoản một ngăn (V03-P4)
export const VERSION = 2;
export const DONE_SUGGEST = 0.95; // xem ≥ 95% số trang thì gợi ý "Đã đọc xong"

export const STATUS = {
  unread: 'Chưa đọc',
  reading: 'Đang đọc',
  done: 'Đã xong',
};

// ---------- Đồng hồ (thay được khi kiểm thử) ----------
let clock = () => new Date();
/** Dùng cho kiểm thử: thay đồng hồ. */
export function _setClock(fn) { clock = fn; }
const now = () => clock().toISOString();
const later = (a, b) => ((a ?? '') >= (b ?? '') ? a : b); // ISO so sánh được như chuỗi
const isTime = (t) => typeof t === 'string' && !Number.isNaN(Date.parse(t));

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
export function _setStorage(s) { storage = s; cache = null; acct = undefined; }

export const storageIsPersistent = () => !storage.memory;

const empty = () => ({ version: VERSION, updatedAt: null, docs: {} });
const emptyDoc = () => ({ seen: {}, resetAt: null, current: null, lastRead: null, total: null, finished: null, bookmarks: {}, notes: {} });

const posInt = (n) => { const v = Number(n); return Number.isInteger(v) && v > 0 ? v : null; };

/** Chuyển 1 tài liệu dạng V01 sang v2. Thời điểm không rõ thì lấy lần đọc cuối của tài liệu đó. */
function docFromV1(r) {
  const d = emptyDoc();
  const t = isTime(r.lastRead) ? r.lastRead : isTime(r.finishedAt) ? r.finishedAt : '2026-01-01T00:00:00.000Z';
  for (const p of Array.isArray(r.seen) ? r.seen : []) if (posInt(p)) d.seen[posInt(p)] = t;
  if (posInt(r.current)) d.current = { page: posInt(r.current), at: t };
  d.lastRead = isTime(r.lastRead) ? r.lastRead : null;
  d.total = posInt(r.total);
  if (r.finished) d.finished = { value: true, at: isTime(r.finishedAt) ? r.finishedAt : t };
  for (const b of Array.isArray(r.bookmarks) ? r.bookmarks : []) {
    const p = posInt(b?.page);
    if (!p) continue;
    const c = isTime(b.createdAt) ? b.createdAt : t;
    d.bookmarks[p] = { label: String(b.label ?? ''), createdAt: c, at: c };
  }
  return d;
}

/** Kiểm tra + làm sạch 1 tài liệu dạng v2 (dữ liệu từ file / Drive có thể hỏng). */
function cleanDoc(r) {
  const d = emptyDoc();
  if (!r || typeof r !== 'object') return d;
  for (const [p, t] of Object.entries(r.seen ?? {})) if (posInt(p) && isTime(t)) d.seen[posInt(p)] = t;
  d.resetAt = isTime(r.resetAt) ? r.resetAt : null;
  if (posInt(r.current?.page) && isTime(r.current?.at)) d.current = { page: posInt(r.current.page), at: r.current.at };
  d.lastRead = isTime(r.lastRead) ? r.lastRead : null;
  d.total = posInt(r.total);
  if (isTime(r.finished?.at)) d.finished = { value: Boolean(r.finished.value), at: r.finished.at };
  for (const key of ['bookmarks', 'notes']) {
    for (const [k, v] of Object.entries(r[key] ?? {})) {
      if (!v || typeof v !== 'object' || !isTime(v.at)) continue;
      if (key === 'bookmarks' && !posInt(k)) continue;
      if (key === 'notes' && !v.deleted && !validNote(v)) continue;
      d[key][k] = { ...v, ...(key === 'bookmarks' ? { label: String(v.label ?? '') } : {}), deleted: v.deleted ? true : undefined };
      if (!d[key][k].deleted) delete d[key][k].deleted;
    }
  }
  return d;
}

// ---------- Ghi chú / tô sáng (V02-P6) ----------
export const NOTE_COLORS = ['yellow', 'green', 'blue', 'pink'];
const num01 = (x) => typeof x === 'number' && Number.isFinite(x) && x >= -0.01 && x <= 1.01;
function validNote(v) {
  return Boolean(posInt(v.page) && Array.isArray(v.rects) && v.rects.length > 0 && v.rects.length <= 200
    && v.rects.every((r) => Array.isArray(r) && r.length === 4 && r.every(num01)));
}

/** Dữ liệu bất kỳ phiên bản (1 hoặc 2) → v2 sạch. */
export function normalize(data) {
  if (!data || typeof data !== 'object' || !data.docs || typeof data.docs !== 'object') return empty();
  const v1 = Number(data.version ?? 1) < 2;
  const out = { version: VERSION, updatedAt: isTime(data.updatedAt) ? data.updatedAt : null, docs: {} };
  for (const [id, r] of Object.entries(data.docs)) {
    if (!r || typeof r !== 'object') continue;
    out.docs[id] = v1 ? docFromV1(r) : cleanDoc(r);
  }
  return out;
}

let cache = null;
let acct; // tài khoản đang dùng (null = chưa đăng nhập, undefined = chưa đọc)
/** Tài khoản có ngăn dữ liệu đang dùng; null = chưa đăng nhập. */
export function account() {
  if (acct === undefined) { try { acct = storage.getItem(ACCOUNT_KEY) || null; } catch { acct = null; } }
  return acct;
}
const slotKey = (a = account()) => (a ? `${STORAGE_KEY}:${a}` : STORAGE_KEY);

function load() {
  if (cache) return cache;
  try {
    const raw = storage.getItem(slotKey());
    if (raw) cache = normalize(JSON.parse(raw));
    else {
      // Lần đầu mở bản V02: chuyển dữ liệu V01 sang (giữ bản V01 thêm 30 ngày). Đã chuyển rồi thì thôi.
      const old = !account() && !storage.getItem(OLD_MIGRATED_KEY) ? storage.getItem(OLD_KEY) : null;
      cache = old ? normalize(JSON.parse(old)) : empty();
      if (old) {
        try {
          storage.setItem(STORAGE_KEY, JSON.stringify(cache));
          storage.setItem(OLD_MIGRATED_KEY, now());
        } catch { /* hết chỗ: vẫn dùng bản trong bộ nhớ */ }
      }
    }
  } catch {
    cache = empty();
  }
  cleanupOld();
  return cache;
}

function cleanupOld() {
  try {
    const at = storage.getItem(OLD_MIGRATED_KEY);
    if (at && clock() - Date.parse(at) > KEEP_OLD_DAYS * 86_400_000) {
      storage.removeItem(OLD_KEY);
      storage.removeItem(OLD_MIGRATED_KEY);
    }
    const kept = JSON.parse(storage.getItem(KEPT_KEY) || 'null');
    if (kept && !(clock() - Date.parse(kept.at) <= KEEP_OLD_DAYS * 86_400_000)) storage.removeItem(KEPT_KEY);
  } catch { /* bỏ qua */ }
}

// ---------- Ngăn dữ liệu theo tài khoản (V03-P1) ----------

function readSlot(a) {
  if ((a ?? null) === account()) return load();
  try { return normalize(JSON.parse(storage.getItem(slotKey(a)) || 'null')); } catch { return empty(); }
}

/** Dùng ngăn của tài khoản `a` (null = ngăn lúc chưa đăng nhập). Không gộp gì. */
export function useAccount(a) {
  acct = a || null;
  cache = null;
  try { if (acct) storage.setItem(ACCOUNT_KEY, acct); else storage.removeItem(ACCOUNT_KEY); } catch { /* giữ trong bộ nhớ */ }
}
/** Tab khác vừa đổi tài khoản → theo tab đó. */
export function followAccount() { acct = undefined; cache = null; }

/** Ngăn lúc chưa đăng nhập đang có gì? null = không có gì đáng kể (chỉ mở / lật trang thì không tính). */
export function guestData() {
  const docs = Object.values(readSlot(null).docs);
  const live = (m) => Object.values(m).filter((v) => !v.deleted).length;
  const used = docs.filter((r) => liveSeen(r).length || r.finished?.value || live(r.bookmarks) || live(r.notes));
  return used.length ? { docs: used.length, notes: used.reduce((n, r) => n + live(r.notes), 0) } : null;
}

/**
 * Gộp ngăn chưa đăng nhập vào ngăn của `a`, dọn ngăn đó, rồi dùng ngăn của `a`.
 * @returns {boolean} false nếu không ghi được (bộ nhớ đầy) — khi đó không có gì thay đổi
 */
export function claimGuest(a) {
  const guest = readSlot(null);
  const merged = mergeData(readSlot(a), guest);
  try { storage.setItem(slotKey(a), JSON.stringify(merged)); } catch { return false; }
  try {
    if (Object.keys(guest.docs).length && !storage.getItem(KEPT_KEY)) storage.setItem(KEPT_KEY, JSON.stringify({ at: now(), acct: a, data: guest }));
  } catch { /* bản chụp chỉ để phòng; dữ liệu đã nằm trong ngăn của tài khoản */ }
  storage.removeItem(STORAGE_KEY);
  const names = { ...getColorNames(null), ...getColorNames(a) };
  if (Object.keys(names).length) try { storage.setItem(colorsKey(a), JSON.stringify(names)); } catch { /* bỏ qua */ }
  storage.removeItem(COLORS_KEY);
  useAccount(a);
  return true;
}

/** Xoá dữ liệu của tài khoản `a` khỏi máy này (kể cả bản chụp để phòng). */
export function eraseAccount(a) {
  if (!a) return;
  storage.removeItem(slotKey(a));
  storage.removeItem(colorsKey(a));
  try {
    if (JSON.parse(storage.getItem(KEPT_KEY) || 'null')?.acct === a) {
      storage.removeItem(KEPT_KEY);
      if (storage.getItem(OLD_MIGRATED_KEY)) { storage.removeItem(OLD_KEY); storage.removeItem(OLD_MIGRATED_KEY); }
    }
  } catch { /* bỏ qua */ }
  if (a === account()) cache = null;
}

let lastSaveError = null;
function save() {
  const data = load();
  data.updatedAt = now();
  try {
    storage.setItem(slotKey(), JSON.stringify(data));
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
  if (e.key === slotKey()) { cache = null; listeners.forEach((fn) => fn()); }
});

function rec(id, create = false) {
  const docs = load().docs;
  if (!docs[id] && create) docs[id] = emptyDoc();
  return docs[id] ?? null;
}

// ---------- Khớp dữ liệu (V-03) ----------

/** Các trang đã xem còn hiệu lực (sau lần Đặt lại gần nhất). */
const liveSeen = (r) => Object.entries(r.seen).filter(([, t]) => !r.resetAt || t > r.resetAt).map(([p]) => Number(p));

function mergeMap(a, b) {
  const out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k], y = b[k];
    out[k] = !x ? { ...y } : !y ? { ...x } : (y.at > x.at ? { ...y } : { ...x });
  }
  return out;
}

function mergeDoc(a, b) {
  const resetAt = later(a.resetAt, b.resetAt);
  const seen = {};
  for (const src of [a.seen, b.seen]) {
    for (const [p, t] of Object.entries(src)) {
      if (resetAt && t <= resetAt) continue;
      if (!seen[p] || t < seen[p]) seen[p] = t; // giữ lần xem đầu tiên
    }
  }
  const pick = (x, y) => (!x ? y : !y ? x : y.at > x.at ? y : x);
  return {
    seen,
    resetAt,
    current: pick(a.current, b.current),
    lastRead: later(a.lastRead, b.lastRead),
    total: a.total || b.total || null,
    finished: pick(a.finished, b.finished),
    bookmarks: mergeMap(a.bookmarks, b.bookmarks),
    notes: mergeMap(a.notes, b.notes),
  };
}

/**
 * Khớp 2 bộ dữ liệu v2 (không sửa đầu vào). Nguyên tắc:
 * trang đã xem: cộng dồn (trừ trang xem trước lần Đặt lại mới nhất) · trang đang đọc, Đã xong,
 * từng dấu trang / ghi chú: bản sửa sau cùng thắng (xoá cũng là một lần sửa) · lần đọc cuối: mới nhất.
 */
export function mergeData(a, b) {
  const A = normalize(a), B = normalize(b);
  const out = { version: VERSION, updatedAt: later(A.updatedAt, B.updatedAt), docs: {} };
  for (const id of new Set([...Object.keys(A.docs), ...Object.keys(B.docs)])) {
    const x = A.docs[id], y = B.docs[id];
    out.docs[id] = !x ? y : !y ? x : mergeDoc(x, y);
  }
  return out;
}

/**
 * Bản sao lưu dùng để KHÔI PHỤC: những gì có trong file được đóng dấu thời điểm "bây giờ",
 * để thắng lần "Đặt lại" / "Xoá dấu trang" làm trên máy sau khi xuất file
 * (nếu không, nhập file sau khi Đặt lại sẽ chẳng khôi phục được gì).
 * Trang đang đọc chỉ lấy theo file nếu trên máy chưa đọc thêm gì kể từ lần Đặt lại.
 */
function asRestore(incoming, mine) {
  const t = now();
  const out = { version: VERSION, updatedAt: t, docs: {} };
  for (const [id, r] of Object.entries(incoming.docs)) {
    const m = mine.docs[id];
    const d = { ...r, seen: {}, resetAt: null, bookmarks: {}, notes: {} };
    // Trên máy đã Đặt lại sau lần đọc trong file → coi như vừa đọc, để hiện lại ở "Tiếp tục đọc"
    if (r.lastRead && m?.resetAt && r.lastRead <= m.resetAt) d.lastRead = t;
    for (const p of liveSeen(r)) d.seen[p] = t;
    const untouched = !m || !m.current || (m.resetAt && m.current.at <= m.resetAt);
    if (r.current && untouched) d.current = { ...r.current, at: t };
    if (r.finished?.value && !(m?.finished?.value)) d.finished = { value: true, at: t };
    for (const key of ['bookmarks', 'notes']) {
      for (const [k, v] of Object.entries(r[key])) {
        if (v.deleted) continue;
        d[key][k] = m?.[key][k] && !m[key][k].deleted && m[key][k].at > v.at ? v : { ...v, at: t };
      }
    }
    out.docs[id] = d;
  }
  return out;
}

/** Thay toàn bộ dữ liệu trên máy bằng `data` (đã khớp) — dùng cho đồng bộ (V02-P2). */
export function _replaceAll(data) {
  cache = normalize(data);
  save();
}
/** Bản dữ liệu hiện tại (v2) — dùng cho đồng bộ. */
export const snapshot = () => JSON.parse(JSON.stringify(load()));

// ---------- Đọc tiến độ ----------

const totalOf = (doc, r) => r?.total || doc.soTrang || 1;

/**
 * Tiến độ của một tài liệu (dùng cho Thư viện và Trình đọc).
 * @returns {{currentPage:number, seenCount:number, total:number, percent:number,
 *   status:'unread'|'reading'|'done', lastRead:string|null, finished:boolean,
 *   suggestDone:boolean, bookmarks:{page:number,label:string,createdAt:string}[]}}
 */
export function getProgress(doc) {
  const r = rec(doc.id);
  const total = totalOf(doc, r);
  if (!r) return { currentPage: 1, seenCount: 0, total, percent: 0, status: 'unread', lastRead: null, finished: false, suggestDone: false, bookmarks: [] };
  const seenCount = liveSeen(r).filter((p) => p >= 1 && p <= total).length;
  const ratio = seenCount / total;
  const finished = Boolean(r.finished?.value);
  // Đã xem ít nhất 1 trang thì hiện tối thiểu 1% (tài liệu dài: 1/193 trang không hiện "0%" khi đang đọc)
  const percent = finished ? 100 : seenCount === 0 ? 0 : Math.min(100, Math.max(1, Math.floor(ratio * 100)));
  const currentPage = Math.min(Math.max(1, r.current?.page || 1), total);
  // "Đang đọc" khi đã xem ≥ 1 trang đủ 5 giây HOẶC đã lật qua trang 1 (lật nhanh vẫn tính là đang đọc;
  // % thì chỉ đếm trang xem đủ 5 giây). Chỉ mở rồi đóng ở trang 1 thì vẫn là "Chưa đọc".
  const status = finished ? 'done' : seenCount > 0 || currentPage > 1 ? 'reading' : 'unread';
  const lastRead = r.lastRead && (!r.resetAt || r.lastRead > r.resetAt) ? r.lastRead : null;
  return {
    currentPage,
    seenCount,
    total,
    percent,
    status,
    lastRead,
    finished,
    suggestDone: !finished && ratio >= DONE_SUGGEST,
    bookmarks: Object.entries(r.bookmarks)
      .filter(([, b]) => !b.deleted)
      .map(([p, b]) => ({ page: Number(p), label: b.label, createdAt: b.createdAt }))
      .sort((a, b) => a.page - b.page),
  };
}

/** Các trang đã xem (Set) — cho bản đồ trang. */
export function seenPages(docId) {
  const r = rec(docId);
  return new Set(r ? liveSeen(r) : []);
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
  if (r.current?.page === page && r.lastRead && clock() - Date.parse(r.lastRead) < 60_000) return;
  const t = now();
  r.current = { page, at: t };
  r.lastRead = t;
  save();
}

/** Đánh dấu một trang đã xem. Trả về true nếu là trang mới. */
export function markSeen(docId, page) {
  const r = rec(docId, true);
  const t = now();
  r.lastRead = t;
  const fresh = !r.seen[page] || (r.resetAt && r.seen[page] <= r.resetAt);
  if (fresh) r.seen[page] = t;
  save();
  return Boolean(fresh);
}

/** Số trang thật của file (F-07): nếu danh mục ghi lệch thì dùng số của file. */
export function setActualPages(docId, total) {
  const r = rec(docId, true);
  if (r.total === total) return;
  r.total = total;
  for (const p of Object.keys(r.seen)) if (Number(p) > total) delete r.seen[p];
  if (r.current && r.current.page > total) r.current = { page: total, at: now() };
  save();
}

export function setFinished(docId, finished) {
  const r = rec(docId, true);
  const t = now();
  r.finished = { value: Boolean(finished), at: t };
  r.lastRead = t;
  save();
}

/** Đặt lại tiến độ (giữ dấu trang và ghi chú). */
export function resetDoc(docId) {
  const r = rec(docId);
  if (!r) return;
  const t = now();
  r.resetAt = t;
  r.seen = {};
  r.current = { page: 1, at: t };
  r.lastRead = t;
  r.finished = { value: false, at: t };
  save();
}

export function addBookmark(docId, page, label) {
  const r = rec(docId, true);
  const t = now();
  const old = r.bookmarks[page];
  r.bookmarks[page] = { label, createdAt: old && !old.deleted ? old.createdAt : t, at: t };
  save();
}

export function removeBookmark(docId, page) {
  const r = rec(docId);
  if (!r?.bookmarks[page] || r.bookmarks[page].deleted) return;
  r.bookmarks[page] = { ...r.bookmarks[page], deleted: true, at: now() };
  save();
}

const clean = (n) => ({
  page: posInt(n.page),
  rects: n.rects.map((r) => r.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 10000) / 10000)),
  color: NOTE_COLORS.includes(n.color) ? n.color : 'yellow',
  text: String(n.text ?? '').slice(0, 4000),
  quote: String(n.quote ?? '').slice(0, 2000),
});

/**
 * Thêm vùng tô sáng / ghi chú.
 * @param {{page:number, rects:number[][], color?:string, text?:string, quote?:string}} note
 * @returns {string} id của ghi chú
 */
export function addNote(docId, note) {
  if (!validNote(note)) throw new Error('Vùng tô sáng không hợp lệ.');
  const r = rec(docId, true);
  const t = now();
  const id = `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  r.notes[id] = { ...clean(note), createdAt: t, at: t };
  save();
  return id;
}

/** Sửa màu / nội dung ghi chú. */
export function updateNote(docId, id, patch) {
  const r = rec(docId);
  const old = r?.notes[id];
  if (!old || old.deleted) return;
  r.notes[id] = { ...old, ...clean({ ...old, ...patch }), at: now() };
  save();
}

export function removeNote(docId, id) {
  const r = rec(docId);
  const old = r?.notes[id];
  if (!old || old.deleted) return;
  r.notes[id] = { ...old, deleted: true, at: now() };
  save();
}

/** Ghi chú của 1 tài liệu, theo trang rồi theo vị trí từ trên xuống. */
export function getNotes(docId) {
  const r = rec(docId);
  if (!r) return [];
  return Object.entries(r.notes)
    .filter(([, n]) => !n.deleted)
    .map(([id, n]) => ({ id, ...n }))
    .sort((a, b) => a.page - b.page || a.rects[0][1] - b.rects[0][1] || a.rects[0][0] - b.rects[0][0]);
}

export const noteCount = (docId) => getNotes(docId).length;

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

// ---------- Tên màu tự đặt (V03-P4) ----------

const colorsKey = (a = account()) => (a ? `${COLORS_KEY}:${a}` : COLORS_KEY);
const cleanNames = (o) => Object.fromEntries(NOTE_COLORS.filter((c) => typeof o?.[c] === 'string' && o[c].trim()).map((c) => [c, o[c].trim().slice(0, 40)]));

/** @returns {Record<string,string>} chỉ gồm các màu đã đặt tên */
export function getColorNames(a = account()) {
  try { return cleanNames(JSON.parse(storage.getItem(colorsKey(a)) || '{}')); } catch { return {}; }
}
/** Để trống = dùng lại tên màu gốc. */
export function setColorName(color, name) {
  try { storage.setItem(colorsKey(), JSON.stringify(cleanNames({ ...getColorNames(), [color]: name }))); } catch { /* bỏ qua */ }
}

// ---------- Sao lưu (F-34, V-04) ----------

/** Nội dung file sao lưu (.json), định dạng v2. */
export function exportBackup() {
  return JSON.stringify({ app: 'doc-tcvn', kind: 'progress-backup', exportedAt: now(), colorNames: getColorNames(), ...load() }, null, 2);
}

/**
 * Nhập file sao lưu (của V01 hoặc V02): GỘP với tiến độ đang có (không mất gì) và khôi phục
 * những gì trong file — kể cả khi trên máy đã bấm "Đặt lại" hay xoá dấu trang sau khi xuất file.
 * @returns {{docs:number}} số tài liệu trong file
 * @throws {Error} nếu file không đúng định dạng
 */
export function importBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('File không phải JSON hợp lệ.'); }
  if (!data || typeof data.docs !== 'object' || data.docs === null || (data.app && data.app !== 'doc-tcvn'))
    throw new Error('File này không phải file sao lưu tiến độ của Đọc TCVN.');
  if (Number(data.version) > VERSION)
    throw new Error('File sao lưu được tạo bởi phiên bản webapp mới hơn. Hãy cập nhật webapp rồi nhập lại.');
  const incoming = normalize(data);
  const mine = load();
  cache = mergeData(mine, asRestore(incoming, mine));
  save();
  for (const [c, name] of Object.entries({ ...cleanNames(data.colorNames), ...getColorNames() })) setColorName(c, name);
  return { docs: Object.keys(incoming.docs).length };
}
