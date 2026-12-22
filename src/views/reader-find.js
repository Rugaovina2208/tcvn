// Trình đọc: ô tìm trong tài liệu (V02-P4, V-24).
// Ctrl+F / nút 🔍 · tô vàng trên trang · nút trước / sau · "3 / 17".
// Chữ của trang lấy từ PDF.js (getTextContent), tô sáng trên lớp chữ (TextLayer) của các trang đang hiện.

import { tokenize } from '../search.js';
import { joinItems, indexPage, phraseRegex, findInPage, letters } from '../pagetext.js';
import * as FT from '../fulltext.js';

/**
 * @param {HTMLElement} bar  khung chứa ô tìm (đang ẩn)
 * @param {object} o
 * @param {string} o.docId
 * @param {() => number} o.getTotal
 * @param {() => number} o.getCurrent
 * @param {(n:number) => Promise<object>} o.getText  textContent của trang n (có cache)
 * @param {(n:number) => void} o.goTo
 * @param {HTMLElement} o.viewer
 */
export function createFind(bar, o) {
  bar.innerHTML = `
    <svg class="f-ico" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path></svg>
    <input type="search" id="fq" placeholder="Tìm trong tài liệu…" title="Gõ có dấu hoặc không dấu đều được. Enter: kết quả sau · Shift+Enter: kết quả trước" aria-label="Tìm trong tài liệu" autocomplete="off" enterkeyhint="search" />
    <span class="f-count" id="fcount" aria-live="polite"></span>
    <button type="button" class="ib" data-f="prev" aria-label="Kết quả trước" title="Kết quả trước (Shift+Enter)">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M6 15l6-6 6 6"></path></svg></button>
    <button type="button" class="ib" data-f="next" aria-label="Kết quả sau" title="Kết quả sau (Enter)">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg></button>
    <button type="button" class="ib" data-f="close" aria-label="Đóng ô tìm" title="Đóng (Esc)">✕</button>
    <div class="f-hint" id="fhint" hidden></div>`;
  const input = bar.querySelector('#fq');
  const countEl = bar.querySelector('#fcount');
  const hintEl = bar.querySelector('#fhint');

  const pages = new Map(); // n -> { starts, idx, rich } (chữ trang đã chuẩn bị để tìm)
  const layers = new Map(); // n -> { divs, strs, painted:Set<number> } (lớp chữ đang hiện)
  let indexing = null; // Promise khi đang chuẩn bị chữ cả tài liệu
  let docInfo = null; // từ public/data/text/index.json: tài liệu là bản scan / chữ mã hoá lạ? trang nào có chữ OCR?
  let infoLoading = null;
  let ocrIdx = null; // n -> chữ nhận dạng (OCR) của trang scan, đã chuẩn bị để tìm
  let baseHint = '';
  const loadInfo = () => (infoLoading ??= FT.loadIndex()
    .then((idx) => { docInfo = idx.docs?.[o.docId] ?? {}; })
    .catch(() => { docInfo = {}; }));
  async function loadOcr() {
    if (ocrIdx) return;
    await loadInfo();
    const list = docInfo.ocrPages ?? [];
    if (!list.length) { ocrIdx = new Map(); return; }
    try {
      const res = await fetch(FT.docTextUrl(o.docId));
      const { pages: txt } = await res.json();
      ocrIdx = new Map(list.map((n) => [n, indexPage(txt[n - 1] ?? '')]));
    } catch { ocrIdx = new Map(); }
  }
  let matches = []; // [{ page, s, e }] theo thứ tự trang
  let byPage = new Map(); // n -> [chỉ số trong matches]
  let sel = -1;
  let wantScroll = false;
  let gen = 0;
  let timer = null;
  let destroyed = false;

  // ---------- Chữ của trang ----------
  function build(n, tc) {
    let p = pages.get(n);
    if (!p) {
      const { raw, starts } = joinItems(tc.items);
      p = { starts, idx: indexPage(raw), rich: letters(raw) >= 40 };
      pages.set(n, p);
    }
    return p;
  }
  async function pageInfo(n) {
    return pages.get(n) ?? build(n, await o.getText(n));
  }

  function indexAll() {
    indexing ??= (async () => {
      const total = o.getTotal();
      let done = 0;
      let next = 1;
      const worker = async () => {
        while (next <= total && !destroyed) {
          await pageInfo(next++);
          done++;
          if (done % 10 === 0 || done === total) setCount(`Đang đọc chữ… ${done}/${total} trang`);
        }
      };
      await Promise.all([worker(), worker(), worker()]);
    })().catch((e) => { indexing = null; throw e; });
    return indexing;
  }

  // ---------- Tìm ----------
  function setCount(text) { countEl.textContent = text; }
  function setHint(text) { hintEl.hidden = !text; hintEl.textContent = text || ''; }

  async function run(query) {
    const my = ++gen;
    const tokens = tokenize(query);
    clearAll();
    if (!tokens.length) { setCount(''); setHint(''); return; }
    if (pages.size < o.getTotal() || !ocrIdx) {
      setCount('Đang đọc chữ…');
      try { await Promise.all([indexAll(), loadOcr()]); } catch (e) { if (my === gen) { setCount(''); setHint(`Không đọc được chữ của tài liệu: ${e?.message ?? e}`); } return; }
      if (my !== gen || destroyed) return;
    }
    const total = o.getTotal();
    const rich = [...pages.values()].filter((p) => p.rich).length;

    let found = collect([phraseRegex(tokens)]);
    let hint = '';
    if (!found.length && tokens.length > 1) {
      found = collect(tokens.map((t) => phraseRegex([t])));
      if (found.length) hint = `Không có đúng cụm “${query.trim()}” — đang tô từng từ.`;
    }
    matches = found;
    byPage = new Map();
    matches.forEach((m, i) => { if (!byPage.has(m.page)) byPage.set(m.page, []); byPage.get(m.page).push(i); });

    const hasOcr = ocrIdx.size > 0;
    if (!matches.length) {
      setCount('Không thấy');
      if (hasOcr) hint = `Có ${ocrIdx.size} trang scan được tìm bằng chữ do máy nhận dạng (có thể sai chữ) — thử gõ ít từ hơn.`;
      else if (docInfo?.garbled) hint = 'Chữ trong file này bị mã hoá lạ nên chưa tìm được (cần nhận dạng chữ — OCR).';
      else if (rich === 0) hint = 'Tài liệu này là bản scan (ảnh chụp, không có lớp chữ) nên chưa tìm được chữ bên trong.';
      else if (rich < total * 0.5) hint = `Chỉ ${rich}/${total} trang có lớp chữ; các trang scan chưa tìm được.`;
      setHint(hint);
      return;
    }
    baseHint = hint;
    setHint(hint);
    // Kết quả đầu tiên từ trang đang đọc trở đi
    const cur = o.getCurrent();
    const first = matches.findIndex((m) => m.page >= cur);
    select(first === -1 ? 0 : first);
  }

  function collect(regexes) {
    const out = [];
    const total = o.getTotal();
    for (let n = 1; n <= total; n++) {
      const p = pages.get(n);
      if (!p) continue;
      // Trang scan không có lớp chữ: tìm trong chữ nhận dạng (OCR) — chỉ biết trang, không tô được vị trí
      const ocr = !p.rich && ocrIdx?.get(n);
      const idx = ocr || p.idx;
      let list = [];
      for (const re of regexes) list = list.concat(findInPage(idx, re));
      if (regexes.length > 1) list.sort((a, b) => a.s - b.s);
      for (const m of list) out.push({ page: n, s: m.s, e: m.e, ocr: Boolean(ocr) });
    }
    return out;
  }

  function select(i) {
    if (!matches.length) return;
    const old = matches[sel]?.page;
    sel = (i + matches.length) % matches.length;
    const m = matches[sel];
    setCount(`${sel + 1} / ${matches.length}`);
    setHint(m.ocr ? `Trang ${m.page} là ảnh scan: tìm thấy trong chữ do máy nhận dạng (có thể sai chữ) — không tô được vị trí trên trang.` : baseHint);
    if (old && old !== m.page) paint(old);
    if (m.ocr) { wantScroll = false; o.goTo(m.page); return; }
    wantScroll = true;
    if (layers.has(m.page)) paint(m.page);
    else o.goTo(m.page); // trang chưa vẽ: cuộn tới, vẽ xong lớp chữ sẽ tô và cuộn tới đúng chỗ
  }

  // ---------- Tô sáng trên lớp chữ ----------
  function paint(n) {
    const L = layers.get(n);
    if (!L) return;
    for (const i of L.painted) L.divs[i].textContent = L.strs[i];
    L.painted.clear();
    const list = byPage.get(n);
    const p = pages.get(n);
    if (!list || !p) return;
    const segs = new Map(); // chỉ số mẩu chữ -> [{a, b, cur}]
    const { starts } = p;
    for (const mi of list) {
      if (matches[mi].ocr) continue;
      const { s, e } = matches[mi];
      let lo = 0, hi = starts.length - 1;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= s) lo = mid; else hi = mid - 1; }
      for (let i = lo; i < starts.length && starts[i] < e; i++) {
        const st = starts[i];
        const str = L.strs[i] ?? '';
        const a = Math.max(s, st) - st;
        const b = Math.min(e, st + str.length) - st;
        if (b <= a) continue;
        if (!segs.has(i)) segs.set(i, []);
        segs.get(i).push({ a, b, cur: mi === sel });
      }
    }
    for (const [i, list2] of segs) {
      const div = L.divs[i];
      const str = L.strs[i];
      if (!div) continue;
      list2.sort((x, y) => x.a - y.a);
      const frag = document.createDocumentFragment();
      let at = 0;
      for (const { a, b, cur } of list2) {
        if (a < at) continue;
        if (a > at) frag.append(str.slice(at, a));
        const mark = document.createElement('span');
        mark.className = cur ? 'hl sel' : 'hl';
        mark.textContent = str.slice(a, b);
        frag.append(mark);
        at = b;
      }
      if (at < str.length) frag.append(str.slice(at));
      div.replaceChildren(frag);
      L.painted.add(i);
    }
    if (wantScroll && matches[sel]?.page === n) {
      const mark = L.container.querySelector('.hl.sel');
      if (mark) { wantScroll = false; scrollToMark(mark); }
    }
  }

  function scrollToMark(mark) {
    const v = o.viewer;
    const r = mark.getBoundingClientRect();
    const vr = v.getBoundingClientRect();
    if (r.top < vr.top + 40 || r.bottom > vr.bottom - 40) v.scrollTop += r.top - vr.top - v.clientHeight * 0.3;
    if (r.left < vr.left || r.right > vr.right) v.scrollLeft += r.left - vr.left - v.clientWidth / 2 + r.width / 2;
  }

  function clearAll() {
    matches = [];
    byPage = new Map();
    sel = -1;
    wantScroll = false;
    for (const n of layers.keys()) paint(n);
  }

  // ---------- Mở / đóng ----------
  const isOpen = () => !bar.hidden;
  function open(query) {
    bar.hidden = false;
    loadInfo();
    if (query != null) {
      input.value = query;
      run(query);
      return;
    }
    input.focus();
    input.select();
    if (input.value.trim() && !matches.length) run(input.value);
  }
  function close() {
    bar.hidden = true;
    gen++;
    clearAll();
    setCount('');
    setHint('');
    o.viewer.focus({ preventScroll: true });
  }

  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => run(input.value), 250);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (timer && tokenize(input.value).join(' ') !== '' && !matches.length) { clearTimeout(timer); timer = null; run(input.value); return; }
      select(sel + (e.shiftKey ? -1 : 1));
    } else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  bar.addEventListener('click', (e) => {
    const f = e.target.closest('[data-f]')?.dataset.f;
    if (f === 'next') select(sel + 1);
    else if (f === 'prev') select(sel - 1);
    else if (f === 'close') close();
  });

  return {
    open,
    close,
    isOpen,
    next: () => select(sel + 1),
    prev: () => select(sel - 1),
    /** Lớp chữ của trang n vừa vẽ xong → tô các kết quả trên trang đó. */
    attach(n, { divs, strs, container, textContent }) {
      build(n, textContent);
      layers.set(n, { divs, strs, container, painted: new Set() });
      if (byPage.has(n)) paint(n);
    },
    detach(n) { layers.delete(n); },
    /** Trang n (đã vẽ lớp chữ) có dùng font cũ TCVN3 không — để đổi chữ khi chép. */
    isTcvn3: (n) => Boolean(pages.get(n)?.idx.tcvn3),
    destroy() { destroyed = true; gen++; clearTimeout(timer); },
  };
}
