// Màn hình Thư viện: thanh trên, cột lọc, dải "Tiếp tục đọc", bảng tài liệu.
// P3: tìm tức thì + tô sáng, lọc (trạng thái, loại, lĩnh vực, năm) có đếm số,
// chip bộ lọc, Xoá lọc, sắp xếp, giữ trạng thái trên URL, phím tắt "/".
// P5: tiến độ thật (localStorage) + Xuất/Nhập file sao lưu.
// P6: bố cục điện thoại (chip lọc nhanh, khung lọc trượt lên, dòng → thẻ), nhắc sao lưu.

import { esc, timeAgo } from '../util.js';
import { getProgress, recentlyRead, summary, STATUS, exportBackup, importBackup, storageIsPersistent, saveError, getSettings, setSetting, noteCount } from '../progress.js';
import { tokenize, matches, highlight } from '../search.js';
import * as sync from '../sync.js';
import { setBack } from '../back.js';
import { mountSync } from './sync-ui.js';
import * as FT from '../fulltext.js';
import * as offline from '../offline.js';
import { VALIDITY, validityKind, badgeHtml } from '../validity.js';
import { offButton, paintButton, toggleOffline, mountOfflineBox } from './offline-ui.js';

const docHref = (doc) => `#/doc/${encodeURIComponent(doc.id)}`;
const MOBILE = '(max-width: 899px)'; // điện thoại + máy tính bảng dựng đứng
const isMobile = () => matchMedia(MOBILE).matches;
const BACKUP_EVERY_DAYS = 14; // nhắc sao lưu nếu lâu hơn
const SNOOZE_DAYS = 7; // "Để sau"
const DAY = 86_400_000;

// ---------- Trạng thái bộ lọc <-> URL ----------

const YEARS = [
  { id: 'lt2010', name: 'Trước 2010', test: (y) => y < 2010 },
  { id: '2010s', name: '2010–2019', test: (y) => y >= 2010 && y <= 2019 },
  { id: 'ge2020', name: '2020 – nay', test: (y) => y >= 2020 },
];
const STATUSES = [
  { id: 'all', name: 'Tất cả' },
  { id: 'reading', name: 'Đang đọc' },
  { id: 'unread', name: 'Chưa đọc' },
  { id: 'done', name: 'Đã đọc xong' },
];
const SORTS = [
  { id: 'recent', name: 'Đọc gần đây' },
  { id: 'stt', name: 'Số thứ tự' },
  { id: 'year', name: 'Năm mới nhất' },
  { id: 'progress', name: '% tiến độ' },
];
const typeName = (id) => (id === 'NĐ' ? 'Nghị định' : id);

const emptyState = () => ({ q: '', inText: false, nt: false, off: false, st: 'all', loai: [], nhom: [], nam: [], hl: [], sort: 'recent' });

function stateFromHash() {
  const qs = location.hash.split('?')[1] ?? '';
  const p = new URLSearchParams(qs);
  const list = (k) => (p.get(k) ? p.get(k).split(',').filter(Boolean) : []);
  const s = emptyState();
  s.q = p.get('q') ?? '';
  s.inText = p.get('in') === '1';
  s.nt = p.get('nt') === '1';
  s.off = p.get('off') === '1';
  if (STATUSES.some((x) => x.id === p.get('st'))) s.st = p.get('st');
  if (SORTS.some((x) => x.id === p.get('sort'))) s.sort = p.get('sort');
  s.loai = list('loai');
  s.nhom = list('nhom');
  s.nam = list('nam').filter((y) => YEARS.some((x) => x.id === y));
  s.hl = list('hl').filter((v) => VALIDITY.some((x) => x.id === v));
  return s;
}

function hashFromState(s) {
  const p = new URLSearchParams();
  if (s.q.trim()) p.set('q', s.q.trim());
  if (s.inText) p.set('in', '1');
  if (s.st !== 'all') p.set('st', s.st);
  if (s.nt) p.set('nt', '1');
  if (s.off) p.set('off', '1');
  if (s.loai.length) p.set('loai', s.loai.join(','));
  if (s.nhom.length) p.set('nhom', s.nhom.join(','));
  if (s.nam.length) p.set('nam', s.nam.join(','));
  if (s.hl.length) p.set('hl', s.hl.join(','));
  if (s.sort !== 'recent') p.set('sort', s.sort);
  const qs = p.toString().replace(/%2C/gi, ','); // giữ dấu phẩy cho link dễ đọc
  return qs ? `#/?${qs}` : '#/';
}

/** Địa chỉ Thư viện gần nhất (kèm bộ lọc) — để nút "← Thư viện" quay về đúng chỗ. */
// Nhớ trong phiên (sessionStorage) để F5 trong Trình đọc rồi quay lại vẫn giữ bộ lọc.
const LIB_HASH_KEY = 'tcvn.ui.libraryHash';
let lastLibraryHash = (() => {
  try { return sessionStorage.getItem(LIB_HASH_KEY) || '#/'; } catch { return '#/'; }
})();
export const getLibraryHash = () => lastLibraryHash;
function rememberLibraryHash(h) {
  lastLibraryHash = h;
  setBack(h, 'Thư viện');
  try { sessionStorage.setItem(LIB_HASH_KEY, h); } catch { /* bỏ qua */ }
}

