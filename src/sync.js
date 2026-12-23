// Đồng bộ tiến độ qua Google Drive (V02-P2).
//
// - Đăng nhập bằng Google Identity Services (cửa sổ đăng nhập của Google), xin đúng 1 quyền
//   `drive.appdata`: webapp chỉ đọc/ghi được file của chính nó trong "vùng ẩn" (appDataFolder)
//   của Drive người dùng, không thấy file nào khác.
// - Trên Drive chỉ có 1 file `tien-do.json` (cùng định dạng v2 với localStorage).
// - Mỗi lần đồng bộ: tải file trên Drive → KHỚP với dữ liệu trên máy (progress.mergeData)
//   → ghi kết quả vào máy và (nếu khác) lên Drive. Không bao giờ ghi đè mất dữ liệu.
// - Tự đồng bộ: khi mở webapp, khi vừa đăng nhập, khi ẩn tab / rời trang, vài phút một lần
//   nếu có thay đổi, khi có mạng trở lại; và TẢI VỀ thay đổi của máy khác khi quay lại tab
//   (iPhone thường giữ tab mở sẵn, không tải lại trang) và mỗi phút khi đang xem.
// - Mã đăng nhập (access token) Google cấp chỉ dùng được ~1 giờ; hết hạn thì cần bấm
//   "Đăng nhập lại" (nút ở Thư viện). Trong lúc đó tiến độ vẫn lưu trên máy như V01.

import * as progress from './progress.js';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const FILE_NAME = 'tien-do.json';
const STATE_KEY = 'tcvn.sync.v1';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const EVERY_MS = 3 * 60_000; // đồng bộ định kỳ khi có thay đổi
const PULL_MS = 60_000; // đang xem: hỏi Drive xem máy khác có gì mới
const BACK_MS = 5_000; // quay lại tab: hỏi ngay, trừ khi vừa hỏi xong
const RETRY_MS = 14_000; // lần trước không có mạng: thử lại sớm
const TIMEOUT_MS = 25_000; // một yêu cầu treo quá lâu thì bỏ, để lần sau còn gửi được
const AUTH_TIMEOUT_MS = 120_000; // cửa sổ đăng nhập không trả lời
const DEBOUNCE_MS = 20_000; // sau một thay đổi, chờ chút rồi mới gửi (gom nhiều trang)

export const available = () => Boolean(CLIENT_ID);

/**
 * Trình duyệt nhúng trong ứng dụng khác (Zalo, Messenger, Facebook, Instagram, TikTok, Line…):
 * Google CHẶN đăng nhập trong các trình duyệt này (cửa sổ đăng nhập hiện trang trắng / lỗi 403 disallowed_useragent).
 * @returns {string|null} tên ứng dụng (nếu đoán được) hoặc 'ứng dụng này'; null nếu là trình duyệt thường
 */
export function inAppBrowser(ua = navigator.userAgent) {
  const known = [[/Zalo/i, 'Zalo'], [/FBAN|FBAV|FB_IAB|FBIOS|Messenger/i, 'Facebook / Messenger'], [/Instagram/i, 'Instagram'],
    [/Line\//i, 'Line'], [/TikTok|musical_ly|BytedanceWebview/i, 'TikTok'], [/MicroMessenger/i, 'WeChat'], [/Telegram/i, 'Telegram']];
  for (const [re, name] of known) if (re.test(ua)) return name;
  // iPhone/iPad: trình duyệt thật luôn có chữ "Safari/" (kể cả Chrome, Edge trên iOS); WebView nhúng thì không
  if (/iPhone|iPad|iPod/.test(ua) && /AppleWebKit/.test(ua) && !/Safari\//.test(ua)) return 'ứng dụng này';
  // Android WebView có "; wv)"
  if (/Android/.test(ua) && /; wv\)/.test(ua)) return 'ứng dụng này';
  return null;
}

// ---------- Trạng thái (lưu trên máy) ----------
// { enabled, name, email, fileId, lastSyncAt, token, tokenExp, unsent }  unsent: có thay đổi chưa gửi lên Drive
function readState() {
  try { return JSON.parse(localStorage.getItem(STATE_KEY) || '{}'); } catch { return {}; }
}
let st = readState();
function writeState(patch) {
  st = { ...st, ...patch };
  try { localStorage.setItem(STATE_KEY, JSON.stringify(st)); } catch { /* bỏ qua */ }
}

/** 'off' | 'synced' | 'syncing' | 'pending' (có thay đổi chưa gửi) | 'offline' | 'login' (cần đăng nhập lại) | 'error' */
let status = 'off';
let lastError = '';
let dirty = false;
const listeners = new Set();
export function onStatus(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function setStatus(s, err = '') {
  // Tải sẵn phần đăng nhập TRƯỚC khi người dùng bấm: tải sau khi bấm thì iPhone chặn cửa sổ Google
  // (hay gặp khi mở webapp lúc mất mạng rồi mới có mạng lại).
  if (s === 'login') preload();
  status = s;
  lastError = err;
  listeners.forEach((fn) => fn(info()));
}
export function info() {
  return { status, error: lastError, enabled: Boolean(st.enabled), name: st.name || '', email: st.email || '', lastSyncAt: st.lastSyncAt || null, dirty, unsent: Boolean(st.unsent) };
}

const tokenValid = () => st.token && st.tokenExp && Date.now() < st.tokenExp - 60_000;

// ---------- Đăng nhập Google ----------

let gisPromise = null;
function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  gisPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { gisPromise = null; reject(new Error('Không tải được thư viện đăng nhập của Google (kiểm tra mạng).')); };
    document.head.append(s);
  });
  return gisPromise;
}

