// Trang hướng dẫn ngắn cho người mới (V03-P1, W-06): #/huong-dan
import * as sync from '../sync.js';

export function renderGuide(app) {
  document.title = 'Hướng dẫn — Đọc TCVN';
  app.innerHTML = `<main class="page-msg guide">
    <a href="#/">← Về Thư viện</a>
    <h1>Bắt đầu dùng Đọc TCVN</h1>
    <p>Đọc, tìm và ghi chú trên các tiêu chuẩn, quy chuẩn xây dựng, bằng máy tính hoặc điện thoại. <b>Không đăng nhập vẫn đọc được.</b></p>
    <h2>1. Mở bằng Safari hoặc Chrome</h2>
    <p>Nếu mở link từ Zalo hay Facebook, bấm <b>⋯</b> → <b>Mở bằng trình duyệt</b>. Google không cho đăng nhập bên trong các ứng dụng đó.</p>
    <h2>2. Cài thành ứng dụng (nên làm trên điện thoại)</h2>
    <p><b>iPhone:</b> mở bằng Safari → nút Chia sẻ → <b>Thêm vào Màn hình chính</b>.<br>
      <b>Android, máy tính:</b> kéo xuống cuối Thư viện → <b>Cài thành ứng dụng</b>.</p>
    ${sync.available() ? `<h2>3. Đăng nhập để giữ tiến độ, ghi chú</h2>
    <ol><li>Nhắn địa chỉ Gmail của bạn cho người gửi link này để được thêm vào danh sách dùng thử.</li>
      <li>Ở Thư viện, bấm <b>☁ Đồng bộ</b> → <b>Đăng nhập Google</b>, chọn đúng Gmail đó.</li>
      <li>Google có thể báo ứng dụng chưa được xác minh: bấm <b>Tiếp tục</b>. Nhớ <b>tích ô cho phép</b> lưu dữ liệu vào Google Drive.</li></ol>
    <p>Tiến độ, ghi chú nằm trong Drive của chính bạn, người khác không xem được. Khoảng mỗi giờ Google bắt đăng nhập lại: thấy <b>Đăng nhập lại</b> thì bấm.</p>` : ''}
    <h2>${sync.available() ? 4 : 3}. Lưu sẵn để đọc ở công trường</h2>
    <p>Bấm <b>⤓</b> cạnh số hiệu, nút đổi thành <b>✓</b> là đọc được khi không có mạng.</p>
    <h2>Xem lại mọi ghi chú</h2>
    <p>Ở Thư viện, bấm <b>✎ Ghi chú</b>: ghi chú, vùng tô và dấu trang của mọi tài liệu nằm một chỗ, tìm và lọc được, bấm là mở đúng trang.</p>
    <h2>Dùng chung một máy</h2>
    <p>Dùng xong thì bấm <b>☁</b> → <b>Đăng xuất</b> → <b>xoá khỏi máy này</b>. Mỗi tài khoản có tiến độ riêng, không lẫn vào nhau.</p>
    <a class="btn" href="#/">Vào Thư viện</a>
  </main>`;
  return () => {};
}
