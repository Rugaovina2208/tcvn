// Bản PDF offline (V02-P7: V-42, V-43, V-44).
// - PDF nằm trong Cache Storage (kho `tcvn-pdf-v1`), mỗi tài liệu 1 mục.
// - Thông tin đi kèm nằm ở localStorage `tcvn.offline.v1`:
//     { "<id>": { kind: 'saved'|'auto', size, driveId, catSize, at, openedAt } }
//   'saved' = người dùng bấm lưu, giữ đến khi xoá; 'auto' = tự giữ vài tài liệu vừa mở, cũ thì tự bỏ.
// - Trình đọc luôn ưu tiên bản trong máy → mở nhanh, đỡ tải lại từ Google.

import { downloadFile } from './drive.js';
import { docTextUrl } from './fulltext.js';
import { autoToDrop } from './offline-rules.js';

const CACHE = 'tcvn-pdf-v1';
const META_KEY = 'tcvn.offline.v1';

export const supported = () => typeof caches !== 'undefined';
const keyOf = (id) => new URL(`offline-pdf/${encodeURIComponent(id)}`, new URL(import.meta.env.BASE_URL, location.href)).href;

function readMeta() {
  try { const m = JSON.parse(localStorage.getItem(META_KEY) || '{}'); return m && typeof m === 'object' ? m : {}; } catch { return {}; }
}
function writeMeta(m) { try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch { /* bỏ qua: init() dựng lại từ kho */ } }

const jobs = new Map(); // id -> { pct, abort, promise }
const listeners = new Set();
/** fn({ id, progress }) — progress = true khi chỉ đổi % đang tải. */
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const emit = (id, progress = false) => listeners.forEach((fn) => fn({ id, progress }));
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === META_KEY) emit(null); });

/** Khớp thông tin với kho thật (trình duyệt có thể đã tự dọn kho). Gọi 1 lần lúc khởi động. */
export async function init() {
  if (!supported()) return;
  try {
    const cache = await caches.open(CACHE);
    const urls = new Map((await cache.keys()).map((r) => [r.url, r]));
    const m = readMeta();
    for (const id of Object.keys(m)) if (!urls.has(keyOf(id))) delete m[id];
    for (const url of urls.keys()) {
      const id = decodeURIComponent(url.slice(url.lastIndexOf('/') + 1));
      if (m[id]) continue;
      const h = (await cache.match(url))?.headers;
      const at = new Date().toISOString();
      m[id] = { kind: h?.get('X-Kind') === 'auto' ? 'auto' : 'saved', size: Number(h?.get('X-Size')) || 0, driveId: h?.get('X-Drive-Id') || '', catSize: Number(h?.get('X-Cat-Size')) || 0, at, openedAt: at };
    }
    writeMeta(m);
    emit(null);
  } catch (e) { console.warn('Không đọc được kho offline:', e); }
}

/** @returns {{state:'none'|'busy'|'saved'|'auto', pct?:number, size?:number}} */
export function status(id) {
  if (jobs.has(id)) return { state: 'busy', pct: jobs.get(id).pct };
  const r = readMeta()[id];
  return r ? { state: r.kind, size: r.size } : { state: 'none' };
}
export const isSaved = (id) => Boolean(readMeta()[id]);
export function totals() {
  const t = { saved: 0, savedBytes: 0, auto: 0, autoBytes: 0 };
  for (const r of Object.values(readMeta())) { t[r.kind]++; t[`${r.kind}Bytes`] += r.size; }
  return t;
}

async function drop(ids) {
  const cache = await caches.open(CACHE);
  for (const id of ids) await cache.delete(keyOf(id));
  const m = readMeta();
  for (const id of ids) delete m[id];
  writeMeta(m);
}

async function store(doc, blob, kind) {
  const cache = await caches.open(CACHE);
  const put = () => cache.put(keyOf(doc.id), new Response(blob, {
    headers: { 'Content-Type': 'application/pdf', 'X-Kind': kind, 'X-Size': String(blob.size), 'X-Drive-Id': doc.driveId, 'X-Cat-Size': String(doc.dungLuong || 0) },
  }));
  try {
    await put();
  } catch (e) {
    // Hết chỗ: bỏ các bản tự giữ rồi thử lại (chỉ khi người dùng chủ động lưu)
    const autos = Object.entries(readMeta()).filter(([id, r]) => r.kind === 'auto' && id !== doc.id).map(([id]) => id);
    if (kind === 'auto' || !autos.length) throw e;
    await drop(autos);
    await put();
  }
  const now = new Date().toISOString();
  const m = readMeta();
  m[doc.id] = { kind, size: blob.size, driveId: doc.driveId, catSize: doc.dungLuong || 0, at: now, openedAt: now };
  writeMeta(m);
  const old = autoToDrop(m);
  if (old.length) await drop(old);
}