const hasFilters = (s) => Boolean(s.q.trim() || s.nt || s.off || s.st !== 'all' || s.loai.length || s.nhom.length || s.nam.length || s.hl.length);

// ---------- Lọc, đếm, sắp xếp ----------

/** Lọc theo mọi điều kiện, trừ nhóm điều kiện `skip` (để đếm số cạnh từng mục lọc). */
function applyFilters(items, s, tokens, skip = null) {
  return items.filter(({ doc, p }) => {
    if (skip !== 'q' && !matches(doc, tokens)) return false;
    if (skip !== 'st' && s.st !== 'all' && p.status !== s.st) return false;
    if (skip !== 'nt' && s.nt && !p.notes) return false;
    if (skip !== 'off' && s.off && !offline.isSaved(doc.id)) return false;
    if (skip !== 'loai' && s.loai.length && !s.loai.includes(doc.loai)) return false;
    if (skip !== 'nhom' && s.nhom.length && !s.nhom.includes(doc.nhom)) return false;
    if (skip !== 'nam' && s.nam.length && !YEARS.some((y) => s.nam.includes(y.id) && y.test(doc.nam))) return false;
    if (skip !== 'hl' && s.hl.length && !s.hl.includes(validityKind(doc))) return false;
    return true;
  });
}

function sortItems(items, sort) {
  const bySTT = (a, b) => a.doc.stt.localeCompare(b.doc.stt);
  const cmp = {
    stt: bySTT,
    recent: (a, b) => (b.p.lastRead ?? '').localeCompare(a.p.lastRead ?? '') || bySTT(a, b),
    year: (a, b) => (b.doc.nam ?? 0) - (a.doc.nam ?? 0) || bySTT(a, b),
    progress: (a, b) => b.p.percent - a.p.percent || bySTT(a, b),
  }[sort];
  return [...items].sort(cmp);
}

// ---------- Các mảnh giao diện ----------

function progressBar(percent, cls = '') {
  return `<div class="bar ${cls}" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100" aria-label="Tiến độ ${percent}%"><div style="width:${percent}%"></div></div>`;
}

const statusBadge = (status) => `<span class="badge badge-${status}">${STATUS[status]}</span>`;

function header(s) {
  return `
  <header class="topbar">
    <a class="brand" href="#/"><span class="logo" aria-hidden="true">TC</span><span>Đọc TCVN</span></a>
    <label class="search">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-4-4"></path></svg>
      <input type="search" id="q" value="${esc(s.q)}" autocomplete="off" aria-label="Tìm tài liệu" aria-keyshortcuts="/"
        placeholder="${isMobile() ? 'Tìm số hiệu, tên, năm…' : 'Tìm theo số hiệu, năm, tên… (gõ không dấu cũng được: “coc khoan nhoi”, “4453”)'}" />
      <kbd title="Phím tắt: bấm / để tìm">/</kbd>
    </label>
    <div class="overview" id="overview"></div>
    <a class="nb-link" href="#/ghi-chu">✎ Ghi chú <span class="count" id="nbTotal"></span></a>
    <div class="sync" id="sync"></div>
    <div class="mbar" role="group" aria-label="Lọc nhanh">
      <button type="button" class="chip" data-quick="reading" aria-pressed="false">Đang đọc <span class="count" data-count="st:reading"></span></button>
      <button type="button" class="chip" data-notes aria-pressed="false">✎ Có ghi chú <span class="count" data-count="nt:1"></span></button>
      <button type="button" class="chip" data-offonly aria-pressed="false">✓ Đã lưu offline <span class="count" data-count="off:1"></span></button>
      <button type="button" class="chip" data-sheet="f-nhom" aria-haspopup="dialog">Lĩnh vực<span class="nsel" data-nsel="nhom"></span> ▾</button>
      <button type="button" class="chip" data-sheet="f-loai" aria-haspopup="dialog">Loại<span class="nsel" data-nsel="loai"></span> ▾</button>
      <button type="button" class="chip" data-sheet="f-hl" aria-haspopup="dialog">Hiệu lực<span class="nsel" data-nsel="hl"></span> ▾</button>
      <button type="button" class="chip" data-sheet="f-nam" aria-haspopup="dialog">Năm<span class="nsel" data-nsel="nam"></span> ▾</button>
      <button type="button" class="chip" data-sheet="f-st" aria-haspopup="dialog">Trạng thái ▾</button>
    </div>
  </header>`;
}

function optionRow(type, name, id, label) {
  return `<label><input type="${type}" name="${name}" value="${esc(id)}" />
    ${esc(label)} <span class="count" data-count="${esc(name)}:${esc(id)}"></span></label>`;
}

