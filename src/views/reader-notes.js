// Trình đọc: tô sáng + ghi chú (V02-P6, V-30…V-32, V-35).
//  - Bôi chữ trên trang (PDF có lớp chữ) → thanh chọn màu hiện ra → bấm màu để tô.
//  - Nút ✎ "Khoanh vùng": kéo chuột / ngón tay vẽ khung trên trang (dùng được cả bản scan).
//  - Bấm vào vùng đã tô → ô ghi chú: đổi màu, viết ghi chú, xoá.
//  - Danh sách ghi chú trong bảng bên phải: nhảy tới, sửa, xoá, xuất ra file văn bản.
// Vị trí vùng tô lưu theo tỉ lệ trang (0–1) nên đúng ở mọi mức phóng to, mọi máy.

import { esc } from '../util.js';
import * as progress from '../progress.js';
import { fromTcvn3 } from '../pagetext.js';
import { colorLabel } from '../notebook.js';

const COLORS = progress.NOTE_COLORS;
const swatches = (cur) => COLORS.map((c) => `<button type="button" class="nsw nc-${c}" data-color="${c}" aria-label="Màu ${esc(colorLabel(c))}" aria-pressed="${c === cur}" title="${esc(colorLabel(c))}"></button>`).join('');

/**
 * @param {object} o
 * @param {HTMLElement} o.root        khung Trình đọc
 * @param {object} o.doc
 * @param {HTMLElement} o.viewer
 * @param {HTMLElement} o.pagesEl
 * @param {(n:number)=>HTMLElement|undefined} o.pageEl
 * @param {(n:number)=>boolean} o.isTcvn3
 * @param {(text:string, ms?:number)=>void} o.toast
 * @param {()=>void} o.onModeChange   khi bật / tắt chế độ khoanh vùng
 */
