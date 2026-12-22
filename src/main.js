// Trang thử P1: xác nhận Vite chạy và đọc được public/data/documents.json.
// Giao diện thật của Thư viện làm ở P2.
const app = document.getElementById('app');
const hasKey = Boolean(import.meta.env.VITE_GDRIVE_API_KEY); // chỉ kiểm có/không, không hiện key

async function start() {
try {
  const res = await fetch(`${import.meta.env.BASE_URL}data/documents.json`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const docs = data.taiLieu;
  const pages = docs.reduce((s, d) => s + (d.soTrang ?? 0), 0);
  const missing = docs.filter((d) => !d.driveId || !d.soTrang || !d.nhom || d.nam == null);
  app.innerHTML = `
    <h1>Đọc TCVN — trang thử P1</h1>
    <p class="ok">✔ Vite đang chạy ở cổng ${location.port || '(mặc định)'}.</p>
    <p class="${hasKey ? 'ok' : 'bad'}">${hasKey ? '✔ Đã nạp API key từ .env.local' : '✘ Chưa nạp được VITE_GDRIVE_API_KEY'}</p>
    <p>${docs.length} tài liệu · ${pages} trang · ${data.nhom.length} nhóm ·
      <span class="${missing.length ? 'bad' : 'ok'}">${missing.length} tài liệu thiếu thông tin</span></p>
    <table>
      <tr><th>STT</th><th>Số hiệu</th><th>Năm</th><th>Tên</th><th>Nhóm</th><th>Trang</th><th>Drive</th></tr>
      ${docs.map((d) => `<tr><td>${d.stt}</td><td>${d.soHieu}</td><td>${d.nam ?? '—'}</td><td>${d.ten}</td>
        <td>${d.nhomTen}</td><td>${d.soTrang}</td><td>${d.driveId ? '✔' : '✘'}</td></tr>`).join('')}
    </table>`;
} catch (e) {
  app.innerHTML = `<p class="bad">✘ Không tải được danh mục: ${e.message}. Chạy <code>npm run catalog</code> trước.</p>`;
}
}

start();