/**
 * Đọc bản trong máy.
 * @param {{stale?:boolean}} opt stale: chấp nhận cả bản cũ (file trên Drive đã được thay) — dùng khi không tải được bản mới
 * @returns {Promise<Uint8Array|null>}
 */
export async function read(doc, { stale = false } = {}) {
  const r = readMeta()[doc.id];
  if (!r || !supported()) return null;
  const outdated = r.driveId !== doc.driveId || (r.catSize && doc.dungLuong && r.catSize !== doc.dungLuong);
  if (outdated && !stale && navigator.onLine !== false) return null;
  try {
    const res = await (await caches.open(CACHE)).match(keyOf(doc.id));
    const buf = res && new Uint8Array(await res.arrayBuffer());
    if (!buf?.length || (r.size && buf.length !== r.size)) { await drop([doc.id]); emit(doc.id); return null; }
    const m = readMeta();
    if (m[doc.id]) { m[doc.id].openedAt = new Date().toISOString(); writeMeta(m); }
    return buf;
  } catch { return null; }
}

/** Tự giữ tài liệu vừa mở (V-44). Không giữ được cũng không sao. */
export async function keepOpened(doc, blob, saved = false) {
  if (!supported()) return;
  try { await store(doc, blob, saved ? 'saved' : readMeta()[doc.id]?.kind ?? 'auto'); emit(doc.id); } catch { /* máy hết chỗ */ }
}

const isPdf = (b) => String.fromCharCode(...b.subarray(0, 1024)).includes('%PDF-');
let queue = Promise.resolve(); // tải lần lượt từng file, tránh bị Google chặn vì tải dồn

/** Lưu để đọc offline. Ném lỗi có lời nhắn dễ hiểu; huỷ thì trả về false. */
export function save(doc) {
  if (jobs.has(doc.id)) return jobs.get(doc.id).promise;
  const job = { pct: 0, abort: new AbortController() };
  const run = async () => {
    if (job.abort.signal.aborted) return false;
    const m = readMeta();
    let ok = false;
    if (m[doc.id]) { // đã tự giữ sẵn (và còn đúng bản) → chỉ đổi thành "đã lưu"
      const buf = await read(doc);
      if (buf) { const m2 = readMeta(); m2[doc.id].kind = 'saved'; writeMeta(m2); ok = true; }
    }
    if (!ok) {
      const data = await downloadFile(doc.driveId, {
        expectedSize: doc.dungLuong,
        signal: job.abort.signal,
        onProgress: (l, t) => { const p = t ? Math.min(99, Math.floor((l / t) * 100)) : 0; if (p !== job.pct) { job.pct = p; emit(doc.id, true); } },
      });
      if (!isPdf(data)) throw new Error('File tải về không phải PDF, nên chưa lưu.');
      try { await store(doc, new Blob([data]), 'saved'); } catch { throw new Error('Máy không còn đủ chỗ để lưu tài liệu này. Hãy xoá bớt bản offline khác rồi thử lại.'); }
    }
    navigator.storage?.persist?.().catch(() => {}); // xin trình duyệt đừng tự dọn
    fetch(docTextUrl(doc.id)).catch(() => {}); // chữ của trang scan, để tìm trong tài liệu khi mất mạng
    return true;
  };
  job.promise = (queue = queue.catch(() => {}).then(run))
    .catch((e) => { if (e?.kind === 'aborted') return false; throw e; })
    .finally(() => { jobs.delete(doc.id); emit(doc.id); });
  jobs.set(doc.id, job);
  emit(doc.id);
  return job.promise;
}
export function cancel(id) { jobs.get(id)?.abort.abort(); }

export async function remove(id) { await drop([id]); emit(id); }
export async function removeAll() { await drop(Object.keys(readMeta())); emit(null); }
