// Màn hình Thư viện: thanh trên, cột lọc, dải "Tiếp tục đọc", bảng tài liệu.
// P3: tìm tức thì + tô sáng, lọc (trạng thái, loại, lĩnh vực, năm) có đếm số,
// chip bộ lọc, Xoá lọc, sắp xếp, giữ trạng thái trên URL, phím tắt "/".
// P5: tiến độ thật (localStorage) + Xuất/Nhập file sao lưu.

import { esc, timeAgo } from '../util.js';
import { getProgress, recentlyRead, summary, STATUS, exportBackup, importBackup, storageIsPersistent } from '../progress.js';
import { tokenize, matches, highlight } from '../search.js';

const docHref = (doc) => `#/doc/${encodeURIComponent(doc.id)}`;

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

const emptyState = () => ({ q: '', st: 'all', loai: [], nhom: [], nam: [], sort: 'recent' });

function stateFromHash() {
  const qs = location.hash.split('?')[1] ?? '';
  const p = new URLSearchParams(qs);
  const list = (k) => (p.get(k) ? p.get(k).split(',').filter(Boolean) : []);
  const s = emptyState();
  s.q = p.get('q') ?? '';
  if (STATUSES.some((x) => x.id === p.get('st'))) s.st = p.get('st');
  if (SORTS.some((x) => x.id === p.get('sort'))) s.sort = p.get('sort');
  s.loai = list('loai');
  s.nhom = list('nhom');
  s.nam = list('nam').filter((y) => YEARS.some((x) => x.id === y));
  return s;
}

function hashFromState(s) {
  const p = new URLSearchParams();
  if (s.q.trim()) p.set('q', s.q.trim());
  if (s.st !== 'all') p.set('st', s.st);
  if (s.loai.length) p.set('loai', s.loai.join(','));
  if (s.nhom.length) p.set('nhom', s.nhom.join(','));
  if (s.nam.length) p.set('nam', s.nam.join(','));
  if (s.sort !== 'recent') p.set('sort', s.sort);
  const qs = p.toString().replace(/%2C/gi, ','); // giữ dấu phẩy cho link dễ đọc
  return qs ? `#/?${qs}` : '#/';
}

/** Địa chỉ Thư viện gần nhất (kèm bộ lọc) — để nút "← Thư viện" quay về đúng chỗ. */
let lastLibraryHash = '#/';
export const getLibraryHash = () => lastLibraryHash;

const hasFilters = (s) => Boolean(s.q.trim() || s.st !== 'all' || s.loai.length || s.nhom.length || s.nam.length);

// ---------- Lọc, đếm, sắp xếp ----------

