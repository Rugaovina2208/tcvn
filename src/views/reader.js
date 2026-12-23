// Màn hình Trình đọc: tải PDF từ Google Drive, hiển thị bằng PDF.js,
// cuộn dọc liên tục (chỉ vẽ các trang gần màn hình), chuyển trang, phóng to/thu nhỏ (P4a);
// cột bên Mục lục / ảnh thu nhỏ, toàn màn hình, nút mở trên Drive (P4b);
// tự ghi nhận trang đã xem (hiện trên màn hình ≥ 5 giây), lưu trang đang đọc,
// bảng Tiến độ, dấu trang, nút Đã đọc xong (P5);
// điện thoại: thanh điều khiển dưới, chụm 2 ngón để phóng to, báo mất mạng (P6);
// V02-P4: lớp chữ trên trang (bôi chọn, chép chữ) + ô tìm trong tài liệu (reader-find.js);
// V02-P6: tô sáng + ghi chú (reader-notes.js);
// V02-P7: ưu tiên mở bản PDF đã lưu trong máy (offline.js).
//
// Mỗi khi đổi trang còn phát sự kiện `reader:pagechange` trên document
//   detail = { docId, page, total }

// Dùng bản "legacy" của PDF.js: chạy được cả trên trình duyệt cũ hơn (iPhone/iPad chưa cập nhật iOS,
// trình duyệt trong Zalo/Messenger). Bản thường chỉ chạy trên trình duyệt rất mới → trên iPhone trang bị trắng.
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { esc } from '../util.js';
import * as progress from '../progress.js';
import { getBack } from '../back.js';
import { downloadFile, driveViewUrl, DriveError } from '../drive.js';
import { createSidebar } from './reader-sidebar.js';
import { createPanel } from './reader-panel.js';
import { validityBar } from '../validity.js';
import { createFind } from './reader-find.js';
import { createNotes } from './reader-notes.js';
import * as offline from '../offline.js';
import { mountSyncAlert } from './sync-ui.js';
import { fromTcvn3 } from '../pagetext.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

const ASSETS = `${import.meta.env.BASE_URL}pdfjs/`;
const CSS_UNITS = 96 / 72; // 100% = đúng kích thước thật của trang giấy trên màn hình
const ZOOMS = [0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4];
const PAGE_GAP = 16;
const SIDE_KEY = 'tcvn.ui.sidebar'; // nhớ đóng/mở cột bên
const PANEL_KEY = 'tcvn.ui.panel'; // nhớ đóng/mở bảng tiến độ
const PINCH_HINT_KEY = 'tcvn.ui.pinchHint';
const SEEN_SECONDS = 5; // trang hiện trên màn hình bao lâu thì tính là đã xem
const MAX_CANVAS_PIXELS = 16_000_000; // giới hạn bộ nhớ cho mỗi trang (điện thoại)

const mb = (bytes) => (bytes / 1048576).toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function notFound(root, id) {
  root.innerHTML = `
    <div class="page-msg">
      <h1>Không tìm thấy tài liệu</h1>
      <p>Mã <code>${esc(id)}</code> không có trong danh mục.</p>
      <a class="btn" href="${esc(getBack().hash)}">← Về ${esc(getBack().name)}</a>
    </div>`;
  return () => {};
}

/** Tài liệu đã bấm ẩn dải cảnh báo hiệu lực (nhớ tới khi tải lại trang). */
const closedValidBars = new Set();

/**
 * @param {HTMLElement} root
 * @param {object} cat danh mục
 * @param {string} id  id tài liệu
 * @param {{page?:number, q?:string, n?:string}} params  n: ghi chú cần nhảy tới (mở từ sổ Ghi chú); q: từ khoá cần tô (mở từ kết quả "Tìm trong nội dung")
 * @returns {() => void} hàm dọn dẹp khi rời màn hình
 */
