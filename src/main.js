// Điểm khởi động: tải danh mục rồi điều hướng theo địa chỉ sau dấu #.
//   #/[?bộ lọc]        -> Thư viện
//   #/doc/<id>[?p=N]   -> Trình đọc (mở tại trang N)

import { loadCatalog } from './catalog.js';
import { renderLibrary } from './views/library.js';
import { renderReader } from './views/reader.js';
import { esc } from './util.js';

const app = document.getElementById('app');
let cleanup = null; // hàm dọn dẹp của màn hình đang hiện

function route(cat) {
  cleanup?.();
  cleanup = null;
  const hash = location.hash.replace(/^#/, '') || '/';
  const m = hash.match(/^\/doc\/([^/?]+)(?:\?(.*))?/);
  if (m) {
    const page = parseInt(new URLSearchParams(m[2] ?? '').get('p'), 10);
    cleanup = renderReader(app, cat, decodeURIComponent(m[1]), { page: page > 0 ? page : undefined });
  } else {
    document.title = 'Thư viện — Đọc TCVN';
    cleanup = renderLibrary(app, cat);
  }
  window.scrollTo(0, 0);
}

async function start() {
  app.innerHTML = '<div class="loading" role="status"><span class="spinner" aria-hidden="true"></span>Đang tải danh mục tài liệu…</div>';
  try {
    const cat = await loadCatalog();
    window.addEventListener('hashchange', () => route(cat));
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