/** Lọc theo mọi điều kiện, trừ nhóm điều kiện `skip` (để đếm số cạnh từng mục lọc). */
function applyFilters(items, s, tokens, skip = null) {
  return items.filter(({ doc, p }) => {
    if (skip !== 'q' && !matches(doc, tokens)) return false;
    if (skip !== 'st' && s.st !== 'all' && p.status !== s.st) return false;
    if (skip !== 'loai' && s.loai.length && !s.loai.includes(doc.loai)) return false;
    if (skip !== 'nhom' && s.nhom.length && !s.nhom.includes(doc.nhom)) return false;
    if (skip !== 'nam' && s.nam.length && !YEARS.some((y) => s.nam.includes(y.id) && y.test(doc.nam))) return false;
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
        placeholder="Tìm theo số hiệu, năm, tên… (gõ không dấu cũng được: “coc khoan nhoi”, “4453”)" />
      <kbd title="Phím tắt: bấm / để tìm">/</kbd>
    </label>
    <div class="overview" id="overview"></div>
  </header>`;
}

function optionRow(type, name, id, label) {
  return `<label><input type="${type}" name="${name}" value="${esc(id)}" />
    ${esc(label)} <span class="count" data-count="${esc(name)}:${esc(id)}"></span></label>`;
}

function sidebar(cat) {
  return `
  <aside class="filters" aria-label="Bộ lọc">
    <div class="filters-head"><h2>Bộ lọc</h2><button type="button" class="linkbtn" data-clear>Xoá lọc</button></div>
    <fieldset class="fgroup"><legend>Trạng thái đọc</legend>
      ${STATUSES.map((x) => optionRow('radio', 'st', x.id, x.name)).join('')}</fieldset>
    <fieldset class="fgroup"><legend>Loại văn bản</legend>
      ${cat.loai.map((l) => optionRow('checkbox', 'loai', l.id, typeName(l.id))).join('')}</fieldset>
    <fieldset class="fgroup"><legend>Lĩnh vực</legend>
      ${cat.nhom.map((g) => optionRow('checkbox', 'nhom', g.id, g.name)).join('')}</fieldset>
    <fieldset class="fgroup"><legend>Năm ban hành</legend>
      <div class="chips">${YEARS.map(
        (y) => `<button type="button" class="chip" data-year="${y.id}" aria-pressed="false">${y.name} <span class="count" data-count="nam:${y.id}"></span></button>`,
      ).join('')}</div>
    </fieldset>
    <section class="backup" aria-labelledby="bk-h">
      <h2 id="bk-h">Sao lưu tiến độ</h2>
      <p class="muted">Tiến độ chỉ lưu trên trình duyệt này. Xoá dữ liệu trình duyệt hoặc đổi máy sẽ mất — hãy xuất file sao lưu thỉnh thoảng.</p>
      <div class="bk-actions">
        <button type="button" class="btn ghost" data-backup="export">Xuất file sao lưu</button>
        <button type="button" class="btn ghost" data-backup="import">Nhập file sao lưu</button>
        <input type="file" id="bk-file" accept=".json,application/json" hidden />
      </div>
    </section>
  </aside>`;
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
      <tr data-href="${docHref(doc)}">
        <td class="num">${esc(doc.stt)}</td>
        <th scope="row"><a href="${docHref(doc)}">${highlight(doc.soHieu, tokens, esc)}</a></th>
        <td>${highlight(doc.ten, tokens, esc)}</td>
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
  s.loai.forEach((v) => chip('loai', v, typeName(v)));
  s.nhom.forEach((v) => chip('nhom', v, cat.nhom.find((g) => g.id === v)?.name ?? v));
  s.nam.forEach((v) => chip('nam', v, YEARS.find((y) => y.id === v).name));
  return chips.join('');
}

// ---------- Màn hình ----------

export function renderLibrary(root, cat) {
  const s = stateFromHash();
  const items = cat.taiLieu.map((doc) => ({ doc, p: getProgress(doc) }));
  const sum = summary(cat.taiLieu);

  root.innerHTML = `
    ${header(s)}
    ${storageIsPersistent() ? '' : '<div class="demo-note" role="note">Trình duyệt đang chặn lưu dữ liệu (có thể do chế độ ẩn danh). Tiến độ sẽ <b>mất khi đóng trang</b> — hãy xuất file sao lưu trước khi đóng.</div>'}
    <div class="layout">
      ${sidebar(cat)}
      <main class="main">
        ${continueStrip(cat.taiLieu)}
        <section class="all">
          <div class="all-head">
            <h2>Tất cả tài liệu</h2>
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
            <button type="button" class="btn" data-clear>Xoá lọc</button>
          </div>
          <p class="muted">Bấm một dòng để mở tài liệu tại trang đang đọc dở (hoặc trang 1 nếu chưa đọc).</p>
        </section>
      </main>
    </div>`;

  const $ = (sel) => root.querySelector(sel);
  const input = $('#q');
  const tbody = $('tbody');

  function update({ pushUrl = true } = {}) {
    const tokens = tokenize(s.q);

    // Kết quả
    const shown = sortItems(applyFilters(items, s, tokens), s.sort);
    tbody.innerHTML = rowsHtml(shown, tokens);
    $('#results').hidden = shown.length === 0;
    $('#empty').hidden = shown.length !== 0;
    $('#shown').textContent = `Hiển thị ${shown.length} / ${items.length}`;
    $('#fchips').innerHTML = chipsHtml(s, cat);
    $('#overview').innerHTML = `<b class="c-done">${sum.done}</b>/${sum.total} đã đọc xong · <b class="c-reading">${sum.reading}</b> đang đọc`;
    const strip = $('#continue');
    if (strip) strip.hidden = hasFilters(s);

    // Đồng bộ ô chọn + số đếm (đếm theo các bộ lọc khác đang bật)
    const base = {
      st: applyFilters(items, s, tokens, 'st'),
      loai: applyFilters(items, s, tokens, 'loai'),
      nhom: applyFilters(items, s, tokens, 'nhom'),
      nam: applyFilters(items, s, tokens, 'nam'),
    };
    root.querySelectorAll('[data-count]').forEach((el) => {
      const [key, id] = el.dataset.count.split(/:(.*)/s);
      const list = base[key];
      let n;
      if (key === 'st') n = id === 'all' ? list.length : list.filter((x) => x.p.status === id).length;
      else if (key === 'nam') n = list.filter((x) => YEARS.find((y) => y.id === id).test(x.doc.nam)).length;
      else n = list.filter((x) => x.doc[key] === id).length;
      el.textContent = n;
    });
    root.querySelectorAll('.filters input[name=st], .filters input[name=loai], .filters input[name=nhom]').forEach((el) => {
      el.checked = el.name === 'st' ? s.st === el.value : s[el.name].includes(el.value);
    });
    root.querySelectorAll('[data-year]').forEach((el) => el.setAttribute('aria-pressed', String(s.nam.includes(el.dataset.year))));
    $('#sort').value = s.sort;

    // Ghi trạng thái lên URL (không tạo thêm bước "Quay lại" trong trình duyệt)
    lastLibraryHash = hashFromState(s);
    if (pushUrl && location.hash !== lastLibraryHash) history.replaceState(null, '', lastLibraryHash);
  }

  const toggle = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const clearAll = () => {
    Object.assign(s, { ...emptyState(), sort: s.sort });
    input.value = '';
    update();
  };

  input.addEventListener('input', () => { s.q = input.value; update(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && input.value) { e.preventDefault(); input.value = ''; s.q = ''; update(); }
  });
  $('.filters').addEventListener('change', (e) => {
    const el = e.target;
    if (!['st', 'loai', 'nhom'].includes(el.name)) return;
    if (el.name === 'st') s.st = el.value;
    else if (el.name === 'loai' || el.name === 'nhom') s[el.name] = toggle(s[el.name], el.value);
    update();
  });
  $('#sort').addEventListener('change', (e) => { s.sort = e.target.value; update(); });
  root.addEventListener('click', (e) => {
    const yearBtn = e.target.closest('[data-year]');
    if (yearBtn) { s.nam = toggle(s.nam, yearBtn.dataset.year); update(); return; }
    if (e.target.closest('[data-clear]')) { clearAll(); input.focus(); return; }
    const rm = e.target.closest('[data-remove]');
    if (rm) {
      const { remove: key, val } = rm.dataset;
      if (key === 'q') { s.q = ''; input.value = ''; }
      else if (key === 'st') s.st = 'all';
      else s[key] = s[key].filter((x) => x !== val);
      update();
      input.focus();
    }
  });

  // ---------- Sao lưu (F-34) ----------
  const fileInput = $('#bk-file');
  root.querySelector('.backup').addEventListener('click', (e) => {
    const act = e.target.closest('[data-backup]')?.dataset.backup;
    if (act === 'export') {
      const blob = new Blob([exportBackup()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `tien-do-doc-tcvn-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } else if (act === 'import') fileInput.click();
  });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    try {
      const { docs } = importBackup(await file.text());
      alert(`Đã nhập tiến độ của ${docs} tài liệu từ "${file.name}".\nTiến độ trong file được gộp với tiến độ đang có, không mất gì.`);
      renderLibrary(root, cat);
    } catch (err) {
      alert(`Không nhập được file sao lưu: ${err.message}`);
    }
  });

  // Bấm vào bất kỳ chỗ nào trên dòng -> mở tài liệu (thẻ <a> trong dòng vẫn dùng được bằng bàn phím).
  tbody.addEventListener('click', (e) => {
    if (e.target.closest('a')) return;
    const tr = e.target.closest('tr[data-href]');
    if (tr) location.hash = tr.dataset.href;
  });

  update({ pushUrl: false });
}

// Phím tắt "/" -> nhảy vào ô tìm (khi đang không gõ trong ô nhập khác).
document.addEventListener('keydown', (e) => {
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target;
  if (t.closest?.('input, textarea, select, [contenteditable="true"]')) return;
  const q = document.getElementById('q');
  if (q) { e.preventDefault(); q.focus(); q.select(); }
});
