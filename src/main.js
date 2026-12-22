// Điểm khởi động: tải danh mục rồi điều hướng theo địa chỉ sau dấu #.
//   #/             -> Thư viện
//   #/doc/<id>     -> Trình đọc

import { loadCatalog } from './catalog.js';
import { renderLibrary } from './views/library.js';
import { renderReader } from './views/reader.js';
import { esc } from './util.js';

const app = document.getElementById('app');

function route(cat) {
  const hash = location.hash.replace(/^#/, '') || '/';
  const m = hash.match(/^\/doc\/([^/?]+)/);
  if (m) {
    document.title = 'Đọc TCVN';
    renderReader(app, cat, decodeURIComponent(m[1]));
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
