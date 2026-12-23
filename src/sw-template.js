// Service worker (V02-P7): giữ webapp trong máy để mở được khi mất mạng.
// File thật `dist/sw.js` do scripts/sw-plugin.mjs tạo lúc `npm run build` (điền danh sách file bên dưới).
// PDF KHÔNG đi qua đây: bản PDF offline do src/offline.js quản lý (kho `tcvn-pdf-v1`).

/* global __VERSION__, __SHELL__, __PDFJS__, __PDFJS_HASH__, __TEXT_HASH__ */
const SHELL_FILES = __SHELL__; // [đường dẫn, sha256]
const PDFJS_FILES = __PDFJS__;
const SHELL = `tcvn-shell-${__VERSION__}`;
const PDFJS = `tcvn-pdfjs-${__PDFJS_HASH__}`; // chỉ tải lại khi nâng cấp PDF.js
const TEXT = `tcvn-text-${__TEXT_HASH__}`; // chữ để tìm trong nội dung: giữ lại khi đã tải
const FONTS = 'tcvn-fonts-v1';
const KEEP = [SHELL, PDFJS, TEXT, FONTS, 'tcvn-pdf-v1'];
const SCOPE = self.registration.scope;
const abs = (path) => new URL(path, SCOPE).href;

async function sha(buf) {
  const d = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Lấy 1 file đúng phiên bản: dùng lại bản đã có nếu không đổi; bản tải về sai (web đang cập nhật dở) → báo lỗi, lần sau thử lại. */
async function putShell(cache, [path, hash]) {
  const old = await caches.match(abs(path));
  if (old) {
    const buf = await old.clone().arrayBuffer();
    if ((await sha(buf)) === hash) { await cache.put(abs(path), old); return; }
  }
  const res = await fetch(`${abs(path)}?v=${hash.slice(0, 12)}`, { cache: 'reload' });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  if ((await sha(buf)) !== hash) throw new Error(`${path}: chưa phải bản mới`);
  await cache.put(abs(path), new Response(buf, { headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream' } }));
}

async function eachLimit(list, n, fn) {
  const q = [...list];
  await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); }));
}

async function install() {
  const shell = await caches.open(SHELL);
  await eachLimit(SHELL_FILES, 6, (f) => putShell(shell, f));
  const pdfjs = await caches.open(PDFJS);
  const have = new Set((await pdfjs.keys()).map((r) => r.url));
  await eachLimit(PDFJS_FILES.filter((p) => !have.has(abs(p))), 8, async (p) => {
    const res = await fetch(abs(p), { cache: 'no-cache' });
    if (!res.ok) throw new Error(`${p}: HTTP ${res.status}`);
    await pdfjs.put(abs(p), res);
  });
  // Dữ liệu chữ vừa đổi: tải bản mới của những tài liệu đã giữ (không được thì thôi, lúc có mạng sẽ tải lại)
  for (const name of await caches.keys()) {
    if (!name.startsWith('tcvn-text-') || name === TEXT) continue;
    const text = await caches.open(TEXT);
    const urls = (await (await caches.open(name)).keys()).map((r) => r.url);
    await eachLimit(urls, 6, async (u) => {
      try { const r = await fetch(u, { cache: 'no-cache' }); if (r.ok) await text.put(u, r); } catch { /* bỏ qua */ }
    });
  }
}

self.addEventListener('install', (e) => e.waitUntil(install()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('tcvn-') && !KEEP.includes(name)) await caches.delete(name);
  await self.clients.claim();
})()));

// Người dùng bấm "Tải lại" ở thông báo có phiên bản mới
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

async function cacheFirst(name, url, request) {
  const cache = await caches.open(name);
  const hit = await cache.match(url);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) await cache.put(url, res.clone()).catch(() => {}); // máy hết chỗ: vẫn trả kết quả
  return res;
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(cacheFirst(FONTS, url.href, new Request(url.href, { mode: 'cors', credentials: 'omit' })));
    return;
  }
  if (!url.href.startsWith(SCOPE)) return; // Google Drive, đăng nhập Google…: để nguyên
  const clean = url.origin + url.pathname;
  if (request.mode === 'navigate') {
    if (clean !== SCOPE && clean !== abs('index.html')) return;
    e.respondWith(caches.open(SHELL).then((c) => c.match(abs('index.html'))).then((r) => r || fetch(request)));
    return;
  }
  const path = clean.slice(SCOPE.length);
  if (path.startsWith('pdfjs/')) e.respondWith(cacheFirst(PDFJS, clean, request));
  else if (path.startsWith('data/text/') && path !== 'data/text/index.json') e.respondWith(cacheFirst(TEXT, clean, request));
  else e.respondWith(caches.open(SHELL).then((c) => c.match(clean)).then((r) => r || fetch(request)));
});
