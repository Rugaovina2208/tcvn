// Điểm khởi động: tải danh mục rồi điều hướng theo địa chỉ sau dấu #.
//   #/[?bộ lọc]        -> Thư viện
//   #/doc/<id>[?p=N]   -> Trình đọc (mở tại trang N)
//   #/ghi-chu[?lọc]    -> Sổ ghi chú chung
//   #/huong-dan        -> Hướng dẫn cho người mới

import { loadCatalog } from './catalog.js';
import { renderLibrary } from './views/library.js';
import { renderReader } from './views/reader.js';
import { esc } from './util.js';
import { renderGuide } from './views/guide.js';
import { renderNotebook } from './views/notebook.js';
import { initSync, setHooks } from './sync.js';
import { askOwner, askSwitch } from './views/account-ui.js';
import { initPwa } from './pwa.js';
import * as offline from './offline.js';

const app = document.getElementById('app');
let cleanup = null; // hàm dọn dẹp của màn hình đang hiện

function route(cat) {
  cleanup?.();
  cleanup = null;
  const hash = location.hash.replace(/^#/, '') || '/';
  const m = hash.match(/^\/doc\/([^/?]+)(?:\?(.*))?/);
  if (m) {
    const qs = new URLSearchParams(m[2] ?? '');
    const page = parseInt(qs.get('p'), 10);
    cleanup = renderReader(app, cat, decodeURIComponent(m[1]), { page: page > 0 ? page : undefined, q: qs.get('q') || undefined, n: qs.get('n') || undefined });
  } else if (/^\/ghi-chu(\?|$)/.test(hash)) {
    cleanup = renderNotebook(app, cat);
  } else if (hash === '/huong-dan') {
    cleanup = renderGuide(app);
  } else {
    document.title = 'Thư viện — Đọc TCVN';
    cleanup = renderLibrary(app, cat);
  }
  window.scrollTo(0, 0);
}

// Webapp cài được + báo phiên bản mới (V02-P7). Trước khi tải lại: đóng màn hình để lưu ghi chú đang gõ dở.
initPwa(() => { cleanup?.(); cleanup = null; });

// Đổi người dùng trên máy này (V03-P1): đóng màn hình TRƯỚC (ghi chú đang gõ dở thuộc về người cũ),
// đổi ngăn dữ liệu, rồi vẽ lại theo người mới.
let catalog = null;
setHooks({
  before() { cleanup?.(); cleanup = null; },
  after() { if (catalog) route(catalog); },
  askOwner,
  askSwitch,
});

async function start() {
  app.innerHTML = '<div class="loading" role="status"><span class="spinner" aria-hidden="true"></span>Đang tải danh mục tài liệu…</div>';
  try {
    const [cat] = await Promise.all([loadCatalog(), offline.init()]);
    catalog = cat;
    window.addEventListener('hashchange', () => route(cat));
    // Đồng bộ (V02-P2) vừa nhận tiến độ mới từ máy khác → vẽ lại Thư viện (Trình đọc, Ghi chú tự cập nhật).
    window.addEventListener('tcvn:synced', () => {
      if (/^#\/(doc\/|ghi-chu)/.test(location.hash)) return;
      const y = window.scrollY;
      route(cat);
      window.scrollTo(0, y); // giữ chỗ đang xem
    });
    route(cat);
  } catch (e) {
    console.error(e);
    const offline = navigator.onLine === false;
    app.innerHTML = `<div class="page-msg" role="alert"><h1>Không tải được danh mục tài liệu</h1>
      <p>${offline ? 'Máy đang mất kết nối mạng. Kiểm tra Wi-Fi / 4G rồi bấm Thử lại.' : 'Có lỗi khi đọc danh sách tài liệu.'}</p>
      <p class="muted">Chi tiết: ${esc(e.message)}${offline ? '' : ' — nếu đang chạy trên máy mình, kiểm tra đã chạy <code>npm run catalog</code> chưa.'}</p>
      <button type="button" class="btn" id="retry">Thử lại</button></div>`;
    document.getElementById('retry').addEventListener('click', start, { once: true });
  }
}

start();
initSync();