export function renderReader(root, cat, id, params = {}) {
  const doc = cat.byId.get(id);
  if (!doc) return notFound(root, id);
  document.title = `${doc.soHieu} — Đọc TCVN`;

  const startPage = params.page || progress.getProgress(doc).currentPage || 1;

  // Màn hình hẹp: cột bên / bảng tiến độ nổi đè lên trang, nên luôn mở ở trạng thái đóng
  const sideOpen = window.innerWidth < 900 ? false : localStorage.getItem(SIDE_KEY) ? localStorage.getItem(SIDE_KEY) === '1' : window.innerWidth >= 1100;
  const panelOpen = window.innerWidth < 1200 ? false : localStorage.getItem(PANEL_KEY) ? localStorage.getItem(PANEL_KEY) === '1' : window.innerWidth >= 1280;
  const canFullscreen = Boolean(document.fullscreenEnabled);

  root.innerHTML = `
    <div class="reader${sideOpen ? '' : ' side-closed'}${panelOpen ? '' : ' panel-closed'}">
      <header class="rbar">
        <a class="back" href="${esc(getBack().hash)}" aria-label="Về ${esc(getBack().name)}">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 18l-6-6 6-6"></path></svg><span class="back-txt">${esc(getBack().name)}</span></a>
        <button type="button" class="ib" data-act="side" aria-controls="side" aria-expanded="${sideOpen}" aria-label="Mục lục và ảnh thu nhỏ" title="Mục lục / ảnh thu nhỏ">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"></rect><path d="M9 4v16"></path></svg></button>
        <div class="rtitle">
          <div class="code">${esc(doc.soHieu)}</div>
          <h1 title="${esc(doc.ten)}">${esc(doc.ten)}</h1>
        </div>
        <div class="rnav" role="group" aria-label="Chuyển trang">
          <button type="button" class="ib" data-act="prev" aria-label="Trang trước" title="Trang trước (←)">‹</button>
          <label>Trang <input id="pg" type="text" inputmode="numeric" autocomplete="off" aria-label="Số trang" value="${startPage}" /> / <span id="pgTotal">${doc.soTrang}</span></label>
          <button type="button" class="ib" data-act="next" aria-label="Trang sau" title="Trang sau (→)">›</button>
        </div>
        <div class="rzoom" role="group" aria-label="Thu phóng">
          <button type="button" class="ib" data-act="out" aria-label="Thu nhỏ" title="Thu nhỏ (−)">−</button>
          <span id="zoomTxt" class="zoomtxt" aria-live="polite">—</span>
          <button type="button" class="ib" data-act="in" aria-label="Phóng to" title="Phóng to (+)">+</button>
          <button type="button" class="ib wide" data-act="fit" title="Vừa chiều ngang màn hình">Vừa khổ</button>
        </div>
        <div class="rtools">
          <button type="button" class="ib" data-act="find" aria-label="Tìm trong tài liệu" title="Tìm trong tài liệu (Ctrl+F)">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path></svg></button>
          <button type="button" class="ib" data-act="area" aria-pressed="false" aria-label="Khoanh vùng để tô sáng" title="Khoanh vùng để tô sáng / ghi chú (dùng được cả bản scan). Hoặc bôi chữ rồi chọn màu.">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"></path><path d="M13.5 6.5l4 4"></path></svg></button>
          <button type="button" class="ib" data-act="bm" aria-label="Thêm dấu trang" title="Thêm dấu trang cho trang đang đọc">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"></path></svg></button>
          <button type="button" class="ib wide finish" data-act="finish" aria-pressed="false">✓ Đã đọc xong</button>
          <button type="button" class="ib" data-act="panel" aria-controls="panel" aria-expanded="${panelOpen}" aria-label="Bảng tiến độ" title="Tiến độ, bản đồ trang, dấu trang">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path></svg></button>
          ${canFullscreen ? `<button type="button" class="ib" data-act="fs" aria-pressed="false" aria-label="Toàn màn hình" title="Toàn màn hình (F)">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"></path></svg></button>` : ''}
          ${doc.driveId ? `<a class="ib wide" href="${driveViewUrl(doc.driveId)}" target="_blank" rel="noopener" title="Mở file này trên Google Drive (tab mới)">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"></path></svg>
            <span>Mở trên Drive</span></a>` : ''}
        </div>
      </header>
      <div class="rprog" aria-hidden="true"><div id="posBar"></div></div>
      <div class="rsync" id="syncAlert" role="status" hidden></div>
      ${closedValidBars.has(doc.id) ? '' : validityBar(doc, cat)}
      <div class="rfind" id="find" role="search" hidden></div>
      <div class="rbody">
        <aside class="rside" id="side" aria-label="Mục lục và ảnh thu nhỏ"></aside>
        <div class="viewer" id="viewer" tabindex="-1">
          <div class="pages" id="pages"></div>
          <div class="rstatus" id="status" role="status"></div>
        </div>
        <div class="toast" id="toast" role="status" hidden></div>
        <aside class="rpanel" id="panel" aria-label="Tiến độ đọc"></aside>
      </div>
      <nav class="rbottom" aria-label="Điều khiển đọc">
        <button type="button" class="ib big" data-act="prev" aria-label="Trang trước">‹</button>
        <div class="rb-mid">
          <button type="button" class="rb-page" data-act="goto" aria-label="Nhảy tới trang…"><b id="mPg">${startPage}</b> / <span id="mTotal">${doc.soTrang}</span> · <span id="mPct">0%</span></button>
          <div class="rb-links"><button type="button" class="linkbtn" data-act="side">Mục lục</button> · <button type="button" class="linkbtn" data-act="panel">Dấu trang</button></div>
        </div>
        <button type="button" class="ib big" data-act="next" aria-label="Trang sau">›</button>
        <button type="button" class="ib big finish" data-act="finish" aria-pressed="false">✓ Xong</button>
      </nav>
    </div>`;

  const $ = (s) => root.querySelector(s);
  $('[data-vclose]')?.addEventListener('click', () => { closedValidBars.add(doc.id); $('#validBar').remove(); });
  const viewer = $('#viewer');
  const pagesEl = $('#pages');
  const statusEl = $('#status');
  const pgInput = $('#pg');

  // ---------- Trạng thái ----------
  let destroyed = false;
  let abort = null;
  let loadingTask = null;
  let pdf = null;
  let sizes = []; // kích thước trang ở 100% (đơn vị điểm PDF)
  let pageEls = [];
  const rendered = new Map(); // số trang -> { canvas, task }
  let observer = null;
  let sidebar = null;
  let panel = null;
  let unsubscribe = null;
  let trackTimer = null;
  let scale = 1;
  let zoomMode = 'auto'; // auto: vừa khổ nhưng tối đa 150% · fit: vừa khổ · manual
  let current = startPage;
  let total = doc.soTrang;
  const textCache = new Map(); // số trang -> Promise<textContent>
  const getText = (n) => {
    if (!textCache.has(n)) textCache.set(n, pdf.getPage(n).then((p) => p.getTextContent()));
    return textCache.get(n);
  };
  const find = createFind($('#find'), {
    docId: doc.id,
    getTotal: () => (pdf ? total : 0),
    getCurrent: () => current,
    getText,
    goTo: (n) => goTo(n),
    viewer,
  });
  const notes = createNotes({
    root,
    doc,
    viewer,
    pagesEl,
    pageEl: (n) => pageEls[n - 1],
    isTcvn3: (n) => find.isTcvn3(n),
    toast: (t, ms) => toast(t, ms),
    onPick: () => { if (isNarrowPanel()) togglePanel(false); },
    onModeChange: (on) => root.querySelectorAll('[data-act=area]').forEach((b) => b.setAttribute('aria-pressed', String(on))),
  });

  // ---------- Thông báo tải / lỗi ----------
  function showLoading(loaded, size) {
    const pct = size ? Math.min(100, Math.round((loaded / size) * 100)) : 0;
    statusEl.hidden = false;
    statusEl.innerHTML = `
      <div class="scard">
        <h2>Đang tải từ Google Drive…</h2>
        <div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Đã tải ${pct}%"><div style="width:${pct}%"></div></div>
        <p class="muted">${size ? `${mb(loaded)} / ${mb(size)} MB · ${pct}%` : `${mb(loaded)} MB`}</p>
      </div>`;
  }

  function showMessage(text) {
    statusEl.hidden = false;
    statusEl.innerHTML = `<div class="scard"><h2>${esc(text)}</h2></div>`;
  }

  function showError(err) {
    let msg = err.message;
    let detail = err.detail ?? '';
    if (!(err instanceof DriveError)) {
      if (err?.name === 'InvalidPDFException') msg = 'File tải về không phải PDF hợp lệ (có thể file trên Drive bị hỏng).';
      else if (err?.name === 'PasswordException') msg = 'File PDF này có mật khẩu nên không mở được trong webapp.';
      else msg = 'Không mở được tài liệu.';
      detail = err?.message ?? String(err);
    } else if (err.kind === 'offline' && navigator.onLine === false) {
      msg = 'Máy đang mất mạng và tài liệu này chưa lưu để đọc offline. Khi có mạng, bấm nút ⤓ cạnh tên tài liệu ở Thư viện để lưu sẵn.';
      detail = '';
    }
    statusEl.hidden = false;
    statusEl.innerHTML = `
      <div class="scard error" role="alert">
        <h2>Không mở được tài liệu</h2>
        <p>${esc(msg)}</p>
        ${detail ? `<p class="muted">Chi tiết: ${esc(detail)}</p>` : ''}
        <div class="sactions">
          <button type="button" class="btn" data-act="retry">Thử lại</button>
          ${doc.driveId ? `<a class="btn ghost" href="${driveViewUrl(doc.driveId)}" target="_blank" rel="noopener">Mở trên Google Drive</a>` : ''}
          <a class="btn ghost" href="${esc(getBack().hash)}">← ${esc(getBack().name)}</a>
        </div>
      </div>`;
  }

  // ---------- Tải ----------
  let wasSaved = false; // người dùng đã bấm lưu: nếu phải tải lại (bản trong máy hỏng / cũ) thì vẫn là "đã lưu"
  async function load() {
    cleanupPdf();
    showMessage('Đang mở tài liệu…');
    abort = new AbortController();
    wasSaved ||= offline.status(doc.id).state === 'saved';
    let copy = null; // bản vừa tải, để giữ lại đọc offline sau khi mở thành công
    try {
      let data = await offline.read(doc);
      if (destroyed) return;
      let local = Boolean(data);
      if (!data) {
        showLoading(0, doc.dungLuong);
        try {
          data = await downloadFile(doc.driveId, {
            expectedSize: doc.dungLuong,
            signal: abort.signal,
            onProgress: (l, t) => !destroyed && showLoading(l, t),
          });
          copy = new Blob([data]); // PDF.js lấy luôn vùng nhớ của `data` nên phải chép trước
        } catch (e) {
          if (e?.kind === 'aborted') throw e;
          data = await offline.read(doc, { stale: true }); // không tải được bản mới: dùng bản cũ đã lưu
          if (!data) throw e;
          local = true;
        }
      }
      if (destroyed) return;
      showMessage('Đang mở tài liệu…');
      loadingTask = pdfjsLib.getDocument({
        data,
        cMapUrl: `${ASSETS}cmaps/`,
        cMapPacked: true,
        standardFontDataUrl: `${ASSETS}standard_fonts/`,
        wasmUrl: `${ASSETS}wasm/`,
        iccUrl: `${ASSETS}iccs/`,
      });
      try {
        pdf = await loadingTask.promise;
      } catch (e) {
        if (!local || destroyed) throw e;
        await offline.remove(doc.id); // bản trong máy bị hỏng → bỏ, tải lại từ Drive
        return load();
      }
      if (destroyed) return;
      if (copy) offline.keepOpened(doc, copy, wasSaved);
      total = pdf.numPages;
      $('#pgTotal').textContent = total;
      $('#mTotal').textContent = total;

      sizes = [];
      for (let i = 1; i <= total; i++) {
        const page = await pdf.getPage(i);
        if (destroyed) return;
        const vp = page.getViewport({ scale: 1 });
        sizes.push({ w: vp.width, h: vp.height });
      }
      buildPages();
      statusEl.hidden = true;
      sidebar = await createSidebar($('#side'), {
        pdf,
        sizes,
        goTo,
        onPick: () => { if (isNarrow()) toggleSide(false); },
      });
      if (destroyed) return sidebar.destroy();
      sidebar.setCurrent(current);

      // ---- Tiến độ (P5) ----
      if (total !== doc.soTrang) progress.setActualPages(doc.id, total); // F-07: sửa theo số trang thật
      panel = createPanel($('#panel'), {
        cat,
        doc,
        total,
        getCurrent: () => current,
        goTo,
        onPick: () => { if (isNarrowPanel()) togglePanel(false); },
        onNotesClick: (e) => notes.onListClick(e),
        onExport: () => notes.exportText(),
        toast,
      });
      notes.attachList($('#nt-list'), $('#nt-n'));
      progress.setCurrentPage(doc.id, current);
      lastSuggest = progress.getProgress(doc).suggestDone;
      unsubscribe = progress.subscribe(onProgressChange);
      onProgressChange();
      trackTimer = setInterval(trackVisiblePages, 1000);
      if (params.q) find.open(params.q);
      if (params.n) notes.focusNote(params.n);
      viewer.focus({ preventScroll: true });
      if (isTouch() && !localStorage.getItem(PINCH_HINT_KEY)) {
        localStorage.setItem(PINCH_HINT_KEY, '1');
        toast('Mẹo: chụm hoặc xoè 2 ngón tay để thu nhỏ / phóng to trang.');
      }
    } catch (e) {
      if (destroyed || e?.kind === 'aborted') return;
      console.error(e);
      showError(e);
    }
  }

  // ---------- Bố trí trang ----------
  function typicalWidth() {
    // Chiều rộng hay gặp nhất (bỏ qua vài trang khổ ngang)
    const freq = new Map();
    for (const s of sizes) freq.set(Math.round(s.w), (freq.get(Math.round(s.w)) || 0) + 1);
    return [...freq.entries()].sort((a, b) => b[1] - a[1])[0][0];
  }

  function fitScale() {
    const avail = viewer.clientWidth - 2 * PAGE_GAP - 2; // chừa 2px tránh thanh cuộn ngang do làm tròn
    return Math.max(0.25, avail / (typicalWidth() * CSS_UNITS));
  }

  function computeScale() {
    if (zoomMode === 'fit') return fitScale();
    if (zoomMode === 'auto') return Math.min(1.5, fitScale());
    return scale;
  }

  function buildPages() {
    pagesEl.innerHTML = sizes
      .map((_, i) => `<div class="page" data-page="${i + 1}" aria-label="Trang ${i + 1}"><span class="pnum">${i + 1}</span></div>`)
      .join('');
    pageEls = [...pagesEl.children];
    scale = computeScale();
    applyLayout();
    notes.draw(true);
    goTo(Math.min(Math.max(1, startPage), total), false);
  }

  // Tỉ lệ của từng trang: khi đang "vừa khổ", trang khổ ngang (bảng biểu) được thu cho vừa chiều ngang
  function pageScale(i) {
    if (zoomMode === 'manual') return scale;
    const avail = viewer.clientWidth - 2 * PAGE_GAP - 2;
    return Math.min(scale, avail / (sizes[i].w * CSS_UNITS));
  }

  function applyLayout() {
    pageEls.forEach((el, i) => {
      el.style.width = `${Math.floor(sizes[i].w * CSS_UNITS * pageScale(i))}px`;
      el.style.height = `${Math.floor(sizes[i].h * CSS_UNITS * pageScale(i))}px`;
    });
    $('#zoomTxt').textContent = `${Math.round(scale * 100)}%`;
    // Vẽ lại các trang đang hiện ở tỉ lệ mới
    for (const n of [...rendered.keys()]) unrender(n);
    observer?.disconnect();
    observer = new IntersectionObserver(onIntersect, { root: viewer, rootMargin: '150% 0px' });
    pageEls.forEach((el) => observer.observe(el));
  }

  function setScale(newScale, mode) {
    if (!pdf) return;
    zoomMode = mode;
    newScale = Math.min(4, Math.max(0.25, newScale));
    // Giữ nguyên chỗ đang đọc khi đổi tỉ lệ
    const el = pageEls[current - 1];
    const frac = el ? (viewer.scrollTop - el.offsetTop) / el.offsetHeight : 0;
    const centerX = (viewer.scrollLeft + viewer.clientWidth / 2) / Math.max(1, viewer.scrollWidth);
    scale = newScale;
    applyLayout();
    if (el) viewer.scrollTop = el.offsetTop + frac * el.offsetHeight;
    viewer.scrollLeft = centerX * viewer.scrollWidth - viewer.clientWidth / 2;
  }

  const zoomIn = () => setScale(ZOOMS.find((z) => z > scale + 0.001) ?? 4, 'manual');
  const zoomOut = () => setScale([...ZOOMS].reverse().find((z) => z < scale - 0.001) ?? 0.25, 'manual');

  // ---------- Vẽ trang (chỉ các trang gần màn hình) ----------
  function onIntersect(entries) {
    for (const en of entries) {
      const n = Number(en.target.dataset.page);
      if (en.isIntersecting) renderPage(n);
      else unrender(n);
    }
  }

  async function renderPage(n) {
    if (rendered.has(n) || !pdf) return;
    const entry = { canvas: document.createElement('canvas'), task: null };
    rendered.set(n, entry);
    try {
      const page = await pdf.getPage(n);
      if (rendered.get(n) !== entry) return; // đã bị huỷ trong lúc chờ
      const vp = page.getViewport({ scale: pageScale(n - 1) * CSS_UNITS });
      let out = Math.min(window.devicePixelRatio || 1, 2);
      if (vp.width * vp.height * out * out > MAX_CANVAS_PIXELS) out = Math.sqrt(MAX_CANVAS_PIXELS / (vp.width * vp.height));
      const { canvas } = entry;
      canvas.width = Math.floor(vp.width * out);
      canvas.height = Math.floor(vp.height * out);
      pageEls[n - 1].append(canvas);
      entry.task = page.render({
        canvas,
        viewport: vp,
        transform: out !== 1 ? [out, 0, 0, out, 0, 0] : undefined,
      });
      await entry.task.promise;
      pageEls[n - 1].classList.add('ready');
      pageEls[n - 1].classList.remove('failed');
      renderTextLayer(n, entry, vp);
    } catch (e) {
      if (e?.name === 'RenderingCancelledException') return;
      console.warn(`Lỗi vẽ trang ${n}`, e);
      // Hiện lỗi ngay trên trang (để người dùng chụp màn hình báo lại), thay vì để trang trắng
      if (rendered.get(n) === entry) {
        const el = pageEls[n - 1];
        el.classList.add('failed');
        el.querySelector('.pnum').innerHTML = `${n}<small>Không hiển thị được trang này<br>${esc(String(e?.message || e).slice(0, 120))}</small>`;
      }
    }
  }

  // Lớp chữ trong suốt đặt đè lên ảnh trang: bôi chọn / chép chữ được, và để tô kết quả tìm.
  // Vẽ SAU khi ảnh trang đã hiện → không làm chậm lật trang.
  async function renderTextLayer(n, entry, vp) {
    try {
      const textContent = await getText(n);
      if (rendered.get(n) !== entry || !textContent.items.length) return;
      const div = document.createElement('div');
      div.className = 'textLayer';
      div.style.setProperty('--total-scale-factor', String(vp.scale));
      entry.textLayer = new pdfjsLib.TextLayer({ textContentSource: textContent, container: div, viewport: vp });
      entry.textDiv = div;
      pageEls[n - 1].append(div);
      await entry.textLayer.render();
      if (rendered.get(n) !== entry) return;
      find.attach(n, { divs: entry.textLayer.textDivs, strs: entry.textLayer.textContentItemsStr, container: div, textContent });
    } catch (e) {
      if (e?.name !== 'AbortException') console.warn(`Lỗi lớp chữ trang ${n}`, e);
    }
  }

  function unrender(n) {
    const entry = rendered.get(n);
    if (!entry) return;
    rendered.delete(n);
    find.detach(n);
    entry.textLayer?.cancel();
    entry.textDiv?.remove();
    entry.task?.cancel();
    entry.canvas.remove();
    entry.canvas.width = entry.canvas.height = 0; // trả bộ nhớ
    pageEls[n - 1]?.classList.remove('ready');
  }

  // ---------- Trang hiện tại ----------
  function pageAtScroll() {
    const y = viewer.scrollTop + viewer.clientHeight * 0.3;
    let lo = 0;
    let hi = pageEls.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (pageEls[mid].offsetTop <= y) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  }

  let urlTimer = null;
  let announced = false;
  function setCurrent(n) {
    if (n === current && announced) return;
    announced = true;
    current = n;
    sidebar?.setCurrent(n);
    panel?.setCurrent(n);
    if (panel) progress.setCurrentPage(doc.id, n);
    if (document.activeElement !== pgInput) pgInput.value = n;
    $('#mPg').textContent = n;
    document.dispatchEvent(new CustomEvent('reader:pagechange', { detail: { docId: doc.id, page: n, total } }));
    clearTimeout(urlTimer);
    urlTimer = setTimeout(() => {
      if (!destroyed) history.replaceState(null, '', `#/doc/${encodeURIComponent(doc.id)}?p=${current}`);
    }, 400);
  }

  function goTo(n, smooth = false) {
    if (!pageEls.length) return;
    n = Math.min(Math.max(1, n), total);
    const top = pageEls[n - 1].offsetTop - PAGE_GAP / 2;
    viewer.scrollTo({ top, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
    setCurrent(n);
  }

  let scrollRaf = 0;
  function onScroll() {
    if (scrollRaf || !pageEls.length) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      setCurrent(pageAtScroll());
    });
  }

  // ---------- Sự kiện ----------
  function onClick(e) {
    const act = e.target.closest('[data-act]')?.dataset.act;
    // Màn hình hẹp: chạm vào trang thì đóng cột bên / bảng tiến độ đang nổi đè
    if (!act && e.target.closest('#viewer')) {
      if (isNarrow() && !readerEl.classList.contains('side-closed')) toggleSide(false);
      if (isNarrowPanel() && !readerEl.classList.contains('panel-closed')) togglePanel(false);
      return;
    }
    if (!act) return;
    if (act === 'prev') goTo(current - 1);
    else if (act === 'next') goTo(current + 1);
    else if (act === 'in') zoomIn();
    else if (act === 'out') zoomOut();
    else if (act === 'fit') setScale(fitScale(), 'fit');
    else if (act === 'retry') load();
    else if (act === 'side') { if (isNarrowPanel()) togglePanel(false); toggleSide(); }
    else if (act === 'goto') askPage();
    else if (act === 'fs') toggleFullscreen();
    else if (act === 'panel') { if (isNarrow()) toggleSide(false); togglePanel(); }
    else if (act === 'area') notes.toggleArea();
    else if (act === 'find') { if (find.isOpen() && document.activeElement?.id !== 'fq') find.open(); else if (find.isOpen()) find.close(); else find.open(); }
    else if (act === 'bm' && panel) { togglePanel(true); panel.openBookmarkForm(); }
    else if (act === 'finish' && panel) progress.setFinished(doc.id, !progress.getProgress(doc).finished);
  }

  function onPageInput(e) {
    if (e.key === 'Enter') {
      const n = parseInt(pgInput.value, 10);
      if (Number.isFinite(n)) goTo(n);
      pgInput.value = current;
      viewer.focus({ preventScroll: true });
    } else if (e.key === 'Escape') {
      pgInput.value = current;
      pgInput.blur();
    }
  }

  function onKey(e) {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'f' || e.key === 'F')) { e.preventDefault(); find.open(); return; }
    if (e.key === 'Escape' && notes.escape()) { e.preventDefault(); return; }
    if (e.key === 'F3') { e.preventDefault(); if (!find.isOpen()) find.open(); else if (e.shiftKey) find.prev(); else find.next(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest?.('input, textarea, select')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(current - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); goTo(current + 1); }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomIn(); }
    else if (e.key === '-') { e.preventDefault(); zoomOut(); }
    else if ((e.key === 'f' || e.key === 'F') && canFullscreen) { e.preventDefault(); toggleFullscreen(); }
    else if (e.key === 'Escape' && find.isOpen() && !document.fullscreenElement) { e.preventDefault(); find.close(); }
  }

  // Khung đọc đổi chiều ngang (xoay máy, mở/đóng cột bên, toàn màn hình) -> tính lại "vừa khổ"
  let resizeTimer = null;
  let lastWidth = 0;
  const ro = new ResizeObserver(() => {
    if (viewer.clientWidth === lastWidth) return;
    lastWidth = viewer.clientWidth;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (pdf && pageEls.length && zoomMode !== 'manual') setScale(computeScale(), zoomMode);
    }, 150);
  });
  ro.observe(viewer);

  // ---------- Cột bên ----------
  const readerEl = $('.reader');
  const isNarrow = () => window.innerWidth < 900;
  function toggleSide(open = readerEl.classList.contains('side-closed')) {
    readerEl.classList.toggle('side-closed', !open);
    root.querySelectorAll('[data-act=side]').forEach((b) => b.setAttribute('aria-expanded', String(open)));
    localStorage.setItem(SIDE_KEY, open ? '1' : '0');
    if (open) sidebar?.reveal();
  }

  // ---------- Ghi nhận trang đã xem (P5) ----------
  // Mỗi giây: trang nào đang hiện rõ trên màn hình (≥ nửa trang, hoặc ≥ nửa màn hình
  // khi phóng to) thì cộng 1 giây; đủ SEEN_SECONDS giây liên tục thì đánh dấu đã xem.
  const dwell = new Map();
  function trackVisiblePages() {
    if (!pdf || !pageEls.length || document.visibilityState !== 'visible' || !progress.getSettings().autoTrack) return;
    const top = viewer.scrollTop;
    const bottom = top + viewer.clientHeight;
    const visible = new Set();
    for (let n = Math.max(1, current - 3); n <= Math.min(total, current + 3); n++) {
      const el = pageEls[n - 1];
      if (!el.classList.contains('ready')) continue; // trang chưa vẽ xong (hoặc lỗi) thì không tính là đã xem
      const shown = Math.min(bottom, el.offsetTop + el.offsetHeight) - Math.max(top, el.offsetTop);
      if (shown >= Math.min(el.offsetHeight, viewer.clientHeight) * 0.5) visible.add(n);
    }
    for (const n of [...dwell.keys()]) if (!visible.has(n)) dwell.delete(n);
    for (const n of visible) {
      const t = (dwell.get(n) ?? 0) + 1;
      dwell.set(n, t);
      if (t === SEEN_SECONDS) progress.markSeen(doc.id, n);
    }
  }

  let lastSuggest = false;
  let warnedSave = false;
  function onProgressChange() {
    if (!panel) return;
    notes.draw();
    notes.renderList();
    const p = panel.renderStats();
    $('#posBar').style.width = `${p.percent}%`;
    $('#mPct').textContent = `${p.percent}%`;
    root.querySelectorAll('[data-act=finish]').forEach((btn) => {
      const short = btn.closest('.rbottom');
      btn.setAttribute('aria-pressed', String(p.finished));
      btn.textContent = p.finished ? (short ? 'Đã xong ✓' : 'Đã đọc xong ✓') : short ? '✓ Xong' : '✓ Đã đọc xong';
      btn.title = p.finished ? 'Bấm để bỏ đánh dấu đã đọc xong' : 'Đánh dấu tài liệu này đã đọc xong';
      btn.classList.toggle('suggest', p.suggestDone);
    });
    if (progress.saveError() && !warnedSave) {
      warnedSave = true;
      toast('Không lưu được tiến độ vào trình duyệt (bộ nhớ có thể đã đầy). Hãy về Thư viện và xuất file sao lưu.', 8000);
    }
    if (p.suggestDone && !lastSuggest) toast(`Bạn đã xem ${p.percent}% số trang. Bấm “✓ Đã đọc xong” nếu đã đọc hết.`);
    lastSuggest = p.suggestDone;
  }

  // ---------- Bảng tiến độ ----------
  const isNarrowPanel = () => window.innerWidth < 1200;
  function togglePanel(open = readerEl.classList.contains('panel-closed')) {
    readerEl.classList.toggle('panel-closed', !open);
    root.querySelectorAll('[data-act=panel]').forEach((b) => b.setAttribute('aria-expanded', String(open)));
    localStorage.setItem(PANEL_KEY, open ? '1' : '0');
  }

  // ---------- Điện thoại ----------
  const isTouch = () => matchMedia('(pointer: coarse)').matches;
  function askPage() {
    if (!pageEls.length) return;
    const v = prompt(`Đến trang số (1–${total}):`, String(current));
    const n = parseInt(v ?? '', 10);
    if (Number.isFinite(n)) goTo(n);
  }

  // Chụm 2 ngón để phóng to/thu nhỏ: trong lúc chụm chỉ phóng ảnh (nhanh),
  // thả tay ra mới vẽ lại trang ở tỉ lệ mới, giữ nguyên điểm giữa 2 ngón.
  // Thu nhỏ về gần cỡ vừa màn hình thì tự khớp lại "vừa khổ".
  let pinch = null;
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  function onTouchStart(e) {
    if (e.touches.length !== 2 || !pdf) return;
    const r = viewer.getBoundingClientRect();
    const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left;
    const my = (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top;
    pinch = { d0: dist(e.touches), ratio: 1, mx, my, cx: viewer.scrollLeft + mx, cy: viewer.scrollTop + my };
    pagesEl.style.transformOrigin = `${pinch.cx}px ${pinch.cy}px`;
  }
  function onTouchMove(e) {
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault();
    pinch.ratio = Math.min(4 / scale, Math.max(0.25 / scale, dist(e.touches) / pinch.d0));
    pagesEl.style.transform = `scale(${pinch.ratio})`;
  }
  function onTouchEnd(e) {
    if (!pinch || e.touches.length >= 2) return;
    const { ratio, mx, my, cx, cy } = pinch;
    pinch = null;
    pagesEl.style.transform = '';
    if (Math.abs(ratio - 1) < 0.03) return;
    const old = scale;
    const target = Math.min(4, Math.max(0.25, old * ratio));
    // Thu nhỏ về gần cỡ "vừa khổ" (hoặc nhỏ hơn) thì khớp đúng vừa khổ — điện thoại không có nút "Vừa khổ"
    if (target <= fitScale() * 1.08) { setScale(fitScale(), 'fit'); return; }
    zoomMode = 'manual';
    scale = target;
    applyLayout();
    const k = scale / old;
    viewer.scrollLeft = cx * k - mx;
    viewer.scrollTop = cy * k - my;
  }

  const onOffline = () => toast('Mất kết nối mạng. Tài liệu đang mở vẫn đọc tiếp được, tiến độ vẫn lưu trên máy.', 6000);
  const onOnline = () => toast('Đã có mạng trở lại.');

  // ---------- Thông báo ngắn ----------
  let toastTimer = null;
  function toast(text, ms = 4000) {
    const t = $('#toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, ms);
  }

  // ---------- Toàn màn hình ----------
  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else readerEl.requestFullscreen?.().catch(() => toast('Trình duyệt này không cho phép toàn màn hình. Trên máy tính có thể bấm F11.'));
  }
  function onFullscreenChange() {
    const on = document.fullscreenElement === readerEl;
    const btn = $('[data-act=fs]');
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Thoát toàn màn hình' : 'Toàn màn hình');
    btn.title = on ? 'Thoát toàn màn hình (F hoặc Esc)' : 'Toàn màn hình (F)';
  }

  // Chép chữ từ trang dùng font cũ TCVN3 → đổi sang chữ Unicode chuẩn
  function onCopy(e) {
    const selection = document.getSelection();
    const text = selection?.toString();
    if (!text) return;
    const pageEl = (selection.anchorNode?.nodeType === 1 ? selection.anchorNode : selection.anchorNode?.parentElement)?.closest?.('.page');
    if (!pageEl || !find.isTcvn3(Number(pageEl.dataset.page))) return;
    e.clipboardData?.setData('text/plain', fromTcvn3(text).normalize('NFC'));
    e.preventDefault();
  }

  root.addEventListener('click', onClick);
  pagesEl.addEventListener('copy', onCopy);
  pgInput.addEventListener('keydown', onPageInput);
  pgInput.addEventListener('blur', () => { pgInput.value = current; });
  pgInput.addEventListener('focus', () => pgInput.select());
  viewer.addEventListener('scroll', onScroll, { passive: true });
  viewer.addEventListener('touchstart', onTouchStart, { passive: true });
  viewer.addEventListener('touchmove', onTouchMove, { passive: false });
  viewer.addEventListener('touchend', onTouchEnd);
  viewer.addEventListener('touchcancel', onTouchEnd);
  window.addEventListener('offline', onOffline);
  window.addEventListener('online', onOnline);
  document.addEventListener('keydown', onKey);
  document.addEventListener('fullscreenchange', onFullscreenChange);

  function cleanupPdf() {
    clearInterval(trackTimer);
    unsubscribe?.();
    unsubscribe = null;
    panel = null;
    $('#panel').innerHTML = '';
    sidebar?.destroy();
    sidebar = null;
    $('#side').innerHTML = '';
    abort?.abort();
    observer?.disconnect();
    for (const n of [...rendered.keys()]) unrender(n);
    loadingTask?.destroy();
    loadingTask = null;
    textCache.clear();
    pdf = null;
    pageEls = [];
    pagesEl.innerHTML = '';
  }

  load();
  const unmountSyncAlert = mountSyncAlert($('#syncAlert'));

  return function destroy() {
    destroyed = true;
    unmountSyncAlert();
    panel?.destroy();
    find.destroy();
    notes.destroy();
    clearTimeout(urlTimer);
    clearTimeout(resizeTimer);
    clearTimeout(toastTimer);
    cancelAnimationFrame(scrollRaf);
    root.removeEventListener('click', onClick);
    window.removeEventListener('offline', onOffline);
    window.removeEventListener('online', onOnline);
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('fullscreenchange', onFullscreenChange);
    ro.disconnect();
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    cleanupPdf();
  };
}
