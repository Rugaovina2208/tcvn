// Màn hình Trình đọc — BẢN TẠM CHO P2: chỉ hiện thông tin tài liệu.
// P4a sẽ thay bằng trình đọc PDF thật (PDF.js, tải từ Google Drive).

import { esc } from '../util.js';
import { getProgress } from '../progress.js';
import { getLibraryHash } from './library.js';

export function renderReader(root, cat, id) {
  const doc = cat.byId.get(id);
  if (!doc) {
    root.innerHTML = `
      <div class="page-msg">
        <h1>Không tìm thấy tài liệu</h1>
        <p>Mã <code>${esc(id)}</code> không có trong danh mục.</p>
        <a class="btn" href="#/">← Về Thư viện</a>
      </div>`;
    return;
  }
  const p = getProgress(doc);
  root.innerHTML = `
    <div class="page-msg">
      <a href="${getLibraryHash()}">← Thư viện</a>
      <div class="code">${esc(doc.soHieu)}</div>
      <h1>${esc(doc.ten)}</h1>
      <p>${esc(doc.loaiTen)} · ${esc(doc.nhomTen)} · năm ${doc.nam} · ${doc.soTrang} trang</p>
      <p>Sẽ mở tại <b>trang ${p.currentPage}</b>.</p>
      <p class="muted">Trình đọc PDF sẽ được làm ở phần P4a.</p>
    </div>`;
}