function sidebar(cat) {
  return `
  <aside class="filters" id="filters" aria-label="Bộ lọc">
    <div class="filters-head"><h2>Bộ lọc</h2><button type="button" class="linkbtn" data-clear>Xoá lọc</button>
      <button type="button" class="ib sheet-x" data-sheet-close aria-label="Đóng bộ lọc">✕</button></div>
    <fieldset class="fgroup" id="f-st"><legend>Trạng thái đọc</legend>
      ${STATUSES.map((x) => optionRow('radio', 'st', x.id, x.name)).join('')}
      <label class="f-nt"><input type="checkbox" name="nt" value="1" /> Có ghi chú <span class="count" data-count="nt:1"></span></label>
      ${offline.supported() ? '<label><input type="checkbox" name="off" value="1" /> Đã lưu offline <span class="count" data-count="off:1"></span></label>' : ''}</fieldset>
    <fieldset class="fgroup" id="f-loai"><legend>Loại văn bản</legend>
      ${cat.loai.map((l) => optionRow('checkbox', 'loai', l.id, typeName(l.id))).join('')}</fieldset>
    <fieldset class="fgroup" id="f-hl"><legend>Tình trạng hiệu lực</legend>
      ${VALIDITY.map((v) => optionRow('checkbox', 'hl', v.id, v.name)).join('')}</fieldset>
    <fieldset class="fgroup" id="f-nhom"><legend>Lĩnh vực</legend>
      ${cat.nhom.map((g) => optionRow('checkbox', 'nhom', g.id, g.name)).join('')}</fieldset>
    <fieldset class="fgroup" id="f-nam"><legend>Năm ban hành</legend>
      <div class="chips">${YEARS.map(
        (y) => `<button type="button" class="chip" data-year="${y.id}" aria-pressed="false">${y.name} <span class="count" data-count="nam:${y.id}"></span></button>`,
      ).join('')}</div>
    </fieldset>
    <section class="backup" aria-labelledby="bk-h">
      <h2 id="bk-h">Sao lưu tiến độ</h2>
      <p class="muted">${sync.info().enabled ? 'Tiến độ và ghi chú đang tự đồng bộ qua Google Drive của bạn. Vẫn nên xuất file sao lưu thỉnh thoảng cho chắc.' : 'Tiến độ chỉ lưu trên trình duyệt này. Xoá dữ liệu trình duyệt hoặc đổi máy sẽ mất — hãy xuất file sao lưu thỉnh thoảng.'}</p>
      <div class="bk-actions">
        <button type="button" class="btn ghost" data-backup="export">Xuất file sao lưu</button>
        <button type="button" class="btn ghost" data-backup="import">Nhập file sao lưu</button>
        <input type="file" id="bk-file" accept=".json,application/json" hidden />
      </div>
      <p class="muted" id="bk-last"></p>
    </section>
    <div class="sheet-foot"><button type="button" class="btn" data-sheet-close id="sheetShow">Xem kết quả</button></div>
  </aside>
  <div class="sheet-backdrop" data-sheet-close hidden></div>`;
}

function continueStrip(docs) {
  const items = recentlyRead(docs);
  if (!items.length) return '';
  const cards = items
    .map(
      ({ doc, p }) => `
    <article class="card">
      <div class="code">${esc(doc.soHieu)}</div>
      <h3>${esc(doc.ten)}</h3>
      ${badgeHtml(doc)}
      ${progressBar(p.percent)}
      <div class="card-foot">
        <span>Trang ${p.currentPage}/${p.total} · ${p.percent}% · ${timeAgo(p.lastRead)}</span>
        <a class="btn" href="${docHref(doc)}?p=${p.currentPage}" aria-label="Tiếp tục đọc ${esc(doc.soHieu)} từ trang ${p.currentPage}">Tiếp tục</a>
      </div>
    </article>`,
    )
    .join('');
  return `<section class="continue" id="continue"><h2>Tiếp tục đọc</h2><div class="cards">${cards}</div></section>`;
}

function rowsHtml(items, tokens) {
  return items
    .map(({ doc, p }) => `
      <tr data-href="${docHref(doc)}" data-id="${esc(doc.id)}">
        <td class="num">${esc(doc.stt)}</td>
        <th scope="row"><a href="${docHref(doc)}">${highlight(doc.soHieu, tokens, esc)}</a>${offButton(doc)}</th>
        <td>${highlight(doc.ten, tokens, esc)}${p.notes ? ` <span class="nbadge" title="${p.notes} ghi chú / vùng tô sáng">✎ ${p.notes}</span>` : ''}${badgeHtml(doc)}</td>
        <td>${highlight(doc.nhomTen, tokens, esc)}</td>
        <td class="num">${highlight(doc.nam ?? '—', tokens, esc)}</td>
        <td class="num">${p.total}</td>
        <td>${progressBar(p.percent, 'thin')}<div class="pct">${p.percent}%</div></td>
        <td>${statusBadge(p.status)}</td>
      </tr>`)
    .join('');
}