export function createNotes(o) {
  const { root, doc, viewer, pagesEl } = o;
  let listEl = null;
  let countEl = null;
  let area = false;
  let drawing = null;
  let editor = null;
  let lastSig = '';
  const narrow = () => window.innerWidth < 700;

  // ---------- Vẽ các vùng tô lên trang ----------
  function draw(force = false) {
    const notes = progress.getNotes(doc.id);
    const sig = JSON.stringify(notes.map((n) => [n.id, n.at]));
    if (sig === lastSig && !force) return;
    lastSig = sig;
    const byPage = new Map();
    for (const n of notes) { if (!byPage.has(n.page)) byPage.set(n.page, []); byPage.get(n.page).push(n); }
    pagesEl.querySelectorAll('.nlayer').forEach((l) => { if (!byPage.has(Number(l.closest('.page').dataset.page))) l.remove(); });
    for (const [page, list] of byPage) {
      const el = o.pageEl(page);
      if (!el) continue;
      let layer = el.querySelector('.nlayer');
      if (!layer) { layer = document.createElement('div'); layer.className = 'nlayer'; layer.setAttribute('aria-hidden', 'true'); el.append(layer); }
      layer.innerHTML = list.map((n) => n.rects.map(([x, y, w, h], i) =>
        `<div class="nrect nc-${n.color}${n.quote ? '' : ' box'}" data-note="${n.id}" style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%">${i === 0 && n.text ? '<span class="ndot" title="Có ghi chú">✎</span>' : ''}</div>`).join('')).join('');
    }
  }

  // ---------- Danh sách ghi chú (bảng bên phải) ----------
  function attachList(list, count) { listEl = list; countEl = count; renderList(); }
  function renderList() {
    if (!listEl) return;
    const notes = progress.getNotes(doc.id);
    countEl.textContent = notes.length;
    listEl.innerHTML = notes.length
      ? notes.map((n) => `<div class="nt" data-nid="${n.id}">
          <button type="button" class="ntgo" data-ngo="${n.id}"><b>${n.page}</b><i class="ncol nc-${n.color}" aria-label="màu ${esc(colorLabel(n.color))}" title="${esc(colorLabel(n.color))}"></i>
            <span>${n.quote ? `<q>${esc(n.quote.length > 140 ? `${n.quote.slice(0, 140)}…` : n.quote)}</q>` : '<em>Vùng khoanh</em>'}${n.text ? `<small>${esc(n.text)}</small>` : ''}</span></button>
          <button type="button" class="bmdel" data-nedit="${n.id}" aria-label="Sửa ghi chú trang ${n.page}" title="Sửa">✎</button>
          <button type="button" class="bmdel" data-ndel="${n.id}" aria-label="Xoá ghi chú trang ${n.page}" title="Xoá">✕</button></div>`).join('')
      : '<p class="muted">Chưa có ghi chú. Bôi chữ trên trang rồi chọn màu để tô, hoặc bấm ✎ để khoanh một vùng (dùng được cả bản scan).</p>';
  }

  function find(id) { return progress.getNotes(doc.id).find((n) => n.id === id); }

  function scrollToNote(n) {
    const el = o.pageEl(n.page);
    if (!el) return;
    const [x, y, w] = n.rects[0];
    viewer.scrollTo({ top: el.offsetTop + y * el.offsetHeight - viewer.clientHeight * 0.3 });
    const cx = el.offsetLeft + (x + w / 2) * el.offsetWidth;
    if (cx < viewer.scrollLeft || cx > viewer.scrollLeft + viewer.clientWidth) viewer.scrollLeft = cx - viewer.clientWidth / 2;
    draw(true);
    el.querySelectorAll(`[data-note="${n.id}"]`).forEach((r) => {
      r.classList.add('flash');
      setTimeout(() => r.classList.remove('flash'), 1600);
    });
  }

  function onListClick(e) {
    const go = e.target.closest('[data-ngo]');
    if (go) { const n = find(go.dataset.ngo); if (n) { o.onPick?.(); scrollToNote(n); } return true; }
    const ed = e.target.closest('[data-nedit]');
    if (ed) { const n = find(ed.dataset.nedit); if (n) { o.onPick?.(); scrollToNote(n); openEditor(n); } return true; }
    const del = e.target.closest('[data-ndel]');
    if (del) { remove(del.dataset.ndel); return true; }
    return false;
  }

  function remove(id) {
    const n = find(id);
    if (!n) return;
    if (n.text && !confirm(`Xoá vùng tô và ghi chú ở trang ${n.page}?`)) return;
    progress.removeNote(doc.id, id);
    if (editor?.id === id) closeEditor(false);
    o.toast('Đã xoá vùng tô.');
  }

  // ---------- Ô ghi chú ----------
  function openEditor(n) {
    closeEditor();
    const box = document.createElement('div');
    box.className = 'nedit';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', `Ghi chú trang ${n.page}`);
    box.innerHTML = `
      <div class="nedit-head"><b>Trang ${n.page}</b>${n.quote ? `<q title="${esc(n.quote)}">${esc(n.quote.length > 80 ? `${n.quote.slice(0, 80)}…` : n.quote)}</q>` : '<span class="muted">Vùng khoanh</span>'}
        <button type="button" class="ib" data-ne="close" aria-label="Đóng">✕</button></div>
      <div class="ncolors" role="group" aria-label="Màu tô">${swatches(n.color)}<span class="muted" data-cn>${esc(progress.getColorNames()[n.color] ?? '')}</span></div>
      <textarea rows="3" maxlength="4000" placeholder="Viết ghi chú (không bắt buộc)…" aria-label="Ghi chú"></textarea>
      <div class="nedit-acts"><button type="button" class="btn" data-ne="save">Lưu</button>
        <button type="button" class="linkbtn danger" data-ne="del">Xoá vùng tô</button></div>`;
    root.querySelector('.reader').append(box);
    const ta = box.querySelector('textarea');
    ta.value = n.text ?? '';
    editor = { id: n.id, box, ta, orig: ta.value };
    place(box, n);
    box.addEventListener('click', (e) => {
      const c = e.target.closest('[data-color]')?.dataset.color;
      if (c) {
        progress.updateNote(doc.id, n.id, { color: c });
        box.querySelectorAll('[data-color]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.color === c)));
        box.querySelector('[data-cn]').textContent = progress.getColorNames()[c] ?? '';
        return;
      }
      const a = e.target.closest('[data-ne]')?.dataset.ne;
      if (a === 'close' || a === 'save') closeEditor(true);
      else if (a === 'del') remove(n.id);
    });
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); closeEditor(true); }
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); closeEditor(true); }
    });
    if (!narrow()) ta.focus({ preventScroll: true });
  }

  function place(box, n) {
    if (narrow()) return; // điện thoại: ô nằm cố định ở cuối màn hình (CSS)
    const el = o.pageEl(n.page);
    const readerRect = root.querySelector('.reader').getBoundingClientRect();
    const pr = el.getBoundingClientRect();
    const [x, y, w, h] = n.rects[n.rects.length - 1];
    const bw = 320, bh = box.offsetHeight || 220;
    let left = pr.left + x * pr.width;
    let top = pr.top + (y + h) * pr.height + 8;
    const vr = viewer.getBoundingClientRect();
    if (top + bh > vr.bottom - 8) top = pr.top + n.rects[0][1] * pr.height - bh - 8;
    left = Math.min(Math.max(vr.left + 8, left), vr.right - bw - 8);
    top = Math.min(Math.max(vr.top + 8, top), vr.bottom - bh - 8);
    box.style.left = `${left - readerRect.left}px`;
    box.style.top = `${top - readerRect.top}px`;
  }

  function closeEditor(saveText = true) {
    if (!editor) return;
    const { id, box, ta, orig } = editor;
    editor = null;
    if (saveText && ta.value.trim() !== orig.trim() && find(id)) progress.updateNote(doc.id, id, { text: ta.value.trim() });
    box.remove();
  }

  // ---------- Bôi chữ → thanh chọn màu ----------
  const tool = document.createElement('div');
  tool.className = 'ntool';
  tool.hidden = true;
  tool.innerHTML = `<span>Tô sáng</span>${swatches('')}`;
  root.querySelector('.reader').append(tool);

  function selectionInfo() {
    const sel = document.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const anchor = sel.anchorNode?.nodeType === 1 ? sel.anchorNode : sel.anchorNode?.parentElement;
    const pageEl = anchor?.closest?.('.page');
    if (!pageEl || !pagesEl.contains(pageEl) || !anchor.closest('.textLayer')) return null;
    const range = sel.getRangeAt(0);
    const rects = lineRects([...range.getClientRects()], pageEl.getBoundingClientRect());
    if (!rects.length) return null;
    const page = Number(pageEl.dataset.page);
    let quote = sel.toString();
    if (o.isTcvn3(page)) quote = fromTcvn3(quote).normalize('NFC');
    quote = quote.replace(/\s+/g, ' ').trim().slice(0, 2000);
    return { page, rects, quote, range };
  }

  let selTimer = null;
  function onSelectionChange() {
    clearTimeout(selTimer);
    selTimer = setTimeout(showTool, 180);
  }
  function showTool() {
    if (area) { tool.hidden = true; return; }
    const info = selectionInfo();
    if (!info) { tool.hidden = true; return; }
    const readerRect = root.querySelector('.reader').getBoundingClientRect();
    const r = info.range.getBoundingClientRect();
    const vr = viewer.getBoundingClientRect();
    tool.hidden = false;
    const tw = tool.offsetWidth, th = tool.offsetHeight;
    // Dưới đoạn bôi (trên điện thoại, menu "Sao chép" của máy nằm phía trên)
    let top = r.bottom + 10;
    if (top + th > vr.bottom - 6) top = r.top - th - 10;
    top = Math.min(Math.max(vr.top + 6, top), vr.bottom - th - 6);
    const left = Math.min(Math.max(vr.left + 6, r.left + r.width / 2 - tw / 2), vr.right - tw - 6);
    tool.style.left = `${left - readerRect.left}px`;
    tool.style.top = `${top - readerRect.top}px`;
  }
  tool.addEventListener('pointerdown', (e) => e.preventDefault()); // giữ nguyên đoạn đang bôi
  tool.addEventListener('click', (e) => {
    const color = e.target.closest('[data-color]')?.dataset.color;
    if (!color) return;
    const info = selectionInfo();
    tool.hidden = true;
    if (!info) return;
    progress.addNote(doc.id, { page: info.page, rects: info.rects, color, quote: info.quote });
    document.getSelection()?.removeAllRanges();
    progress.setSetting('noteColor', color);
    o.toast('Đã tô sáng. Bấm vào vùng tô để thêm ghi chú hoặc đổi màu.');
    draw(true);
  });

  // ---------- Khoanh vùng ----------
  function setArea(on) {
    area = on;
    viewer.classList.toggle('area-mode', on);
    tool.hidden = true;
    o.onModeChange?.(on);
    if (on) o.toast(narrow() ? 'Kéo ngón tay trên trang để khoanh vùng cần tô. Bấm ✎ lần nữa để huỷ.' : 'Kéo chuột trên trang để khoanh vùng cần tô. Bấm Esc để huỷ.', 5000);
  }
  function onPointerDown(e) {
    if (!area || e.button > 0) return;
    const pageEl = e.target.closest('.page');
    if (!pageEl) return;
    e.preventDefault();
    const pr = pageEl.getBoundingClientRect();
    const box = document.createElement('div');
    const color = progress.getSettings().noteColor || 'yellow';
    box.className = `nrect box drawing nc-${color}`;
    pageEl.append(box);
    drawing = { pageEl, pr, x0: e.clientX, y0: e.clientY, box, color, id: e.pointerId };
    pageEl.setPointerCapture?.(e.pointerId);
    move(e);
  }
  function frac(d, e) {
    const { pr } = d;
    const x1 = Math.min(Math.max(Math.min(d.x0, e.clientX), pr.left), pr.right);
    const x2 = Math.min(Math.max(Math.max(d.x0, e.clientX), pr.left), pr.right);
    const y1 = Math.min(Math.max(Math.min(d.y0, e.clientY), pr.top), pr.bottom);
    const y2 = Math.min(Math.max(Math.max(d.y0, e.clientY), pr.top), pr.bottom);
    return [(x1 - pr.left) / pr.width, (y1 - pr.top) / pr.height, (x2 - x1) / pr.width, (y2 - y1) / pr.height];
  }
  function move(e) {
    if (!drawing || e.pointerId !== drawing.id) return;
    const [x, y, w, h] = frac(drawing, e);
    Object.assign(drawing.box.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` });
  }
  function onPointerUp(e) {
    if (!drawing || e.pointerId !== drawing.id) return;
    const d = drawing;
    drawing = null;
    d.box.remove();
    const r = frac(d, e);
    if (e.type === 'pointercancel' || r[2] < 0.01 || r[3] < 0.005) return; // chạm nhẹ, không phải kéo
    const id = progress.addNote(doc.id, { page: Number(d.pageEl.dataset.page), rects: [r], color: d.color });
    setArea(false);
    draw(true);
    openEditor(find(id));
  }

  // ---------- Bấm vào vùng đã tô → mở ô ghi chú ----------
  function onPagesClick(e) {
    if (area || drawing) return;
    if (document.getSelection()?.toString()) return;
    const pageEl = e.target.closest('.page');
    if (!pageEl) return;
    const pr = pageEl.getBoundingClientRect();
    const px = (e.clientX - pr.left) / pr.width, py = (e.clientY - pr.top) / pr.height;
    const page = Number(pageEl.dataset.page);
    const hit = progress.getNotes(doc.id).filter((n) => n.page === page).reverse()
      .find((n) => n.rects.some(([x, y, w, h]) => px >= x - 0.004 && px <= x + w + 0.004 && py >= y - 0.004 && py <= y + h + 0.004));
    if (hit) { e.stopPropagation(); openEditor(hit); }
    else if (editor && !e.target.closest('.nedit')) closeEditor(true);
  }

  function exportText() {
    const notes = progress.getNotes(doc.id);
    if (!notes.length) { o.toast('Tài liệu này chưa có ghi chú để xuất.'); return; }
    const stamp = new Date().toLocaleString('vi-VN');
    const lines = [`GHI CHÚ — ${doc.soHieu} — ${doc.ten}`, `Xuất lúc ${stamp} · ${notes.length} ghi chú`, ''];
    for (const n of notes) {
      lines.push(`Trang ${n.page} · ${colorLabel(n.color)}${n.quote ? '' : ' · vùng khoanh'}`);
      if (n.quote) lines.push(`  “${n.quote}”`);
      if (n.text) lines.push(...n.text.split('\n').map((l, i) => `  ${i ? '         ' : 'Ghi chú: '}${l}`));
      lines.push('');
    }
    const blob = new Blob([`\ufeff${lines.join('\r\n')}`], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `ghi-chu-${doc.soHieu.replace(/[\\/:*?"<>|\s]+/g, '-')}.txt`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  document.addEventListener('selectionchange', onSelectionChange);
  pagesEl.addEventListener('pointerdown', onPointerDown);
  pagesEl.addEventListener('pointermove', move);
  pagesEl.addEventListener('pointerup', onPointerUp);
  pagesEl.addEventListener('pointercancel', onPointerUp);
  pagesEl.addEventListener('click', onPagesClick, true);
  const onResize = () => { tool.hidden = true; };
  viewer.addEventListener('scroll', onResize, { passive: true });

  return {
    draw,
    attachList,
    renderList,
    onListClick,
    exportText,
    /** Nhảy tới một ghi chú (mở từ sổ Ghi chú). Đã bị xoá thì thôi. */
    focusNote(id) { const n = find(id); if (n) scrollToNote(n); },
    toggleArea: () => setArea(!area),
    isArea: () => area,
    /** Esc: huỷ khoanh vùng / đóng ô ghi chú. @returns {boolean} đã xử lý */
    escape() {
      if (drawing) { drawing.box.remove(); drawing = null; }
      if (area) { setArea(false); return true; }
      if (editor) { closeEditor(true); return true; }
      if (!tool.hidden) { tool.hidden = true; return true; }
      return false;
    },
    destroy() {
      closeEditor(true);
      clearTimeout(selTimer);
      document.removeEventListener('selectionchange', onSelectionChange);
      viewer.removeEventListener('scroll', onResize);
      tool.remove();
    },
  };
}

/** Gộp các ô chữ của đoạn bôi thành từng dòng; đổi sang tỉ lệ trang. */
export function lineRects(list, pr) {
  const rs = list
    .map((r) => ({ l: Math.max(r.left, pr.left), t: Math.max(r.top, pr.top), r: Math.min(r.right, pr.right), b: Math.min(r.bottom, pr.bottom) }))
    .filter((r) => r.r - r.l > 0.5 && r.b - r.t > 0.5)
    .sort((a, b) => a.t - b.t || a.l - b.l);
  const lines = [];
  for (const r of rs) {
    const h = r.b - r.t;
    const line = lines.find((L) => {
      const lh = L.b - L.t;
      return Math.abs((L.t + L.b) / 2 - (r.t + r.b) / 2) < Math.min(lh, h) * 0.6 && r.l <= L.r + Math.max(lh, h) * 2 && r.r >= L.l - Math.max(lh, h) * 2;
    });
    if (line) Object.assign(line, { l: Math.min(line.l, r.l), t: Math.min(line.t, r.t), r: Math.max(line.r, r.r), b: Math.max(line.b, r.b) });
    else lines.push({ ...r });
  }
  return lines.slice(0, 200).map((L) => [(L.l - pr.left) / pr.width, (L.t - pr.top) / pr.height, (L.r - L.l) / pr.width, (L.b - L.t) / pr.height]);
}
