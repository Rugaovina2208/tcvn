// Tìm chữ trong NỘI DUNG tài liệu (V02-P3, V-21, V-22).
// Dữ liệu chữ từng trang do `npm run text` tạo ra (public/data/text/), chỉ tải khi bật chế độ này.
// Phần tìm (searchPages, snippet) không phụ thuộc trình duyệt → kiểm thử được bằng Node.

import { fold } from './search.js';

const BASE = `${import.meta.env?.BASE_URL ?? '/'}data/text/`;

/** Trang của 1 tài liệu: chữ gốc + chữ đã bỏ dấu (cùng độ dài, để tô sáng đúng vị trí). */
function prepare(pages) {
  return pages.map((t) => {
    const text = String(t ?? '');
    const f = fold(text);
    return { text, f, flat: ` ${f.replace(/ +/g, ' ')} ` };
  });
}

// ---------- Tải dữ liệu ----------

let index = null;
const docs = new Map(); // id -> prepared pages
let loading = null;

/** Thông tin tổng hợp: tài liệu nào có chữ, tài liệu nào là bản scan. */
/** Địa chỉ file chữ của 1 tài liệu. */
export const docTextUrl = (id) => `${BASE}${encodeURIComponent(id)}.json`;

export async function loadIndex() {
  if (index) return index;
  const res = await fetch(`${BASE}index.json`);
  if (!res.ok) throw new Error('Chưa có dữ liệu tìm trong nội dung (chạy "npm run text").');
  index = await res.json();
  return index;
}

/**
 * Tải chữ của mọi tài liệu có lớp chữ (vài MB, chỉ tải 1 lần).
 * @param {(done:number,total:number)=>void} [onProgress]
 */
export function loadAll(onProgress) {
  loading ??= (async () => {
    const idx = await loadIndex();
    const ids = Object.entries(idx.docs).filter(([, d]) => searchable(d)).map(([id]) => id);
    let done = 0;
    onProgress?.(0, ids.length);
    const queue = [...ids];
    const worker = async () => {
      while (queue.length) {
        const id = queue.shift();
        const res = await fetch(`${BASE}${encodeURIComponent(id)}.json`);
        if (!res.ok) throw new Error(`Không tải được dữ liệu chữ của ${id}.`);
        docs.set(id, prepare((await res.json()).pages));
        onProgress?.(++done, ids.length);
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    return idx;
  })().catch((e) => { loading = null; throw e; });
  return loading;
}

/** Tài liệu có chữ để tìm (lớp chữ thật hoặc chữ nhận dạng OCR). */
export const searchable = (d) => Boolean(d && (d.textPages > 0 || d.ocrPages?.length));
/** Trang n của tài liệu là chữ nhận dạng (OCR) — có thể sai chữ. */
export const isOcrPage = (id, n) => Boolean(index?.docs?.[id]?.ocrPages?.includes(n));

export const isReady = () => Boolean(index) && loading !== null && docs.size > 0;
export const getIndex = () => index;

/** Chỉ dùng khi kiểm thử: nạp dữ liệu giả. */
export function _setData(idx, byId) {
  index = idx;
  docs.clear();
  for (const [id, pages] of Object.entries(byId)) docs.set(id, prepare(pages));
  loading = Promise.resolve(idx);
}

// ---------- Tìm ----------

const startsWord = (f, i) => i === 0 || f[i - 1] === ' ';
function firstWordPrefix(f, token, from = 0) {
  let i = f.indexOf(token, from);
  while (i !== -1 && !startsWord(f, i)) i = f.indexOf(token, i + 1);
  return i;
}
function countWordPrefix(f, token) {
  let n = 0;
  for (let i = firstWordPrefix(f, token); i !== -1; i = firstWordPrefix(f, token, i + 1)) n++;
  return n;
}

/**
 * Tìm các trang có đủ mọi từ (mỗi từ khớp ĐẦU một từ trong trang, bỏ dấu).
 * Trang có đúng cả cụm (các từ liền nhau) được xếp trước.
 * @param {string[]} tokens kết quả tokenize()
 * @param {Set<string>|null} onlyIds chỉ tìm trong các tài liệu này (đã qua bộ lọc)
 * @returns {Map<string, {page:number, exact:boolean, score:number}[]>} id → các trang khớp (tốt nhất trước)
 */
export function searchPages(tokens, onlyIds = null) {
  const out = new Map();
  if (!tokens.length) return out;
  const phrase = ` ${tokens.join(' ')}`;
  for (const [id, pages] of docs) {
    if (onlyIds && !onlyIds.has(id)) continue;
    const hits = [];
    pages.forEach((pg, i) => {
      if (!tokens.every((t) => firstWordPrefix(pg.f, t) !== -1)) return;
      const exact = pg.flat.includes(phrase);
      const score = (exact ? 1000 : 0) + tokens.reduce((s, t) => s + Math.min(20, countWordPrefix(pg.f, t)), 0);
      hits.push({ page: i + 1, exact, score });
    });
    if (hits.length) out.set(id, hits.sort((a, b) => b.score - a.score || a.page - b.page));
  }
  return out;
}

/**
 * Đoạn trích quanh chỗ khớp (chữ gốc, có dấu) — tô sáng bằng highlight() của search.js.
 * Ưu tiên chỗ các từ đứng gần nhau nhất.
 */
export function snippet(id, page, tokens, width = 180) {
  const pg = docs.get(id)?.[page - 1];
  if (!pg) return '';
  const { text, f } = pg;
  let best = -1, bestSpan = Infinity;
  for (let i = firstWordPrefix(f, tokens[0]); i !== -1; i = firstWordPrefix(f, tokens[0], i + 1)) {
    let end = i + tokens[0].length, ok = true;
    for (const t of tokens.slice(1)) {
      const j = firstWordPrefix(f, t, Math.max(0, i - 200));
      if (j === -1 || Math.abs(j - i) > 200) { ok = false; break; }
      end = Math.max(end, j + t.length);
    }
    const span = ok ? end - i : 10_000;
    if (span < bestSpan) { best = i; bestSpan = span; }
    if (bestSpan <= tokens.join(' ').length + 2) break; // đã thấy cả cụm liền nhau
  }
  if (best === -1) best = 0;
  let a = Math.max(0, best - Math.floor(width * 0.35));
  let b = Math.min(text.length, a + width);
  if (a > 0) { const sp = text.indexOf(' ', a); if (sp !== -1 && sp < best) a = sp + 1; }
  if (b < text.length) { const sp = text.lastIndexOf(' ', b); if (sp > best) b = sp; }
  return `${a > 0 ? '… ' : ''}${text.slice(a, b).replace(/\s+/g, ' ').trim()}${b < text.length ? ' …' : ''}`;
}
