// Bảng "Tiến độ của bạn" bên phải Trình đọc (P5):
// % đã xem, trạng thái, lần đọc cuối, gợi ý "Đã đọc xong", bản đồ trang, dấu trang,
// ghi chú / tô sáng (V02-P6, danh sách do reader-notes.js vẽ), công tắc tự ghi nhận, đặt lại tiến độ.

import { esc, timeAgo } from '../util.js';
import * as progress from '../progress.js';
import { driveViewUrl } from '../drive.js';
import * as offline from '../offline.js';
import * as sync from '../sync.js';
import { toggleOffline, mb } from './offline-ui.js';
import { validitySections } from '../validity.js';

const dateTime = (iso) =>
  iso ? `${timeAgo(iso)} ${new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}` : 'chưa đọc';

/**
 * @param {HTMLElement} el
 * @param {{doc:object, cat:object, total:number, getCurrent:()=>number, goTo:(n:number)=>void, onPick?:()=>void,
 *   onNotesClick?:(e:MouseEvent)=>boolean, onExport?:()=>void, toast?:(t:string, ms?:number)=>void}} opt
 */
export function createPanel(el, { doc, cat, total, getCurrent, goTo, onPick, onNotesClick, onExport, toast }) {
  el.innerHTML = `
    <section class="psec" aria-labelledby="p-h">
      <h2 id="p-h">Tiến độ của bạn</h2>
      <div class="pbig"><span id="p-pct">0%</span><span class="muted" id="p-count"></span></div>
      <p class="muted" id="p-meta"></p>
      <div class="suggest" id="p-suggest" hidden>
        <p>Bạn đã xem gần hết tài liệu.</p>
        <button type="button" class="btn" data-pact="finish">✓ Đánh dấu đã đọc xong</button>
      </div>
    </section>
    ${validitySections(doc, cat)}
    <section class="psec" aria-labelledby="map-h">
      <h3 id="map-h" class="plabel">Bản đồ trang</h3>
      <div class="pmap" id="p-map" role="group" aria-label="Bản đồ trang — bấm để nhảy tới trang">${Array.from(
        { length: total },
        (_, i) => `<button type="button" class="cell" data-page="${i + 1}" title="Trang ${i + 1}" aria-label="Trang ${i + 1}"></button>`,
      ).join('')}</div>
      <div class="plegend"><span><i class="cell seen"></i> đã xem</span><span><i class="cell cur"></i> đang ở</span><span><i class="cell"></i> chưa</span></div>
    </section>
    <section class="psec" aria-labelledby="bm-h">
      <div class="prow"><h3 id="bm-h" class="plabel">Dấu trang (<span id="bm-n">0</span>)</h3>
        <button type="button" class="linkbtn" data-pact="bm-new">+ Thêm</button></div>
      <form class="bmform" id="bm-form" hidden>
        <label class="muted" for="bm-label">Nhãn cho trang <b id="bm-page"></b></label>
        <input id="bm-label" maxlength="80" autocomplete="off" />
        <div class="sactions"><button type="submit" class="btn">Lưu</button><button type="button" class="btn ghost" data-pact="bm-cancel">Huỷ</button></div>
      </form>
      <div class="bmlist" id="bm-list"></div>
    </section>
    <section class="psec" aria-labelledby="nt-h">
      <div class="prow"><h3 id="nt-h" class="plabel">Ghi chú (<span id="nt-n">0</span>)</h3>
        <button type="button" class="linkbtn" data-pact="nt-export" title="Tải file .txt gồm các đoạn tô sáng và ghi chú (để dán vào báo cáo)">Xuất văn bản</button></div>
      <div class="ntlist" id="nt-list"></div>
      <a class="linkbtn nb-all" href="#/ghi-chu">Ghi chú của mọi tài liệu →</a>
    </section>
    ${offline.supported() ? `<section class="psec" aria-labelledby="off-h">
      <h3 id="off-h" class="plabel">Đọc offline</h3>
      <div id="off-box" aria-live="polite"></div>
    </section>` : ''}
    <section class="psec pfoot">
      <label class="pcheck"><input type="checkbox" id="p-auto" /> Tự động ghi nhận trang đã xem</label>
      <p class="muted">Trang hiện trên màn hình từ 5 giây trở lên được tính là đã xem.</p>
      <p class="muted">${sync.info().enabled ? 'Tiến độ lưu trên máy này và tự đồng bộ qua Google Drive của bạn.' : 'Tiến độ lưu trên trình duyệt này — nhớ xuất file sao lưu ở Thư viện.'}</p>
      ${doc.driveId ? `<a class="linkbtn drive-link" href="${driveViewUrl(doc.driveId)}" target="_blank" rel="noopener">Mở file trên Google Drive ↗</a>` : ''}
      <button type="button" class="linkbtn danger" data-pact="reset">Đặt lại tiến độ tài liệu này</button>
    </section>`;

  const $ = (s) => el.querySelector(s);
  const cells = [...el.querySelectorAll('#p-map .cell')];
  let lastCur = 0;

  function renderStats() {
    const p = progress.getProgress(doc);
    $('#p-pct').textContent = `${p.percent}%`;
    $('#p-count').textContent = `${p.seenCount}/${p.total} trang đã xem`;
    $('#p-meta').innerHTML = `Đọc lần cuối: ${esc(dateTime(p.lastRead))} · Trạng thái: <b class="st-${p.status}">${progress.STATUS[p.status]}</b>`;
    $('#p-suggest').hidden = !p.suggestDone;
    const seen = progress.seenPages(doc.id);
    cells.forEach((c, i) => c.classList.toggle('seen', seen.has(i + 1)));
    setCurrent(getCurrent());
    return p;
  }

  function setCurrent(n) {
    cells[lastCur - 1]?.classList.remove('cur');
    cells[lastCur - 1]?.removeAttribute('aria-current');
    cells[n - 1]?.classList.add('cur');
    cells[n - 1]?.setAttribute('aria-current', 'page');
    lastCur = n;
  }

  function renderBookmarks() {
    const { bookmarks } = progress.getProgress(doc);
    $('#bm-n').textContent = bookmarks.length;
    $('#bm-list').innerHTML = bookmarks.length
      ? bookmarks
          .map(
            (b) => `<div class="bm"><button type="button" class="bmgo" data-go="${b.page}"><b>${b.page}</b><span>${esc(b.label || `Trang ${b.page}`)}</span></button>
              <button type="button" class="bmdel" data-del="${b.page}" aria-label="Xoá dấu trang ${b.page}" title="Xoá">✕</button></div>`,
          )
          .join('')
      : '<p class="muted">Chưa có dấu trang. Bấm “+ Thêm” để đánh dấu trang đang đọc.</p>';
  }

  function openBookmarkForm() {
    const n = getCurrent();
    const existing = progress.getProgress(doc).bookmarks.find((b) => b.page === n);
    $('#bm-page').textContent = n;
    $('#bm-label').value = existing?.label ?? '';
    $('#bm-label').placeholder = `vd: Bảng 8 – cường độ bê tông`;
    $('#bm-form').hidden = false;
    $('#bm-label').focus();
  }

  el.addEventListener('click', (e) => {
    if (onNotesClick?.(e)) return;
    const cell = e.target.closest('.cell[data-page]');
    if (cell) { goTo(Number(cell.dataset.page)); onPick?.(); return; }
    const go = e.target.closest('[data-go]');
    if (go) { goTo(Number(go.dataset.go)); onPick?.(); return; }
    const del = e.target.closest('[data-del]');
    if (del) { progress.removeBookmark(doc.id, Number(del.dataset.del)); renderBookmarks(); return; }
    const act = e.target.closest('[data-pact]')?.dataset.pact;
    if (act === 'finish') progress.setFinished(doc.id, true);
    else if (act === 'bm-new') openBookmarkForm();
    else if (act === 'nt-export') onExport?.();
    else if (act === 'off') toggleOffline(doc, toast);
    else if (act === 'bm-cancel') $('#bm-form').hidden = true;
    else if (act === 'reset') {
      if (confirm(`Đặt lại tiến độ của ${doc.soHieu}?\nCác trang đã xem và trạng thái "Đã xong" sẽ bị xoá. Dấu trang và ghi chú được giữ lại.`)) progress.resetDoc(doc.id);
    }
  });

  $('#bm-form').addEventListener('submit', (e) => {
    e.preventDefault();
    progress.addBookmark(doc.id, Number($('#bm-page').textContent), $('#bm-label').value.trim());
    $('#bm-form').hidden = true;
    renderBookmarks();
  });
  $('#bm-label').addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#bm-form').hidden = true; });

  const auto = $('#p-auto');
  auto.checked = progress.getSettings().autoTrack;
  auto.addEventListener('change', () => progress.setSetting('autoTrack', auto.checked));

  renderStats();
  renderBookmarks();

  function renderOffline() {
    const box = $('#off-box');
    if (!box) return;
    const st = offline.status(doc.id);
    const btn = (label, cls = '') => `<button type="button" class="linkbtn${cls}" data-pact="off">${label}</button>`;
    box.innerHTML = {
      none: `<p class="muted">Chưa lưu trong máy này.</p>${btn('⤓ Lưu để đọc offline')}`,
      busy: `<p class="muted">Đang lưu… ${st.pct}%</p>${btn('Huỷ')}`,
      auto: `<p class="muted">Đang tự giữ trong máy (${mb(st.size)} MB) vì vừa mở; sẽ tự bỏ khi mở nhiều tài liệu khác.</p>${btn('⤓ Giữ hẳn để đọc offline')}`,
      saved: `<p class="off-ok">✓ Đã lưu, đọc được khi mất mạng (${mb(st.size)} MB)</p>${btn('Xoá bản offline', ' danger')}`,
    }[st.state];
  }
  renderOffline();
  const offOffline = offline.onChange(({ id }) => { if (!id || id === doc.id) renderOffline(); });

  return { renderStats, renderBookmarks, setCurrent, openBookmarkForm, destroy: offOffline };
}