function chipsHtml(s, cat) {
  const chips = [];
  const chip = (key, val, label) =>
    chips.push(`<button type="button" class="fchip" data-remove="${key}" data-val="${esc(val)}" aria-label="Bỏ lọc ${esc(label)}">${esc(label)} <span aria-hidden="true">✕</span></button>`);
  if (s.q.trim()) chip('q', '', `“${s.q.trim()}”`);
  if (s.st !== 'all') chip('st', '', STATUSES.find((x) => x.id === s.st).name);
  if (s.nt) chip('nt', '', 'Có ghi chú');
  if (s.off) chip('off', '', 'Đã lưu offline');
  s.loai.forEach((v) => chip('loai', v, typeName(v)));
  s.nhom.forEach((v) => chip('nhom', v, cat.nhom.find((g) => g.id === v)?.name ?? v));
  s.hl.forEach((v) => chip('hl', v, VALIDITY.find((x) => x.id === v).name));
  s.nam.forEach((v) => chip('nam', v, YEARS.find((y) => y.id === v).name));
  return chips.join('');
}

/** Thông báo về nơi lưu tiến độ (F-52): chế độ ẩn danh, lỗi ghi, hoặc nhắc sao lưu. */
function storageNotice(sum) {
  if (!storageIsPersistent())
    return '<div class="demo-note" role="note">Trình duyệt đang chặn lưu dữ liệu (có thể do chế độ ẩn danh). Tiến độ sẽ <b>mất khi đóng trang</b> — hãy xuất file sao lưu trước khi đóng. <button type="button" class="linkbtn" data-backup="export">Xuất file sao lưu</button></div>';
  if (saveError())
    return '<div class="demo-note" role="alert">Không ghi được tiến độ vào trình duyệt (bộ nhớ trình duyệt có thể đã đầy). Hãy xuất file sao lưu ngay. <button type="button" class="linkbtn" data-backup="export">Xuất file sao lưu</button></div>';
  if (sum.done + sum.reading === 0) return '';
  const si = sync.info();
  const now = Date.now();
  // Đang đồng bộ qua Google Drive (và mới khớp gần đây) thì không cần nhắc xuất file
  if (si.enabled && si.lastSyncAt && now - Date.parse(si.lastSyncAt) < BACKUP_EVERY_DAYS * DAY) return '';
  const st = getSettings();
  if (st.backupSnoozeUntil && Date.parse(st.backupSnoozeUntil) > now) return '';
  if (st.lastBackupAt && now - Date.parse(st.lastBackupAt) < BACKUP_EVERY_DAYS * DAY) return '';
  const when = st.lastBackupAt ? `Lần sao lưu gần nhất: ${timeAgo(st.lastBackupAt)}.` : 'Bạn chưa sao lưu lần nào.';
  return `<div class="demo-note backup-note" role="note" id="bk-note">
    <span>Tiến độ đọc chỉ lưu trên trình duyệt này — xoá dữ liệu trình duyệt hoặc đổi máy sẽ mất. ${when}${sync.available() && !si.enabled ? ' Hoặc bấm nút <b>☁ Đồng bộ</b> ở góc trên để lưu vào Google Drive của bạn.' : ''}</span>
    <span class="bk-note-actions"><button type="button" class="btn" data-backup="export">Xuất file sao lưu</button>
    <button type="button" class="linkbtn" data-backup="snooze">Để sau</button></span></div>`;
}

// ---------- Màn hình ----------

