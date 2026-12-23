// Nút "Đồng bộ" + trạng thái ở thanh trên của Thư viện (V02-P2, V-10, V-13).
import { esc, timeAgo } from '../util.js';
import * as sync from '../sync.js';

const ICON = {
  cloud: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 18a5 5 0 1 1 .9-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z"></path></svg>',
};

const LABEL = {
  off: 'Đồng bộ',
  synced: 'Đã đồng bộ',
  syncing: 'Đang đồng bộ…',
  pending: 'Chờ đồng bộ',
  offline: 'Chưa đồng bộ',
  login: 'Đăng nhập lại',
  error: 'Lỗi đồng bộ',
};

const HINT = {
  off: 'Đăng nhập Google để tiến độ, dấu trang tự khớp giữa máy tính và điện thoại.',
  synced: 'Tiến độ trên máy này đã khớp với Google Drive của bạn.',
  syncing: 'Đang khớp tiến độ với Google Drive…',
  pending: 'Có thay đổi mới, sẽ tự gửi lên Drive sau ít giây.',
  offline: 'Chưa kết nối được Google. Tiến độ, ghi chú vẫn lưu trên máy này và sẽ tự gửi lên Drive khi có mạng.',
  login: 'Phiên đăng nhập Google đã hết hạn (Google chỉ cho dùng khoảng 1 giờ). Bấm "Đăng nhập lại" — thường chỉ chớp cửa sổ rồi tự đóng. Trong lúc chờ, tiến độ vẫn lưu trên máy này.',
  error: 'Chưa đồng bộ được. Tiến độ vẫn lưu trên máy này.',
};

/**
 * Gắn nút đồng bộ vào phần tử `el`.
 * @returns {() => void} hàm dọn dẹp
 */
export function mountSync(el) {
  if (!sync.available()) { el.hidden = true; return () => {}; }
  sync.preload();
  let open = false;

  function render(i = sync.info()) {
    const s = i.enabled ? i.status : 'off';
    const busy = s === 'syncing';
    const warn = s === 'login' || s === 'error' || s === 'offline';
    const iab = sync.inAppBrowser();
    // Google chặn đăng nhập trong trình duyệt của Zalo, Messenger… → hướng dẫn mở bằng Safari / Chrome
    const iabHelp = iab ? `<div class="sync-iab" role="alert"><p><b>Không đăng nhập Google được trong trình duyệt của ${esc(iab)}</b> (Google chặn, nên cửa sổ đăng nhập bị trắng).</p>
      <p>Hãy mở trang này bằng <b>Safari</b> hoặc <b>Chrome</b>: bấm nút <b>⋯</b> ở góc trên → <b>Mở bằng trình duyệt</b> (hoặc "Mở trong Safari"). Hoặc chép link rồi dán vào Safari.</p>
      <div class="sync-acts"><button type="button" class="btn" data-sync="copy">Chép link</button><span class="muted" id="sync-copied" aria-live="polite"></span></div></div>` : '';
    el.className = `sync sync-${s}${open ? ' open' : ''}`;
    el.innerHTML = `
      <button type="button" class="sync-btn${warn ? ' warn' : ''}" data-sync="toggle" aria-expanded="${open}" aria-controls="sync-pop"
        title="${esc(HINT[s])}">${ICON.cloud}<span class="sync-dot" aria-hidden="true"></span><span class="sync-txt">${LABEL[s]}</span></button>
      <div class="sync-pop" id="sync-pop" role="dialog" aria-label="Đồng bộ tiến độ" ${open ? '' : 'hidden'}>
        ${i.enabled
          ? `<p class="sync-acc"><b>${esc(i.name || 'Tài khoản Google')}</b>${i.email ? `<br><span class="muted">${esc(i.email)}</span>` : ''}</p>
             ${i.unsent && s !== 'syncing' ? '<p class="sync-unsent"><b>Có thay đổi trên máy này chưa gửi lên Drive.</b></p>' : ''}
             <p class="muted">${esc(HINT[s])}${i.error && s !== 'login' ? `<br>Chi tiết: ${esc(i.error)}` : ''}</p>
             <p class="muted">${i.lastSyncAt ? `Lần đồng bộ gần nhất: ${timeAgo(i.lastSyncAt)}, lúc ${new Date(i.lastSyncAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}.` : 'Chưa đồng bộ lần nào.'}</p>
             <div class="sync-acts">
               ${s === 'login' ? (iab ? iabHelp : '<button type="button" class="btn" data-sync="relogin">Đăng nhập lại</button>') : `<button type="button" class="btn" data-sync="now" ${busy ? 'disabled' : ''}>Đồng bộ ngay</button>`}
               <button type="button" class="linkbtn" data-sync="out">Đăng xuất</button>
             </div>
             <p class="muted sync-small">Tiến độ lưu trong vùng riêng của webapp trên Google Drive của bạn (không hiện trong danh sách file, webapp không xem được file khác).</p>`
          : `<p>${esc(HINT.off)}</p>
             <p class="muted">Webapp chỉ xin quyền lưu 1 file tiến độ vào vùng riêng của nó trên Google Drive của bạn — không xem được file nào khác.</p>
             ${i.error ? `<p class="sync-err" role="alert">${esc(i.error)}</p>` : ''}
             ${iab ? iabHelp : '<div class="sync-acts"><button type="button" class="btn" data-sync="in">Đăng nhập Google</button></div>'}
             <p class="muted sync-small">Không đăng nhập vẫn dùng bình thường; tiến độ chỉ lưu trên trình duyệt này.</p>`}
      </div>`;
  }

  async function act(a) {
    if (a === 'toggle') { open = !open; render(); return; }
    if (a === 'copy') {
      const url = location.href;
      let ok = false;
      try { await navigator.clipboard.writeText(url); ok = true; } catch { ok = false; }
      if (!ok) prompt('Chép link này rồi dán vào Safari / Chrome:', url);
      const m = el.querySelector('#sync-copied');
      if (m && ok) m.textContent = 'Đã chép — mở Safari, dán vào ô địa chỉ.';
      return;
    }
    try {
      // Đăng nhập phải chạy ngay trong lúc bấm (trình duyệt chặn cửa sổ bật lên nếu chậm)
      if (a === 'in') await sync.signIn(false);
      else if (a === 'relogin') await sync.signIn(true);
      else if (a === 'now') await sync.syncNow();
      else if (a === 'out') {
        if (!confirm('Đăng xuất khỏi đồng bộ?\nTiến độ trên máy này vẫn giữ nguyên; chỉ là không tự khớp với máy khác nữa.')) return;
        sync.signOut();
      }
    } catch { /* lỗi đã hiện trong khung (info().error) */ }
    render();
  }

  const onClick = (e) => {
    const a = e.target.closest('[data-sync]')?.dataset.sync;
    if (a) act(a);
  };
  // (e.target có thể đã bị thay khi vẽ lại → isConnected = false: không phải bấm ra ngoài)
  const onDocClick = (e) => { if (open && e.target.isConnected && !el.contains(e.target)) { open = false; render(); } };
  const onKey = (e) => { if (open && e.key === 'Escape') { open = false; render(); el.querySelector('.sync-btn')?.focus(); } };
  el.addEventListener('click', onClick);
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onKey);
  const off = sync.onStatus(render);
  render();
  return () => {
    off();
    el.removeEventListener('click', onClick);
    document.removeEventListener('click', onDocClick);
    document.removeEventListener('keydown', onKey);
  };
}

