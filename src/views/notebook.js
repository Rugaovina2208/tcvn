// Trang "Ghi chú" (V03-P4, W-20…W-22): #/ghi-chu
// Chỉ đọc dữ liệu trong máy nên dùng được khi mất mạng. Sửa / xoá làm trong Trình đọc.

import { esc } from '../util.js';
import * as progress from '../progress.js';
import { tokenize, highlight } from '../search.js';
import { badgeHtml } from '../validity.js';
import { getLibraryHash } from './library.js';
import { setBack } from '../back.js';
import { mountWord } from './word-ui.js';
import { filterText } from '../note-word.js';
import { COLOR_NAMES, KINDS, collect, emptyFilter, filterFromHash, filterItems, groupByDoc, hasFilter, hashFromFilter, itemHref } from '../notebook.js';

const COLORS = progress.NOTE_COLORS;
const PAGE = 200; // số mục hiện mỗi lần, để máy yếu vẫn mượt

/** @returns {() => void} hàm dọn dẹp */
export function renderNotebook(root, cat) {
  document.title = 'Ghi chú — Đọc TCVN';
  const f = filterFromHash(location.hash);
  let all = collect(cat.taiLieu);
  let limit = PAGE;

  root.innerHTML = `
    <main class="nb">
      <div class="nb-top"><a class="nb-back" href="${esc(getLibraryHash())}">← Thư viện</a><h1>Ghi chú của bạn</h1><span class="muted" id="nbCount" aria-live="polite"></span></div>
      <div class="nb-filters" id="nbFilters">
        <label class="search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-4-4"></path></svg>
          <input type="search" id="nbq" value="${esc(f.q)}" autocomplete="off" aria-label="Tìm trong ghi chú" placeholder="Tìm trong ghi chú (không dấu cũng được)" /></label>
        <div class="nb-row" role="group" aria-label="Lọc theo màu" id="nbColors"></div>
        <div class="nb-row" role="group" aria-label="Lọc theo loại">${KINDS.map((k) => `<button type="button" class="chip" data-loai="${k.id}">${k.name} <span class="count"></span></button>`).join('')}</div>
        <div class="nb-row nb-sel">
          <label>Tài liệu <select id="nbDoc"></select></label>
          <label>Lĩnh vực <select id="nbNhom"></select></label>
          <button type="button" class="linkbtn" data-nbclear>Xoá lọc</button>
        </div>
        <details class="nb-names"><summary>Đặt tên cho màu</summary>
          <p class="muted">Ví dụ: Vàng = cần hỏi TVGS. Tên màu chỉ lưu trên máy này và có trong file sao lưu.</p>
          <div class="nb-namegrid">${COLORS.map((c) => `<label><i class="ncol nc-${c}"></i><span>${COLOR_NAMES[c]}</span><input data-cname="${c}" maxlength="40" autocomplete="off" aria-label="Tên cho màu ${COLOR_NAMES[c]}" /></label>`).join('')}</div>
        </details>
      </div>
      <div class="wd" id="nbWord"></div>
      <div id="nbList"></div>
    </main>`;

  const $ = (s) => root.querySelector(s);
  const input = $('#nbq');
  const word = mountWord($('#nbWord'), () => ({ items: filterItems(all, f), filter: filterText(f, cat, progress.getColorNames()), names: progress.getColorNames() }));

  function options(el, first, list, value) {
    el.innerHTML = `<option value="">${first}</option>${list.map(([id, name, n]) => `<option value="${esc(id)}">${esc(name)} (${n})</option>`).join('')}`;
    el.value = value;
  }

  function update() {
    const names = progress.getColorNames();
    const tokens = tokenize(f.q);
    const shown = filterItems(all, f);

    const byColor = filterItems(all, f, 'mau');
    // Giữ nguyên nút đang có (không vẽ lại) để không mất vị trí bàn phím
    if (!$('#nbColors').children.length) $('#nbColors').innerHTML = COLORS.map((c) => `<button type="button" class="chip" data-mau="${c}"><i class="ncol nc-${c}"></i><span class="cn"></span> <span class="count"></span></button>`).join('');
    root.querySelectorAll('[data-mau]').forEach((b) => {
      const c = b.dataset.mau;
      b.querySelector('.cn').textContent = names[c] || COLOR_NAMES[c];
      b.title = `Màu ${COLOR_NAMES[c]}`;
      b.querySelector('.count').textContent = byColor.filter((x) => x.color === c).length;
      b.setAttribute('aria-pressed', String(f.mau.includes(c)));
    });
    const byKind = filterItems(all, f, 'loai');
    root.querySelectorAll('[data-loai]').forEach((b) => {
      b.querySelector('.count').textContent = byKind.filter((x) => x.kind === b.dataset.loai).length;
      b.setAttribute('aria-pressed', String(f.loai.includes(b.dataset.loai)));
    });
    // Mục đang chọn luôn có trong danh sách, kể cả khi còn 0 ghi chú
    const inDoc = filterItems(all, f, 'doc');
    options($('#nbDoc'), 'Tất cả', cat.taiLieu.map((d) => [d.id, d.soHieu, inDoc.filter((x) => x.doc === d).length]).filter(([id, , n]) => n || id === f.doc), f.doc);
    const inNhom = filterItems(all, f, 'nhom');
    options($('#nbNhom'), 'Tất cả', cat.nhom.map((g) => [g.id, g.name, inNhom.filter((x) => x.doc.nhom === g.id).length]).filter(([id, , n]) => n || id === f.nhom), f.nhom);
    $('[data-nbclear]').hidden = !hasFilter(f);
    $('#nbFilters').hidden = !all.length;
    $('#nbCount').textContent = all.length ? (hasFilter(f) ? `${shown.length} / ${all.length} mục` : `${all.length} mục`) : '';

    $('#nbList').innerHTML = !all.length
      ? `<div class="empty"><p><b>Chưa có ghi chú nào.</b> Mở một tài liệu, bôi chữ rồi chọn màu để tô, hoặc bấm ✎ để khoanh vùng. Ghi chú, vùng tô và dấu trang của mọi tài liệu sẽ gom về đây.</p><a class="btn" href="${esc(getLibraryHash())}">Về Thư viện</a></div>`
      : !shown.length
        ? '<div class="empty"><p><b>Không có ghi chú nào khớp.</b> Thử gõ ít chữ hơn, hoặc bỏ bớt bộ lọc.</p><button type="button" class="btn" data-nbclear>Xoá lọc</button></div>'
        : groupByDoc(shown.slice(0, limit)).map(({ doc, items }) => `
          <section class="nb-doc"><h2><a href="#/doc/${encodeURIComponent(doc.id)}">${highlight(doc.soHieu, tokens, esc)}</a> <span>${highlight(doc.ten, tokens, esc)}</span></h2>${badgeHtml(doc)}
            <ul>${items.map((x) => itemHtml(x, tokens, names)).join('')}</ul></section>`).join('')
          + (shown.length > limit ? `<button type="button" class="btn ghost" data-nbmore>Hiện thêm (còn ${shown.length - limit} mục)</button>` : '');

    word.refresh();
    const h = hashFromFilter(f);
    setBack(h, 'Ghi chú');
    if (location.hash !== h) history.replaceState(null, '', h);
  }

  function itemHtml(x, tokens, names) {
    const mark = x.kind === 'dau'
      ? '<span class="nb-bm" title="Dấu trang">🔖</span>'
      : `<i class="ncol nc-${x.color}" title="Màu ${COLOR_NAMES[x.color]}"></i>`;
    const what = x.kind === 'dau' ? 'Dấu trang' : [names[x.color], x.kind === 'khoanh' ? 'Vùng khoanh' : ''].filter(Boolean).join(' · ');
    const aria = `${x.doc.soHieu}, trang ${x.page}, ${x.kind === 'dau' ? 'dấu trang' : `màu ${COLOR_NAMES[x.color]}`}`;
    return `<li><a href="${itemHref(x)}"><span class="nb-pg">Tr. ${x.page}</span>${mark}<span class="nb-body"><span class="sr">${esc(aria)}</span>
      ${what ? `<span class="muted">${esc(what)}</span>` : ''}${x.quote ? `<q>${highlight(x.quote, tokens, esc)}</q>` : ''}${x.text ? `<span class="nb-text">${highlight(x.text, tokens, esc)}</span>` : ''}</span></a></li>`;
  }

  const toggle = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const changed = () => { limit = PAGE; update(); };
  const fillNames = () => {
    const names = progress.getColorNames();
    root.querySelectorAll('[data-cname]').forEach((el) => { if (el !== document.activeElement) el.value = names[el.dataset.cname] ?? ''; });
  };

  const main = $('.nb'); // gắn vào phần của trang này: đổi màn hình là hết, không phải gỡ
  input.addEventListener('input', () => { f.q = input.value; changed(); });
  $('#nbDoc').addEventListener('change', (e) => { f.doc = e.target.value; changed(); });
  $('#nbNhom').addEventListener('change', (e) => { f.nhom = e.target.value; changed(); });
  main.addEventListener('input', (e) => {
    if (e.target.dataset.cname) { progress.setColorName(e.target.dataset.cname, e.target.value); update(); }
  });
  main.addEventListener('click', (e) => {
    const c = e.target.closest('[data-mau]')?.dataset.mau;
    if (c) { f.mau = toggle(f.mau, c); changed(); return; }
    const k = e.target.closest('[data-loai]')?.dataset.loai;
    if (k) { f.loai = toggle(f.loai, k); changed(); return; }
    if (e.target.closest('[data-nbclear]')) { Object.assign(f, emptyFilter()); input.value = ''; changed(); return; }
    if (e.target.closest('[data-nbmore]')) { limit += PAGE; update(); }
  });

  // Vừa nhận ghi chú mới từ máy khác: chỉ vẽ lại danh sách, giữ chữ đang gõ ở ô tìm
  const onSynced = () => { all = collect(cat.taiLieu); update(); };
  window.addEventListener('tcvn:synced', onSynced);

  fillNames();
  update();
  return () => { window.removeEventListener('tcvn:synced', onSynced); word.destroy(); };
}
