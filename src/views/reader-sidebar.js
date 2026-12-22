// Cột bên của Trình đọc (P4b): tab "Mục lục" (lấy từ PDF) và tab "Trang" (ảnh thu nhỏ).
// Tài liệu không có mục lục (thường là bản scan) thì mở sẵn tab "Trang".

import { esc } from '../util.js';

const THUMB_W = 112; // chiều rộng ảnh thu nhỏ (px)

// Nhãn do máy scan / Word tự sinh, không phải mục lục thật:
// "4085_2025_1", "001.jpg", "Word Bookmarks", "_Toc123456"…
const isJunkTitle = (t) =>
  !/\s/.test(t) || /\.(jpe?g|png|tiff?|bmp)$/i.test(t) || /^word bookmarks$/i.test(t);

/** Gom mục lục nhiều cấp thành danh sách phẳng, kèm số trang. Mục lục rác -> []. */
async function loadToc(pdf) {
  const outline = await pdf.getOutline().catch(() => null);
  if (!outline?.length) return [];
  const all = [];
  const walk = (items, level) => {
    for (const it of items) {
      all.push({ title: (it.title ?? '').trim(), level, dest: it.dest, page: null });
      if (it.items?.length && level < 3) walk(it.items, level + 1);
    }
  };
  walk(outline, 0);
  const flat = all.filter((it) => !isJunkTitle(it.title));
  if (flat.length < 2 || flat.length < all.length * 0.5) return [];
  const minLevel = Math.min(...flat.map((it) => it.level));
  flat.forEach((it) => { it.level -= minLevel; });
  await Promise.all(
    flat.map(async (it) => {
      try {
        let dest = it.dest;
        if (typeof dest === 'string') dest = await pdf.getDestination(dest);
        if (!Array.isArray(dest)) return;
        const ref = dest[0];
        it.page = typeof ref === 'number' ? ref + 1 : (await pdf.getPageIndex(ref)) + 1;
      } catch { /* mục lục hỏng: để trống số trang */ }
    }),
  );
  return flat;
}

/**
 * @param {HTMLElement} el  thẻ <aside> chứa cột bên
 * @param {{pdf:any, sizes:{w:number,h:number}[], goTo:(n:number)=>void, onPick?:()=>void}} opt
 */
export async function createSidebar(el, { pdf, sizes, goTo, onPick }) {
  const total = sizes.length;
  const toc = await loadToc(pdf);
  let tab = toc.length ? 'toc' : 'pages';
  let current = 1;
  let destroyed = false;

  el.innerHTML = `
    <div class="stabs" role="tablist" aria-label="Điều hướng tài liệu">
      <button type="button" role="tab" id="tab-toc" aria-controls="panel-toc" data-tab="toc">Mục lục</button>
      <button type="button" role="tab" id="tab-pages" aria-controls="panel-pages" data-tab="pages">Trang</button>
    </div>
    <div class="spanel" role="tabpanel" id="panel-toc" aria-labelledby="tab-toc">
      ${
        toc.length
          ? `<nav class="toc" aria-label="Mục lục">${toc
              .map(
                (it, i) => `<button type="button" class="toc-item" data-i="${i}" style="padding-left:${10 + it.level * 14}px"${it.page ? '' : ' disabled'}>
                  <span class="toc-title">${esc(it.title)}</span><span class="toc-page">${it.page ?? ''}</span></button>`,
              )
              .join('')}</nav>`
          : '<p class="muted spad">Tài liệu này không có mục lục (thường là bản scan). Dùng tab “Trang” để xem ảnh thu nhỏ các trang.</p>'
      }
    </div>
    <div class="spanel" role="tabpanel" id="panel-pages" aria-labelledby="tab-pages">
      <div class="thumbs">${sizes
        .map(
          (s, i) => `<button type="button" class="thumb" data-page="${i + 1}" aria-label="Trang ${i + 1}">
            <span class="tbox" style="width:${THUMB_W}px;height:${Math.round((THUMB_W * s.h) / s.w)}px"></span>
            <span class="tnum">${i + 1}</span></button>`,
        )
        .join('')}</div>
    </div>`;

  const tabs = [...el.querySelectorAll('[role=tab]')];
  const panels = { toc: el.querySelector('#panel-toc'), pages: el.querySelector('#panel-pages') };
  const thumbs = [...el.querySelectorAll('.thumb')];
  const tocItems = [...el.querySelectorAll('.toc-item')];

  // ---------- Ảnh thu nhỏ: chỉ vẽ ô đang thấy, lần lượt từng ô ----------
  const drawn = new Set();
  const queue = [];
  let busy = false;
  async function pump() {
    if (busy || destroyed) return;
    busy = true;
    while (queue.length && !destroyed) {
      const n = queue.shift();
      if (drawn.has(n)) continue;
      drawn.add(n);
      try {
        const page = await pdf.getPage(n);
        const base = page.getViewport({ scale: 1 });
        const out = Math.min(window.devicePixelRatio || 1, 2);
        const vp = page.getViewport({ scale: (THUMB_W / base.width) * out });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        await page.render({ canvas, viewport: vp }).promise;
        if (!destroyed) thumbs[n - 1].querySelector('.tbox').append(canvas);
      } catch (e) {
        drawn.delete(n);
        if (e?.name !== 'RenderingCancelledException') console.warn(`Lỗi vẽ ảnh thu nhỏ trang ${n}`, e);
      }
    }
    busy = false;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        const n = Number(en.target.dataset.page);
        if (en.isIntersecting && !drawn.has(n) && !queue.includes(n)) queue.push(n);
      }
      pump();
    },
    { root: panels.pages, rootMargin: '300px 0px' },
  );

  // ---------- Tab ----------
  function showTab(name) {
    tab = name;
    tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
    panels.toc.hidden = name !== 'toc';
    panels.pages.hidden = name !== 'pages';
    if (name === 'pages') {
      thumbs.forEach((t) => io.observe(t));
      revealCurrent();
    } else io.disconnect();
  }

  function revealCurrent() {
    if (tab === 'pages') thumbs[current - 1]?.scrollIntoView({ block: 'nearest' });
    else el.querySelector('.toc-item.active')?.scrollIntoView({ block: 'nearest' });
  }

  // ---------- Trang hiện tại ----------
  function setCurrent(n) {
    if (n === current && thumbs[n - 1]?.classList.contains('active')) return;
    thumbs[current - 1]?.classList.remove('active');
    thumbs[current - 1]?.removeAttribute('aria-current');
    current = n;
    thumbs[n - 1]?.classList.add('active');
    thumbs[n - 1]?.setAttribute('aria-current', 'page');
    // Mục đang đọc = mục cuối cùng bắt đầu ở trang <= trang hiện tại
    let active = -1;
    toc.forEach((it, i) => { if (it.page && it.page <= n) active = i; });
    tocItems.forEach((b, i) => b.classList.toggle('active', i === active));
    if (!el.closest('.reader')?.classList.contains('side-closed')) revealCurrent();
  }

  el.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab]');
    if (t) return showTab(t.dataset.tab);
    const item = e.target.closest('.toc-item');
    if (item) { goTo(toc[Number(item.dataset.i)].page); onPick?.(); return; }
    const th = e.target.closest('.thumb');
    if (th) { goTo(Number(th.dataset.page)); onPick?.(); }
  });

  showTab(tab);

  return {
    setCurrent,
    reveal: revealCurrent,
    destroy() {
      destroyed = true;
      io.disconnect();
      queue.length = 0;
    },
  };
}