/**
 * Dải nhắc trong Trình đọc khi đồng bộ đang ngừng (phiên Google hết hạn / lỗi) — nếu không,
 * người dùng tưởng ghi chú đã sang máy kia.
 * @returns {() => void} hàm dọn dẹp
 */
export function mountSyncAlert(el) {
  if (!sync.available()) return () => {};
  let closed = false;
  function render(i = sync.info()) {
    const login = i.status === 'login';
    const show = i.enabled && !closed && (login || i.status === 'error');
    el.hidden = !show;
    if (!show) { el.innerHTML = ''; return; }
    sync.preload();
    const iab = login && sync.inAppBrowser();
    el.innerHTML = `<span>${login
      ? `<b>Đang ngừng đồng bộ</b> — phiên Google đã hết hạn. ${iab ? 'Hãy mở trang này bằng Safari / Chrome để đăng nhập lại.' : i.unsent ? 'Ghi chú, tiến độ mới trên máy này <b>chưa gửi đi</b>: hãy đăng nhập lại.' : 'Đăng nhập lại để nhận ghi chú, tiến độ từ máy khác.'}`
      : `<b>Chưa đồng bộ được.</b> ${esc(i.error)}`}</span>
      ${iab ? '' : `<button type="button" class="btn" data-sa="${login ? 'login' : 'now'}">${login ? 'Đăng nhập lại' : 'Thử lại'}</button>`}
      <button type="button" class="ib" data-sa="close" aria-label="Ẩn thông báo">✕</button>`;
  }
  const onClick = (e) => {
    const a = e.target.closest('[data-sa]')?.dataset.sa;
    if (a === 'close') { closed = true; render(); }
    else if (a === 'now') sync.syncNow();
    else if (a === 'login') sync.signIn(true).catch(() => {}); // phải gọi ngay trong lúc bấm (chặn pop-up)
  };
  el.addEventListener('click', onClick);
  const off = sync.onStatus(render);
  render();
  return () => { off(); el.removeEventListener('click', onClick); };
}
