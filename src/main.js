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
    renderLibrary(app, cat);
  }
  window.scrollTo(0, 0);
}

async function start() {
  try {
    const cat = await loadCatalog();
    window.addEventListener('hashchange', () => route(cat));
    route(cat);
  } catch (e) {
    app.innerHTML = `<div class="page-msg"><h1>Lỗi tải danh mục</h1><p>${esc(e.message)}</p>
      <p class="muted">Kiểm tra đã chạy <code>npm run catalog</code> chưa.</p></div>`;
  }
}

start();
