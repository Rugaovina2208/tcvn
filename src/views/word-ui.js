// Nút "Xuất Word" ở trang Ghi chú (V03-P5): xuất đúng danh sách đang lọc.

import { esc } from '../util.js';
import { notesToDocx, wordFileName } from '../note-word.js';
import { docsToDownload, noteImages } from '../note-images.js';

const TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const isIos = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const mb = (b) => (b / 1048576).toLocaleString('vi-VN', { maximumFractionDigits: 1 });

/**
 * @param {HTMLElement} el
 * @param {() => {items:object[], filter:string, names:object}} getList danh sách đang lọc lúc bấm
 */
export function mountWord(el, getList) {
  let abort = null;
  let wantImages = null; // null = người dùng chưa chọn
  el.innerHTML = `
    <div class="wd-row"><button type="button" class="btn" data-word></button>
      <label class="wd-img" hidden><input type="checkbox" /> <span></span></label></div>
    <div class="wd-msg" role="status" hidden></div>`;
  const btn = el.querySelector('[data-word]');
  const label = el.querySelector('.wd-img');
  const box = label.querySelector('input');
  const msg = el.querySelector('.wd-msg');
  const say = (html) => { msg.hidden = !html; msg.innerHTML = html; };
  box.addEventListener('change', () => { wantImages = box.checked; });

  function refresh() {
    const { items } = getList();
    el.hidden = !items.length;
    btn.textContent = `Xuất Word (${items.length} mục)`;
    if (!abort) say('');
    const areas = items.filter((x) => x.kind === 'khoanh');
    label.hidden = !areas.length;
    if (!areas.length) return;
    const need = docsToDownload(areas);
    const size = need.reduce((s, d) => s + (d.dungLuong || 0), 0);
    if (wantImages === null) box.checked = size <= 30e6; // nhiều quá thì để người dùng tự quyết
    label.querySelector('span').textContent = `Kèm ảnh ${areas.length} vùng khoanh${need.length ? ` (cần tải ${need.length} tài liệu, ${mb(size)} MB)` : ''}`;
  }

  async function make() {
    const { items, filter, names } = getList();
    abort = new AbortController();
    btn.disabled = true;
    try {
      let got = { images: new Map(), missing: 0, blocked: false };
      if (!label.hidden && box.checked) {
        say('<span class="spinner" aria-hidden="true"></span><span data-step>Đang lấy ảnh…</span> <button type="button" class="linkbtn" data-wcancel>Huỷ</button>');
        got = await noteImages(items, {
          signal: abort.signal,
          onStep: (d, i, n) => { const s = msg.querySelector('[data-step]'); if (s) s.textContent = `Đang lấy ảnh từ ${d.soHieu} (${i}/${n})…`; },
        });
      }
      const file = new File([notesToDocx(items, { filter, names, images: got.images })], wordFileName(), { type: TYPE });
      const warn = got.missing
        ? `<span class="wd-warn">${got.missing} vùng khoanh không có ảnh${got.blocked ? ' vì đang mất mạng hoặc Google tạm chặn tải file. Thử lại sau, đừng bấm nhiều lần.' : '.'}</span>` : '';
      deliver(file, warn);
    } catch (e) {
      if (abort.signal.aborted) say('Đã huỷ.');
      else { console.error(e); say(`<span class="wd-warn">Không tạo được file Word: ${esc(e.message)}</span>`); }
    } finally {
      abort = null;
      btn.disabled = false;
    }
  }

  function download(file) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  }

  function deliver(file, warn) {
    // iPhone: mở bảng Chia sẻ (Lưu vào Tệp, Zalo, Mail…). iOS chỉ cho mở ngay sau một cú chạm nên cần thêm 1 nút.
    if (isIos() && navigator.canShare?.({ files: [file] })) {
      say(`<span>File Word đã xong.</span> <button type="button" class="btn" data-wshare>Lưu hoặc gửi file</button> ${warn}`);
      msg.querySelector('[data-wshare]').addEventListener('click', () => {
        navigator.share({ files: [file] }).catch((e) => { if (e.name !== 'AbortError') download(file); });
      });
      return;
    }
    download(file);
    say(`<span>Đã tải về <b>${esc(file.name)}</b>.</span> ${warn}`);
  }

  btn.addEventListener('click', make);
  msg.addEventListener('click', (e) => { if (e.target.closest('[data-wcancel]')) abort?.abort(); });
  return { refresh, destroy: () => abort?.abort() };
}