/** @returns {() => void} hàm dọn dẹp khi rời màn hình */
export function renderLibrary(root, cat) {
  const ac = new AbortController();
  const on = { signal: ac.signal };
  const s = stateFromHash();
  const items = cat.taiLieu.map((doc) => ({ doc, p: { ...getProgress(doc), notes: noteCount(doc.id) } }));
  const sum = summary(cat.taiLieu);

  root.innerHTML = `
    ${header(s)}
    <div class="demo-note" id="netnote" role="status" hidden></div>
    ${storageNotice(sum)}
    <div class="layout">
      ${sidebar(cat)}
      <main class="main">
        ${continueStrip(cat.taiLieu)}
        <section class="all">
          <div class="all-head">
            <h2>Tất cả tài liệu</h2>
            <label class="ctoggle" title="Tìm chữ bên trong các trang của tài liệu (không chỉ số hiệu, tên)"><input type="checkbox" id="inText" /> Tìm trong nội dung</label>
            <span class="muted" id="shown" aria-live="polite"></span>
            <div class="fchips" id="fchips"></div>
            <label class="sort">Sắp xếp
              <select id="sort">${SORTS.map((x) => `<option value="${x.id}">${x.name}</option>`).join('')}</select>
            </label>
          </div>
          <div class="table-wrap" id="results">
            <table class="t">
              <thead><tr>
                <th scope="col" class="c-stt">#</th><th scope="col" class="c-code">Số hiệu</th><th scope="col">Tên tài liệu</th>
                <th scope="col" class="c-group">Lĩnh vực</th><th scope="col" class="c-year">Năm</th><th scope="col" class="c-pages">Trang</th>
                <th scope="col" class="c-prog">Tiến độ</th><th scope="col" class="c-status">Trạng thái</th>
              </tr></thead>
              <tbody></tbody>
            </table>
          </div>
          <div class="empty" id="empty" hidden>
            <p><b>Không tìm thấy tài liệu nào.</b> Thử gõ ít chữ hơn, hoặc bỏ bớt bộ lọc.</p>
            <div class="empty-acts"><button type="button" class="btn" data-intext hidden>Tìm “<span id="emptyQ"></span>” trong nội dung tài liệu</button>
            <button type="button" class="btn" data-clear>Xoá lọc</button></div>
          </div>
          <div class="ct" id="ct" hidden aria-live="polite"></div>
          <section class="offbox" id="offbox"></section>
          <p class="muted">Bấm một dòng để mở tài liệu tại trang đang đọc dở (hoặc trang 1 nếu chưa đọc).</p>
          <p class="muted foot-note"><a href="#/huong-dan">Hướng dẫn cho người mới</a></p>
          <p class="muted foot-note">${sync.info().enabled ? 'Tiến độ đọc lưu trên trình duyệt này và tự đồng bộ qua Google Drive của bạn.' : 'Tiến độ đọc lưu trên trình duyệt này (không cần đăng nhập).'} <button type="button" class="linkbtn" data-backup="export">Xuất file sao lưu</button> · <button type="button" class="linkbtn" data-backup="import">Nhập</button></p>
        </section>
      </main>
    </div>
    <div class="toast lib-toast" id="libToast" role="status" hidden></div>`;

  const $ = (sel) => root.querySelector(sel);
  const input = $('#q');
  $('#nbTotal').textContent = items.reduce((n, x) => n + x.p.notes + x.p.bookmarks.length, 0) || '';
  const tbody = $('tbody');

  function update({ pushUrl = true } = {}) {
    const tokens = tokenize(s.q);
    // Tìm trong nội dung: số hiệu/tên không cần khớp nữa — chữ trong trang khớp là được
    const ct = s.inText && tokens.length > 0;
    const metaTokens = ct ? [] : tokens;
    let hitsAll = null;
    if (ct && FT.isReady()) hitsAll = FT.searchPages(tokens);
    const inHits = (list) => (hitsAll ? list.filter((x) => hitsAll.has(x.doc.id)) : list);

    // Kết quả
    const shown = ct ? inHits(applyFilters(items, s, metaTokens)) : sortItems(applyFilters(items, s, metaTokens), s.sort);
    if (!ct) { tbody.innerHTML = rowsHtml(shown, tokens); paintRows(); }
    $('#results').hidden = ct || shown.length === 0;
    $('#empty').hidden = ct || shown.length !== 0;
    $('[data-intext]').hidden = s.inText || !tokens.length;
    $('#emptyQ').textContent = s.q.trim();
    $('#inText').checked = s.inText;
    $('#ct').hidden = !ct;
    if (ct) renderContent(tokens, shown, hitsAll);
    else $('#shown').textContent = `Hiển thị ${shown.length} / ${items.length}`;
    $('#fchips').innerHTML = chipsHtml(s, cat);
    $('#overview').innerHTML = `<b class="c-done">${sum.done}</b>/${sum.total} <span class="ov-long">đã đọc </span>xong · <b class="c-reading">${sum.reading}</b> đang đọc`;
    const strip = $('#continue');
    if (strip) strip.hidden = hasFilters(s);

    // Đồng bộ ô chọn + số đếm (đếm theo các bộ lọc khác đang bật)
    const base = {
      st: inHits(applyFilters(items, s, metaTokens, 'st')),
      loai: inHits(applyFilters(items, s, metaTokens, 'loai')),
      nhom: inHits(applyFilters(items, s, metaTokens, 'nhom')),
      nam: inHits(applyFilters(items, s, metaTokens, 'nam')),
      hl: inHits(applyFilters(items, s, metaTokens, 'hl')),
      nt: inHits(applyFilters(items, s, metaTokens, 'nt')),
      off: inHits(applyFilters(items, s, metaTokens, 'off')),
    };
    root.querySelectorAll('[data-count]').forEach((el) => {
      const [key, id] = el.dataset.count.split(/:(.*)/s);
      const list = base[key];
      let n;
      if (key === 'st') n = id === 'all' ? list.length : list.filter((x) => x.p.status === id).length;
      else if (key === 'nam') n = list.filter((x) => YEARS.find((y) => y.id === id).test(x.doc.nam)).length;
      else if (key === 'hl') n = list.filter((x) => validityKind(x.doc) === id).length;
      else if (key === 'nt') n = list.filter((x) => x.p.notes).length;
      else if (key === 'off') n = list.filter((x) => offline.isSaved(x.doc.id)).length;
      else n = list.filter((x) => x.doc[key] === id).length;
      el.textContent = n;
    });
    root.querySelectorAll('.filters input[name=st], .filters input[name=loai], .filters input[name=nhom], .filters input[name=hl]').forEach((el) => {
      el.checked = el.name === 'st' ? s.st === el.value : s[el.name].includes(el.value);
    });
    root.querySelectorAll('.filters input[name=nt]').forEach((el) => { el.checked = s.nt; });
    root.querySelectorAll('.filters input[name=off]').forEach((el) => { el.checked = s.off; });
    root.querySelectorAll('[data-offonly]').forEach((el) => {
      el.setAttribute('aria-pressed', String(s.off));
      el.hidden = !s.off && !items.some((x) => offline.isSaved(x.doc.id));
    });
    root.querySelectorAll('[data-notes]').forEach((el) => {
      el.setAttribute('aria-pressed', String(s.nt));
      el.hidden = !s.nt && !items.some((x) => x.p.notes);
    });
    root.querySelectorAll('[data-year]').forEach((el) => el.setAttribute('aria-pressed', String(s.nam.includes(el.dataset.year))));
    $('#sort').value = s.sort;
    root.querySelectorAll('[data-quick]').forEach((el) => el.setAttribute('aria-pressed', String(s.st === el.dataset.quick)));
    root.querySelectorAll('[data-nsel]').forEach((el) => {
      const n = s[el.dataset.nsel].length;
      el.textContent = n ? ` (${n})` : '';
      el.closest('.chip').setAttribute('aria-pressed', String(n > 0));
    });
    const stChip = root.querySelector('[data-sheet=f-st]');
    stChip.textContent = s.st === 'all' ? 'Trạng thái ▾' : `${STATUSES.find((x) => x.id === s.st).name} ▾`;
    stChip.setAttribute('aria-pressed', String(s.st !== 'all'));
    $('#sheetShow').textContent = `Xem ${shown.length} kết quả`;

    // Ghi trạng thái lên URL (không tạo thêm bước "Quay lại" trong trình duyệt)
    rememberLibraryHash(hashFromState(s));
    if (pushUrl && location.hash !== lastLibraryHash) history.replaceState(null, '', lastLibraryHash);
  }

  // ---------- Đọc offline (V02-P7) ----------
  function paintRows(id = null) {
    tbody.querySelectorAll('[data-off]').forEach((el) => { if (!id || el.dataset.off === id) paintButton(el, cat.byId.get(el.dataset.off)); });
    const net = navigator.onLine !== false;
    tbody.querySelectorAll('tr[data-id]').forEach((tr) => tr.classList.toggle('unavail', !net && !offline.isSaved(tr.dataset.id)));
  }
  function showNet() {
    const el = $('#netnote');
    const lost = navigator.onLine === false;
    el.hidden = !lost;
    if (lost) {
      const t = offline.totals();
      el.innerHTML = `<b>Đang mất mạng.</b> ${t.saved + t.auto ? `Vẫn đọc được ${t.saved + t.auto} tài liệu có dấu ✓; tiến độ và ghi chú lưu trên máy này. <button type="button" class="linkbtn" data-offonly>Chỉ hiện tài liệu đọc được</button>` : 'Chưa có tài liệu nào được lưu trong máy để đọc offline.'}`;
    }
    paintRows();
  }
  window.addEventListener('online', showNet, on);
  window.addEventListener('offline', showNet, on);
  const offChange = offline.onChange(({ id, progress }) => {
    paintRows(id);
    if (!progress) { update({ pushUrl: false }); showNet(); }
  });

  // ---------- Tìm trong nội dung (V02-P3) ----------
  const expanded = new Set();
  const SHOW_HITS = 3;
  let loadMsg = '';
  function renderContent(tokens, shown, hitsAll) {
    const box = $('#ct');
    if (!FT.isReady()) {
      $('#shown').textContent = '';
      box.innerHTML = `<div class="ct-loading" role="status"><span class="spinner" aria-hidden="true"></span>Đang tải dữ liệu tìm kiếm… ${loadMsg}</div>`;
      FT.loadAll((d, t) => { loadMsg = `${d}/${t} tài liệu`; const el = box.querySelector('.ct-loading'); if (el) el.lastChild.textContent = `Đang tải dữ liệu tìm kiếm… ${loadMsg}`; })
        .then(() => { if (!ac.signal.aborted) update({ pushUrl: false }); })
        .catch((e) => { if (!ac.signal.aborted) box.innerHTML = `<div class="demo-note" role="alert">${navigator.onLine === false ? 'Đang mất mạng và máy này chưa tải đủ dữ liệu để tìm trong nội dung. Khi có mạng, tìm trong nội dung một lần là lần sau dùng được cả khi offline.' : `Không tải được dữ liệu tìm kiếm: ${esc(e.message)}`} <button type="button" class="linkbtn" data-ctretry>Thử lại</button></div>`; });
      return;
    }
    const idx = FT.getIndex();
    const withText = Object.values(idx.docs).filter(FT.searchable).length;
    const noText = cat.taiLieu.filter((d) => !FT.searchable(idx.docs[d.id]));
    const ocrDocs = cat.taiLieu.filter((d) => idx.docs[d.id]?.ocrPages?.length);
    const list = shown
      .map((x) => ({ ...x, hits: hitsAll.get(x.doc.id) }))
      .sort((a, b) => b.hits.filter((h) => h.exact).length - a.hits.filter((h) => h.exact).length || b.hits.length - a.hits.length || a.doc.stt.localeCompare(b.doc.stt));
    const nPages = list.reduce((n, x) => n + x.hits.length, 0);
    $('#shown').textContent = list.length ? `${list.length} tài liệu · ${nPages} trang khớp` : '';
    const qs = encodeURIComponent(s.q.trim());
    const note = `<p class="muted ct-note">Tìm trong chữ của ${withText}/${cat.taiLieu.length} tài liệu. ${noText.length ? `<span title="${esc(noText.map((d) => d.soHieu).join(', '))}">${noText.length} tài liệu là bản scan (chưa có lớp chữ)</span> nên chưa tìm được bên trong.` : ''}${ocrDocs.length ? ` <span title="${esc(ocrDocs.map((d) => d.soHieu).join(', '))}">${ocrDocs.length} tài liệu</span> có trang scan đã được máy nhận dạng chữ — kết quả ở các trang đó có thể sai chữ.` : ''} Mỗi từ gõ vào phải có trong cùng một trang.</p>`;
    if (!list.length) {
      box.innerHTML = `<div class="empty"><p><b>Không trang nào có đủ các từ “${esc(s.q.trim())}”.</b> Thử ít từ hơn, hoặc bỏ bớt bộ lọc.</p></div>${note}`;
      return;
    }
    box.innerHTML = list.slice(0, 60).map(({ doc, hits }) => {
      const open = expanded.has(doc.id);
      const exact = hits.filter((h) => h.exact).length;
      return `<article class="ct-doc">
        <div class="ct-head"><a class="ct-code" href="${docHref(doc)}?p=${hits[0].page}&q=${qs}">${esc(doc.soHieu)}</a>
          <span class="ct-name">${esc(doc.ten)}</span>
          <span class="muted">${hits.length} trang khớp${exact && exact < hits.length ? ` (${exact} trang đúng cả cụm)` : ''}</span>${badgeHtml(doc)}</div>
        <ol class="ct-hits">${(open ? hits : hits.slice(0, SHOW_HITS)).map((h) => `<li><a href="${docHref(doc)}?p=${h.page}&q=${qs}"><b class="ct-pg">Tr. ${h.page}</b><span>${FT.isOcrPage(doc.id, h.page) ? '<i class="ocr-tag" title="Trang này là ảnh scan; chữ do máy nhận dạng (OCR) nên có thể sai chữ, sai dấu">chữ nhận dạng, có thể sai</i> ' : ''}${highlight(FT.snippet(doc.id, h.page, tokens), tokens, esc)}</span></a></li>`).join('')}</ol>
        ${hits.length > SHOW_HITS ? `<button type="button" class="linkbtn" data-ctmore="${esc(doc.id)}">${open ? 'Thu gọn' : `Xem thêm ${hits.length - SHOW_HITS} trang`}</button>` : ''}
      </article>`;
    }).join('') + (list.length > 60 ? `<p class="muted">Còn ${list.length - 60} tài liệu nữa — gõ thêm từ để thu hẹp.</p>` : '') + note;
  }

  // ---------- Khung lọc trượt lên (điện thoại) ----------
  const filtersEl = $('#filters');
  const backdrop = $('.sheet-backdrop');
  let sheetOpener = null;
  function openSheet(sectionId) {
    sheetOpener = document.activeElement;
    filtersEl.classList.add('sheet-open');
    filtersEl.setAttribute('role', 'dialog');
    filtersEl.setAttribute('aria-modal', 'true');
    backdrop.hidden = false;
    document.body.classList.add('no-scroll');
    const sec = root.querySelector(`#${sectionId}`);
    filtersEl.scrollTop = sec ? sec.offsetTop - 64 : 0;
    (sec?.querySelector('input, button') ?? filtersEl).focus({ preventScroll: true });
  }
  function closeSheet() {
    if (!filtersEl.classList.contains('sheet-open')) return;
    filtersEl.classList.remove('sheet-open');
    filtersEl.removeAttribute('role');
    filtersEl.removeAttribute('aria-modal');
    backdrop.hidden = true;
    document.body.classList.remove('no-scroll');
    sheetOpener?.focus?.({ preventScroll: true });
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); }, on);
  matchMedia(MOBILE).addEventListener('change', (e) => { if (!e.matches) closeSheet(); }, on);

  const toggle = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const clearAll = () => {
    Object.assign(s, { ...emptyState(), sort: s.sort });
    input.value = '';
    update();
  };

  input.addEventListener('input', () => { s.q = input.value; expanded.clear(); update(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && input.value) { e.preventDefault(); input.value = ''; s.q = ''; update(); }
  });
  $('.filters').addEventListener('change', (e) => {
    const el = e.target;
    if (el.name === 'nt') { s.nt = el.checked; update(); return; }
    if (el.name === 'off') { s.off = el.checked; update(); return; }
    if (!['st', 'loai', 'nhom', 'hl'].includes(el.name)) return;
    if (el.name === 'st') s.st = el.value;
    else s[el.name] = toggle(s[el.name], el.value);
    update();
  });
  $('#sort').addEventListener('change', (e) => { s.sort = e.target.value; update(); });
  $('#inText').addEventListener('change', (e) => { s.inText = e.target.checked; expanded.clear(); update(); });
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-intext]')) { s.inText = true; update(); return; }
    if (e.target.closest('[data-ctretry]')) { update(); return; }
    const more = e.target.closest('[data-ctmore]');
    if (more) { const id = more.dataset.ctmore; expanded.has(id) ? expanded.delete(id) : expanded.add(id); update({ pushUrl: false }); return; }
    const ob = e.target.closest('[data-off]');
    if (ob) { toggleOffline(cat.byId.get(ob.dataset.off), libToast); return; }
    if (e.target.closest('[data-offonly]')) { s.off = !s.off; update(); return; }
    if (e.target.closest('[data-notes]')) { s.nt = !s.nt; update(); return; }
    const quick = e.target.closest('[data-quick]');
    if (quick) { s.st = s.st === quick.dataset.quick ? 'all' : quick.dataset.quick; update(); return; }
    const sheetBtn = e.target.closest('[data-sheet]');
    if (sheetBtn) { openSheet(sheetBtn.dataset.sheet); return; }
    if (e.target.closest('[data-sheet-close]')) { closeSheet(); return; }
    const yearBtn = e.target.closest('[data-year]');
    if (yearBtn) { s.nam = toggle(s.nam, yearBtn.dataset.year); update(); return; }
    if (e.target.closest('[data-clear]')) { clearAll(); if (!isMobile()) input.focus(); return; }
    const rm = e.target.closest('[data-remove]');
    if (rm) {
      const { remove: key, val } = rm.dataset;
      if (key === 'q') { s.q = ''; input.value = ''; }
      else if (key === 'st') s.st = 'all';
      else if (key === 'nt') s.nt = false;
      else if (key === 'off') s.off = false;
      else s[key] = s[key].filter((x) => x !== val);
      update();
      if (!isMobile()) input.focus();
    }
  }, on);

  // ---------- Sao lưu (F-34) ----------
  const fileInput = $('#bk-file');
  root.addEventListener('click', (e) => {
    const act = e.target.closest('[data-backup]')?.dataset.backup;
    if (act === 'snooze') {
      setSetting('backupSnoozeUntil', new Date(Date.now() + SNOOZE_DAYS * DAY).toISOString());
      $('#bk-note')?.remove();
    } else if (act === 'export') {
      const blob = new Blob([exportBackup()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `tien-do-doc-tcvn-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      setSetting('lastBackupAt', new Date().toISOString());
      $('#bk-note')?.remove();
      showLastBackup();
    } else if (act === 'import') fileInput.click();
  }, on);
  function showLastBackup() {
    const t = getSettings().lastBackupAt;
    $('#bk-last').textContent = t ? `Lần xuất gần nhất: ${timeAgo(t)}.` : 'Chưa xuất file sao lưu lần nào.';
  }
  showLastBackup();
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    try {
      const { docs } = importBackup(await file.text());
      alert(`Đã nhập tiến độ của ${docs} tài liệu từ "${file.name}".\nTiến độ trong file được gộp với tiến độ đang có, không mất gì.`);
      window.dispatchEvent(new HashChangeEvent('hashchange')); // vẽ lại Thư viện với tiến độ mới
    } catch (err) {
      alert(`Không nhập được file sao lưu: ${err.message}`);
    }
  });

  // Bấm vào bất kỳ chỗ nào trên dòng -> mở tài liệu (thẻ <a> trong dòng vẫn dùng được bằng bàn phím).
  tbody.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    const tr = e.target.closest('tr[data-href]');
    if (tr) location.hash = tr.dataset.href;
  });

  let toastTimer = null;
  function libToast(text, ms = 4000) {
    const t = $('#libToast');
    if (!t) return;
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, ms);
  }

  update({ pushUrl: false });
  showNet();
  const unmountSync = mountSync($('#sync'));
  const unmountOffBox = mountOfflineBox($('#offbox'), { onlySaved: () => { s.off = true; update(); window.scrollTo({ top: 0 }); } });

  return () => {
    closeSheet();
    ac.abort();
    offChange();
    clearTimeout(toastTimer);
    unmountOffBox();
    unmountSync();
  };
}

// Phím tắt "/" -> nhảy vào ô tìm (khi đang không gõ trong ô nhập khác).
document.addEventListener('keydown', (e) => {
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target;
  if (t.closest?.('input, textarea, select, [contenteditable="true"]')) return;
  const q = document.getElementById('q');
  if (q) { e.preventDefault(); q.focus(); q.select(); }
});
