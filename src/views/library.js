// Màn hình Thư viện (P2): thanh trên, cột lọc (chưa hoạt động — làm ở P3),
// dải "Tiếp tục đọc", bảng tài liệu.

import { esc, timeAgo } from '../util.js';
import { getProgress, recentlyRead, summary, STATUS, IS_DEMO } from '../progress.js';

const docHref = (doc) => `#/doc/${encodeURIComponent(doc.id)}`;

function progressBar(percent, cls = '') {
  return `<div class="bar ${cls}" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100" aria-label="Tiến độ ${percent}%"><div style="width:${percent}%"></div></div>`;
}

const statusBadge = (status) => `<span class="badge badge-${status}">${STATUS[status]}</span>`;

function header(sum) {
  return `
  <header class="topbar">
    <a class="brand" href="#/"><span class="logo" aria-hidden="true">TC</span><span>Đọc TCVN</span></a>
    <label class="search">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-4-4"></path></svg>
      <input type="search" id="q" aria-label="Tìm tài liệu" placeholder="Tìm theo số hiệu, năm, tên… (gõ không dấu cũng được: “coc khoan nhoi”, “4453”)" />
      <kbd>/</kbd>
    </label>
    <div class="overview">
      <b class="c-done">${sum.done}</b>/${sum.total} đã đọc xong · <b class="c-reading">${sum.reading}</b> đang đọc
    </div>
  </header>`;
}

function filterGroup(title, name, type, items) {
  const rows = items
    .map(
      (it, i) => `<label><input type="${type}" name="${name}" value="${esc(it.id)}"${it.checked ? ' checked' : ''} />
        ${esc(it.name)} <span class="count">${it.count}</span></label>`,
    )
    .join('');
  return `<fieldset class="fgroup"><legend>${title}</legend>${rows}</fieldset>`;
}

function sidebar(cat, sum) {
  const count = (key, val) => cat.taiLieu.filter((d) => d[key] === val).length;
  const years = [
    { id: 'lt2010', name: 'Trước 2010', test: (y) => y < 2010 },
    { id: '2010s', name: '2010–2019', test: (y) => y >= 2010 && y <= 2019 },
    { id: 'ge2020', name: '2020 – nay', test: (y) => y >= 2020 },
  ];
  return `
  <aside class="filters" aria-label="Bộ lọc">
    <div class="filters-head"><h2>Bộ lọc</h2><button type="button" class="linkbtn">Xoá lọc</button></div>
    ${filterGroup('Trạng thái đọc', 'st', 'radio', [
      { id: 'all', name: 'Tất cả', count: sum.total, checked: true },
      { id: 'reading', name: 'Đang đọc', count: sum.reading },
      { id: 'unread', name: 'Chưa đọc', count: sum.unread },
      { id: 'done', name: 'Đã đọc xong', count: sum.done },
    ])}
    ${filterGroup('Loại văn bản', 'loai', 'checkbox', cat.loai.map((l) => ({ id: l.id, name: l.id === 'NĐ' ? 'Nghị định' : l.id, count: count('loai', l.id) })))}
    ${filterGroup('Lĩnh vực', 'nhom', 'checkbox', cat.nhom.map((g) => ({ ...g, count: count('nhom', g.id) })))}
    <fieldset class="fgroup"><legend>Năm ban hành</legend>
      <div class="chips">${years
        .map((y) => `<button type="button" class="chip" data-year="${y.id}">${y.name} <span class="count">${cat.taiLieu.filter((d) => y.test(d.nam)).length}</span></button>`)
        .join('')}</div>
    </fieldset>
    <p class="hint">Bộ lọc và ô tìm sẽ hoạt động ở phần P3.</p>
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
        <span>Trang ${p.currentPage}/${doc.soTrang} · ${p.percent}% · ${timeAgo(p.lastRead)}</span>
        <a class="btn" href="${docHref(doc)}" aria-label="Tiếp tục đọc ${esc(doc.soHieu)}">Tiếp tục</a>
      </div>
    </article>`,
    )
    .join('');
  return `<section class="continue"><h2>Tiếp tục đọc</h2><div class="cards">${cards}</div></section>`;
}

function table(docs) {
  const rows = docs
    .map((doc) => {
      const p = getProgress(doc);
      return `
      <tr data-href="${docHref(doc)}">
        <td class="num">${esc(doc.stt)}</td>
        <th scope="row"><a href="${docHref(doc)}">${esc(doc.soHieu)}</a></th>
        <td>${esc(doc.ten)}</td>
        <td>${esc(doc.nhomTen)}</td>
        <td class="num">${doc.nam ?? '—'}</td>
        <td class="num">${doc.soTrang}</td>
        <td>${progressBar(p.percent, 'thin')}<div class="pct">${p.percent}%</div></td>
        <td>${statusBadge(p.status)}</td>
      </tr>`;
    })
    .join('');
  return `
  <section class="all">
    <div class="all-head">
      <h2>Tất cả tài liệu</h2>
      <span class="muted">${docs.length} tài liệu</span>
    </div>
    <div class="table-wrap">
      <table class="t">
        <thead><tr>
          <th scope="col" class="c-stt">#</th><th scope="col" class="c-code">Số hiệu</th><th scope="col">Tên tài liệu</th>
          <th scope="col" class="c-group">Lĩnh vực</th><th scope="col" class="c-year">Năm</th><th scope="col" class="c-pages">Trang</th>
          <th scope="col" class="c-prog">Tiến độ</th><th scope="col" class="c-status">Trạng thái</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p class="muted">Bấm một dòng để mở tài liệu tại trang đang đọc dở (hoặc trang 1 nếu chưa đọc).</p>
  </section>`;
}

export function renderLibrary(root, cat) {
  const docs = [...cat.taiLieu].sort((a, b) => a.stt.localeCompare(b.stt));
  const sum = summary(docs);
  root.innerHTML = `
    ${header(sum)}
    ${IS_DEMO ? '<div class="demo-note" role="note">Số liệu tiến độ đang là <b>minh hoạ</b>. Tiến độ thật sẽ được ghi tự động khi làm xong phần P5.</div>' : ''}
    <div class="layout">
      ${sidebar(cat, sum)}
      <main class="main">
        ${continueStrip(docs)}
        ${table(docs)}
      </main>
    </div>`;

  // Bấm vào bất kỳ chỗ nào trên dòng -> mở tài liệu (thẻ <a> trong dòng vẫn dùng được bằng bàn phím).
  root.querySelector('tbody').addEventListener('click', (e) => {
    if (e.target.closest('a')) return;
    const tr = e.target.closest('tr[data-href]');
    if (tr) location.hash = tr.dataset.href;
  });
}
