// Tiến độ đọc — BẢN TẠM CHO P2: dùng số liệu minh hoạ.
// P5 sẽ thay phần bên trong bằng localStorage (key `tcvn.progress.v1`),
// giữ nguyên các hàm xuất ra bên dưới để giao diện không phải sửa.

export const IS_DEMO = true;

const DAY = 86400000;
const ago = (days) => new Date(Date.now() - days * DAY).toISOString();

// id tài liệu -> { currentPage, seenCount, lastRead, finished }
const DEMO = {
  'tcvn-5574-2018': { currentPage: 34, seenCount: 35, lastRead: ago(1) },
  'tcvn-9395-2012': { currentPage: 14, seenCount: 14, lastRead: ago(3) },
  'qcvn-18-2021': { currentPage: 49, seenCount: 48, lastRead: ago(7) },
  'tcvn-3105-2022': { currentPage: 7, seenCount: 7, lastRead: ago(10) },
  'tcvn-4453-1995': { currentPage: 39, seenCount: 39, lastRead: ago(12), finished: true },
  'tcvn-3116-2022': { currentPage: 8, seenCount: 8, lastRead: ago(15), finished: true },
};

export const STATUS = {
  unread: 'Chưa đọc',
  reading: 'Đang đọc',
  done: 'Đã xong',
};

/**
 * Tiến độ của một tài liệu.
 * @returns {{currentPage:number, seenCount:number, percent:number, status:'unread'|'reading'|'done', lastRead:string|null}}
 */
export function getProgress(doc) {
  const p = DEMO[doc.id];
  if (!p) return { currentPage: 1, seenCount: 0, percent: 0, status: 'unread', lastRead: null };
  const total = doc.soTrang || 1;
  const percent = p.finished ? 100 : Math.min(100, Math.round((p.seenCount / total) * 100));
  const status = p.finished ? 'done' : p.seenCount > 0 ? 'reading' : 'unread';
  return { currentPage: p.currentPage, seenCount: p.seenCount, percent, status, lastRead: p.lastRead };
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