let tokenClient = null;
let pendingAuth = null;
function requestToken(prompt) {
  return new Promise((resolve, reject) => {
    const p = { resolve, reject };
    pendingAuth = p;
    setTimeout(() => {
      if (pendingAuth !== p) return;
      pendingAuth = null;
      reject(new Error('Cửa sổ đăng nhập Google không trả lời. Hãy bấm Đăng nhập lại.'));
    }, AUTH_TIMEOUT_MS);
    tokenClient.requestAccessToken({ prompt, login_hint: st.email || undefined });
  });
}

/**
 * Mở cửa sổ đăng nhập Google. PHẢI gọi trong lúc người dùng bấm nút (trình duyệt chặn cửa sổ bật lên nếu không).
 * @param {boolean} again true = đăng nhập lại tài khoản cũ (thường chỉ chớp cửa sổ rồi tự đóng)
 */
export async function signIn(again = false) {
  if (!available()) throw new Error('Webapp chưa được cấu hình đăng nhập Google (thiếu VITE_GOOGLE_CLIENT_ID).');
  await loadGis();
  tokenClient ??= window.google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID,
    scope: SCOPE,
    callback: (resp) => {
      const p = pendingAuth; pendingAuth = null;
      if (resp.error) p?.reject(new Error(authMessage(resp.error)));
      else if (!window.google.accounts.oauth2.hasGrantedAllScopes(resp, SCOPE)) p?.reject(new Error('Bạn chưa cho phép webapp lưu tiến độ vào Google Drive (cần tích ô quyền Drive khi đăng nhập).'));
      else p?.resolve(resp);
    },
    error_callback: (err) => {
      const p = pendingAuth; pendingAuth = null;
      p?.reject(new Error(err?.type === 'popup_closed' ? 'Bạn đã đóng cửa sổ đăng nhập.' : err?.type === 'popup_failed_to_open' ? 'Trình duyệt chặn cửa sổ đăng nhập. Hãy cho phép cửa sổ bật lên (pop-up) cho trang này rồi thử lại.' : `Đăng nhập không thành công (${err?.type || 'lỗi'}).`));
    },
  });
  setStatus('syncing');
  try {
    const resp = await requestToken(again && st.email ? '' : 'select_account');
    writeState({ token: resp.access_token, tokenExp: Date.now() + Number(resp.expires_in || 3600) * 1000 });
    // Tên tài khoản chỉ để hiển thị — lấy không được cũng không sao.
    const about = await api(`${API}/about?fields=user(displayName,emailAddress)`).catch(() => ({}));
    const wasEnabled = st.enabled;
    writeState({ enabled: true, name: about.user?.displayName || '', email: about.user?.emailAddress || '' });
    if (!wasEnabled) writeState({ fileId: null }); // tài khoản mới: tìm lại file
    attach();
    return await syncNow();
  } catch (e) {
    setStatus(st.enabled ? 'login' : 'off', e.message);
    throw e;
  }
}

function authMessage(code) {
  if (code === 'access_denied') return 'Bạn đã từ chối cho phép. Tiến độ vẫn lưu trên máy này như cũ.';
  return `Google báo lỗi đăng nhập: ${code}`;
}

