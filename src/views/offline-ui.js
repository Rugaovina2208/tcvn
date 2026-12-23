// Nút lưu / xoá bản offline + khung "Đọc offline" ở Thư viện (V02-P7).
import { esc } from '../util.js';
import * as offline from '../offline.js';
import * as pwa from '../pwa.js';

export const mb = (bytes) => (bytes / 1048576).toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const DOWN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"></path></svg>';

/** Nút tròn nhỏ cạnh số hiệu ở Thư viện. */
export function offButton(doc) {
  if (!offline.supported() || !doc.driveId) return '';
  return `<button type="button" class="offb" data-off="${esc(doc.id)}"></button>`;
}
export function paintButton(el, doc) {
  const st = offline.status(doc.id);
  el.className = `offb is-${st.state}`;
  const label = {
    none: `Lưu ${doc.soHieu} để đọc offline${doc.dungLuong ? ` (${mb(doc.dungLuong)} MB)` : ''}`,
    busy: `Đang lưu ${doc.soHieu}, bấm để huỷ`,
    auto: `${doc.soHieu} đang được tự giữ trong máy vì vừa mở. Bấm để giữ hẳn`,
    saved: `${doc.soHieu} đã lưu, đọc được khi mất mạng. Bấm để xoá bản offline`,
  }[st.state];
  el.title = label;
  el.setAttribute('aria-label', label);
  el.innerHTML = st.state === 'busy' ? `<span>${st.pct}%</span>` : st.state === 'none' ? DOWN : '✓';
}

/** Bấm nút: lưu / huỷ đang lưu / giữ hẳn / xoá. */
export async function toggleOffline(doc, toast = (t) => alert(t)) {
  const st = offline.status(doc.id);
  if (st.state === 'busy') { offline.cancel(doc.id); return; }
  if (st.state === 'saved') {
    if (confirm(`Xoá bản offline của ${doc.soHieu} khỏi máy này?\nTiến độ và ghi chú vẫn giữ nguyên; khi có mạng vẫn đọc được bình thường.`)) await offline.remove(doc.id);
    return;
  }
  try {
    if (await offline.save(doc)) toast(`Đã lưu ${doc.soHieu} để đọc offline.`);
  } catch (e) {
    toast(navigator.onLine === false ? 'Máy đang mất mạng, chưa lưu được. Hãy thử lại khi có mạng.' : `Chưa lưu được ${doc.soHieu}: ${e.message}`, 8000);
  }
}

/** Khung "Đọc offline" cuối Thư viện. @returns {() => void} hàm dọn dẹp */
export function mountOfflineBox(el, { onlySaved }) {
  if (!offline.supported()) { el.hidden = true; return () => {}; }
  let used = 0;
  let alive = true;
  function render() {
    const t = offline.totals();
    const n = t.saved + t.auto;
    const install = pwa.isStandalone() ? ''
      : pwa.canInstall() ? '<button type="button" class="btn ghost" data-ob="install">Cài thành ứng dụng</button>'
      : pwa.isIOS() ? `<p class="muted"><b>Trên iPhone / iPad nên cài thành ứng dụng</b> để máy không tự xoá bản đã lưu: mở trang này bằng Safari, bấm nút Chia sẻ → <b>Thêm vào Màn hình chính</b>. Ứng dụng cài xong có bộ nhớ riêng, tách khỏi Safari: hãy đăng nhập ☁ Đồng bộ và lưu tài liệu <b>trong ứng dụng</b>.</p>` : '';
    el.innerHTML = `<h2>Đọc offline</h2>
      <p>${n ? `Trong máy này có <b>${t.saved}</b> tài liệu đã lưu (${mb(t.savedBytes)} MB)${t.auto ? ` và <b>${t.auto}</b> tài liệu vừa mở được tự giữ (${mb(t.autoBytes)} MB)` : ''}.` : 'Chưa có tài liệu nào trong máy. Bấm nút ⤓ cạnh số hiệu để lưu, sau đó đọc được cả khi mất mạng.'}${used ? ` Webapp đang dùng khoảng ${mb(used)} MB bộ nhớ.` : ''}</p>
      ${n || install ? `<div class="ob-acts">${n ? '<button type="button" class="btn ghost" data-ob="only">Chỉ hiện tài liệu trong máy</button>' : ''}${install}${n ? '<button type="button" class="linkbtn danger" data-ob="clear">Xoá tất cả bản offline</button>' : ''}</div>` : ''}`;
  }
  const measure = () => navigator.storage?.estimate?.().then((e) => { if (alive && e.usage) { used = e.usage; render(); } }).catch(() => {});
  const onClick = async (e) => {
    const a = e.target.closest('[data-ob]')?.dataset.ob;
    if (a === 'only') onlySaved();
    else if (a === 'install') pwa.promptInstall();
    else if (a === 'clear' && confirm('Xoá tất cả bản offline khỏi máy này?\nTiến độ, dấu trang, ghi chú vẫn giữ nguyên.')) await offline.removeAll();
  };
  el.addEventListener('click', onClick);
  const offs = [offline.onChange(({ progress }) => { if (!progress) { render(); measure(); } }), pwa.onInstallChange(render)];
  render();
  measure();
  return () => { alive = false; offs.forEach((f) => f()); el.removeEventListener('click', onClick); };
}