/** Đăng xuất: ngừng đồng bộ, GIỮ NGUYÊN tiến độ trên máy (và bản trên Drive). */
export function signOut() {
  const token = st.token;
  if (token && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(token, () => {});
  st = {};
  try { localStorage.removeItem(STATE_KEY); } catch { /* bỏ qua */ }
  dirty = false;
  setStatus('off');
}

// ---------- Gọi Drive API ----------

class AuthError extends Error {}

let inFlight = null; // AbortController của lần đồng bộ đang chạy

/** Có mạng thật không? iPhone có lúc báo "mất mạng" dù đã có mạng lại, nên phải hỏi thử. */
async function reachable() {
  if (navigator.onLine !== false) return true;
  try {
    await fetch('https://www.gstatic.com/generate_204', { mode: 'no-cors', cache: 'no-store', signal: inFlight?.signal });
    return true;
  } catch { return false; }
}

async function api(url, opts = {}) {
  if (!tokenValid()) throw new AuthError('Phiên đăng nhập Google đã hết hạn.');
  let res;
  try {
    res = await fetch(url, { signal: inFlight?.signal, ...opts, headers: { Authorization: `Bearer ${st.token}`, ...(opts.headers || {}) } });
  } catch {
    throw new TypeError('offline');
  }
  if (res.status === 401) { writeState({ token: null, tokenExp: 0 }); throw new AuthError('Phiên đăng nhập Google đã hết hạn.'); }
  if (res.status === 403) {
    let reason = '';
    try { reason = (await res.json()).error?.errors?.[0]?.reason || ''; } catch { /* bỏ qua */ }
    if (/insufficient|scope/i.test(reason)) { writeState({ token: null, tokenExp: 0 }); throw new AuthError('Thiếu quyền lưu vào Google Drive — hãy đăng nhập lại và tích ô cho phép.'); }
    throw new Error(`Google Drive từ chối (403 ${reason}).`);
  }
  if (!res.ok) throw new Error(`Google Drive báo lỗi ${res.status}.`);
  return opts.raw ? res : res.status === 204 ? null : res.json();
}

async function findFile() {
  if (st.fileId) return st.fileId;
  const q = encodeURIComponent(`name='${FILE_NAME}'`);
  const r = await api(`${API}/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)&orderBy=modifiedTime desc&pageSize=10`);
  const id = r.files?.[0]?.id ?? null;
  if (id) writeState({ fileId: id });
  return id;
}

async function download(id) {
  try {
    const res = await api(`${API}/files/${id}?alt=media`, { raw: true, cache: 'no-store' });
    return JSON.parse(await res.text());
  } catch (e) {
    if (e instanceof SyntaxError) return null; // file hỏng → coi như trống, sẽ ghi lại bản đúng
    if (/ 404/.test(e.message)) { writeState({ fileId: null }); return undefined; }
    throw e;
  }
}

async function upload(data, id) {
  const body = JSON.stringify(data);
  const small = new Blob([body]).size < 60_000; // keepalive chỉ cho 64 KB (tính theo byte: chữ có dấu chiếm 2–3 byte)
  if (id) {
    await api(`${UPLOAD}/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body, keepalive: small });
    return id;
  }
  const boundary = `tcvn${Date.now()}`;
  const multipart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: FILE_NAME, parents: ['appDataFolder'] })}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
  const r = await api(`${UPLOAD}/files?uploadType=multipart&fields=id`, { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body: multipart });
  writeState({ fileId: r.id });
  return r.id;
}

// ---------- Đồng bộ ----------

/** Chuỗi so sánh được của phần tài liệu (bỏ updatedAt, sắp xếp khoá) — để biết 2 bản có khác nhau không. */
function canon(data) {
  const sortKeys = (v) => (Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])])) : v);
  return JSON.stringify(sortKeys(progress.normalize(data ?? { docs: {} }).docs));
}

let running = null;
let applying = false; // đang ghi dữ liệu từ Drive vào máy → không tính là "thay đổi mới"

/** Đồng bộ ngay. Trả về { changedHere, changedThere }. */
export function syncNow() {
  if (!st.enabled) return Promise.resolve(null);
  if (!running) {
    const ctl = new AbortController();
    inFlight = ctl;
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    running = doSync().finally(() => { clearTimeout(timer); running = null; inFlight = null; });
  }
  return running;
}

async function doSync() {
  lastTry = Date.now();
  // Mất mạng xét trước: đang ở công trường không có mạng thì nhắc đăng nhập lại cũng vô ích
  if (!tokenValid()) { setStatus((await reachable()) ? 'login' : 'offline'); return null; }
  // Máy báo mất mạng thì vẫn thử gửi (có thể báo sai), chỉ là không hiện "Đang đồng bộ…"
  if (navigator.onLine !== false) setStatus('syncing');
  else if (status !== 'offline') setStatus('offline');
  dirty = false;
  try {
    let id = await findFile();
    let remote = id ? await download(id) : null;
    if (remote === undefined) { id = await findFile(); remote = id ? await download(id) : null; }
    // Khớp NGAY sau khi tải về (không có await ở giữa) → không mất thay đổi vừa làm trên máy.
    const local = progress.snapshot();
    const merged = progress.mergeData(local, remote ?? { docs: {} });
    const changedHere = canon(merged) !== canon(local);
    if (changedHere) {
      applying = true;
      try { progress._replaceAll(merged); } finally { applying = false; }
    }
    const changedThere = !remote || canon(merged) !== canon(remote);
    if (changedThere) await upload(merged, id);
    writeState({ lastSyncAt: new Date().toISOString(), unsent: dirty });
    setStatus(dirty ? 'pending' : 'synced');
    if (changedHere) window.dispatchEvent(new CustomEvent('tcvn:synced', { detail: { changedHere } }));
    return { changedHere, changedThere };
  } catch (e) {
    dirty = true;
    if (e instanceof AuthError) setStatus('login', e.message);
    else if (e instanceof TypeError || e?.name === 'AbortError') setStatus('offline');
    else setStatus('error', e.message);
    return null;
  }
}

// ---------- Tự đồng bộ ----------

let debounceTimer = null;
function scheduleSoon() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => { if (dirty) syncNow(); }, DEBOUNCE_MS);
}

/** Gọi 1 lần khi webapp khởi động. */
export function initSync() {
  if (!available()) return;
  if (!st.enabled) { setStatus('off'); return; }
  attach();
  syncNow();
}

let lastTry = 0;
/** Tải thay đổi của máy khác về nếu lần hỏi Drive gần nhất đã quá `minAge` ms; phiên hết hạn thì báo ngay. */
function refresh(minAge) {
  if (!st.enabled || pendingAuth || document.visibilityState === 'hidden') return;
  if (!tokenValid() && status === 'login') return; // đã nhắc rồi, chờ người dùng bấm
  const age = Date.now() - lastTry;
  if (!tokenValid() && status !== 'offline') { syncNow(); return; }
  if (age < (status === 'offline' ? Math.min(minAge, RETRY_MS) : minAge)) return;
  // Vừa quay lại ứng dụng mà lần trước còn treo (iPhone tạm dừng ứng dụng giữa chừng) → bỏ, làm lại
  if (running && (minAge === 0 || (minAge <= BACK_MS && age > BACK_MS))) { inFlight?.abort(); running.finally(() => syncNow()); return; }
  syncNow();
}

let attached = false;
/** Gắn các bộ theo dõi tự đồng bộ (1 lần) — khi khởi động nếu đã đăng nhập, hoặc ngay sau lần đăng nhập đầu. */
function attach() {
  if (attached) return;
  attached = true;
  progress.subscribe(() => {
    if (applying || !st.enabled) return;
    dirty = true;
    if (!st.unsent) writeState({ unsent: true });
    if (status === 'synced') setStatus('pending');
    scheduleSoon();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden') refresh(BACK_MS);
    else if (dirty) syncNow();
  });
  window.addEventListener('pageshow', () => refresh(BACK_MS));
  window.addEventListener('focus', () => refresh(BACK_MS));
  setInterval(() => refresh(PULL_MS), 15_000);
  window.addEventListener('pagehide', () => { if (dirty) syncNow(); });
  window.addEventListener('online', () => { preload(); refresh(0); });
  window.addEventListener('offline', () => { if (st.enabled) setStatus('offline'); });
  setInterval(() => { if (dirty && st.enabled) syncNow(); }, EVERY_MS);
}

/** Tải sẵn thư viện đăng nhập (để lúc bấm nút, cửa sổ Google mở ngay — tránh bị chặn pop-up). */
export function preload() {
  if (available()) loadGis().catch(() => {});
}

/** Chỉ dùng khi kiểm thử: đặt trạng thái đăng nhập giả. */
export function _setState(patch) { writeState(patch); }
