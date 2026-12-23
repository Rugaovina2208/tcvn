# Đọc TCVN — V01

Webapp đọc 40 tiêu chuẩn, quy chuẩn xây dựng (TCVN, QCVN, Nghị định, VBHN) ngay trên trình duyệt:
tìm / lọc tài liệu, đọc PDF, tự đếm tiến độ đọc theo trang, đánh dấu trang, đọc tiếp chỗ đang dở.

- **Địa chỉ web:** https://rugaovina2208.github.io/tcvn/
- File PDF nằm trên Google Drive của chủ dự án; webapp tải về bằng Google Drive API và hiển thị bằng PDF.js.
- Tiến độ đọc lưu **trên trình duyệt** (không có máy chủ, không cần đăng nhập).

---

## 1. Cách dùng

**Thư viện (trang đầu)**
- Gõ vào ô tìm: số hiệu (`4453`, `5574:2018`), tên (gõ có dấu hoặc không dấu đều được: `coc khoan nhoi`), năm.
- Lọc theo Lĩnh vực, Loại văn bản, Năm, Trạng thái đọc (Chưa đọc / Đang đọc / Đã xong). Điện thoại: bấm các chip dưới ô tìm.
- Bật **Tìm trong nội dung** (cạnh tiêu đề "Tất cả tài liệu") để tìm chữ *bên trong* các trang, ví dụ `lop be tong bao ve`. Kết quả xếp theo tài liệu → trang → đoạn trích tô vàng; bấm vào là mở đúng trang. Mỗi từ gõ vào phải có trong cùng một trang; trang có đúng cả cụm được xếp trước. Lần bật đầu tiên tải khoảng 2,4 MB dữ liệu chữ.
  Trang **bản scan** (ảnh chụp, không có lớp chữ) được tìm bằng chữ do máy nhận dạng (OCR); kết quả ở các trang đó có nhãn vàng *"chữ nhận dạng, có thể sai"* vì OCR có thể sai chữ, sai dấu.
- Tài liệu có ghi chú hiện dấu **✎ số ghi chú** cạnh tên; lọc **Có ghi chú** ở mục Trạng thái đọc (điện thoại: chip "✎ Có ghi chú").
- Có thể gửi link đang lọc cho người khác — họ mở ra sẽ thấy đúng bộ lọc đó.
- Ô **Tiếp tục đọc** hiện 3 tài liệu đọc gần nhất; bấm **Tiếp tục** để mở đúng trang đang dở.

**Trình đọc**
- Lật trang: nút ‹ ›, phím ← → (máy tính), hoặc cuộn. Gõ số trang để nhảy tới (điện thoại: chạm vào "1 / 39").
- Phóng to / thu nhỏ: nút − + (máy tính) hoặc chụm / xoè 2 ngón (điện thoại).
- **Mục lục / ảnh thu nhỏ:** nút bên trái (điện thoại: chữ "Mục lục").
- **Toàn màn hình:** nút ⛶ hoặc phím **F** (máy tính).
- **Mở trên Drive:** mở file gốc trên Google Drive (khi cần tải về hoặc in).
- **Tìm trong tài liệu:** nút 🔍 hoặc **Ctrl+F**. Chỗ khớp được tô vàng ngay trên trang, chỗ đang xem tô cam; **Enter** / nút ⌄ sang kết quả sau, **Shift+Enter** / nút ⌃ về kết quả trước, góc ô ghi "3 / 17". Mở từ kết quả *Tìm trong nội dung* ở Thư viện thì từ khoá được tô sẵn.
- **Tô sáng, ghi chú:** bôi chữ trên trang → thanh chọn màu hiện ra → bấm màu để tô. Với bản scan (hoặc muốn khoanh hình, bảng): bấm nút ✎ rồi kéo chuột / ngón tay khoanh vùng. Bấm vào vùng đã tô để đổi màu, viết ghi chú hoặc xoá.
  Danh sách ghi chú nằm trong bảng bên phải (điện thoại: chữ "Dấu trang" ở thanh dưới): bấm để nhảy tới, ✎ sửa, ✕ xoá, **Xuất văn bản** để tải file .txt dán vào báo cáo. Ghi chú được đồng bộ qua Google Drive và nằm trong file sao lưu. Máy kia tự nhận trong khoảng 1 phút, hoặc ngay khi quay lại tab. Nếu thấy dải vàng **Đang ngừng đồng bộ** thì bấm **Đăng nhập lại** (Google chỉ cho mỗi lần đăng nhập khoảng 1 giờ).
- **Bôi chọn, chép chữ:** kéo chuột (điện thoại: chạm giữ) trên chữ của trang rồi chép như bình thường. Tài liệu bản scan không có lớp chữ nên không bôi chọn / tìm được.

**Tiến độ đọc được tính thế nào**
- Một trang được tính là **đã xem** khi nằm trên màn hình liên tục **5 giây** (lật nhanh qua thì không tính).
- **%** = số trang đã xem / tổng số trang.
- Trạng thái: **Chưa đọc** → **Đang đọc** (đã xem ≥ 1 trang, hoặc đã lật qua trang 1) → **Đã xong**
  (xem ≥ 95% thì webapp gợi ý; bấm **✓ Đã đọc xong** để xác nhận, bấm lại để bỏ).
- **Dấu trang:** bấm 🔖, đặt nhãn (vd "Bảng 8"), Lưu. Bấm vào dấu trang để nhảy về.
- **Đặt lại** (trong bảng Tiến độ): xoá tiến độ của 1 tài liệu, vẫn giữ dấu trang.

### Đọc khi không có mạng (offline)

- **Lưu sẵn:** ở Thư viện bấm nút **⤓** cạnh số hiệu, nút đổi thành **✓** là đã lưu. Trong Trình đọc: bảng bên phải → **Đọc offline**. Bấm lại ✓ để xoá.
- Tài liệu vừa mở được **tự giữ** (✓ viền đứt): tối đa 5 tài liệu, khoảng 100 MB, cũ thì tự bỏ. Muốn giữ hẳn thì bấm vào dấu đó.
- Lọc **Đã lưu offline** ở Thư viện. Cuối trang có khung **Đọc offline**: dung lượng đang dùng, xoá tất cả.
- Khi mất mạng: mở webapp như thường; tiến độ, ghi chú lưu trên máy và tự đồng bộ khi có mạng (nếu phiên Google còn hạn). Muốn *tìm trong nội dung* khi offline thì tìm thử một lần lúc có mạng.
- **Cài thành ứng dụng:** máy tính bấm **Cài thành ứng dụng** ở khung trên (hoặc biểu tượng cài trên thanh địa chỉ Chrome / Edge). iPhone: mở bằng **Safari** → Chia sẻ → **Thêm vào Màn hình chính**. Ứng dụng trên iPhone có bộ nhớ **riêng, tách khỏi Safari** → đăng nhập ☁ và lưu tài liệu lại trong ứng dụng.
- Có bản web mới thì hiện **"Có phiên bản mới — Tải lại"**; tài liệu đã lưu không bị mất.
- Chế độ offline chỉ chạy ở bản trên web, không chạy với `npm run dev`.

## 2. Sao lưu tiến độ (quan trọng)

Tiến độ chỉ lưu trên **trình duyệt đang dùng**, nên:
- xoá dữ liệu trình duyệt, dùng tab ẩn danh, hay đổi máy thì **mất tiến độ**;
- máy tính và điện thoại chỉ khớp với nhau khi **cả hai máy** đã đăng nhập Google ở nút ☁ (cùng một tài khoản).

Cách giữ tiến độ:
1. Ở Thư viện, kéo xuống cuối trang → **Xuất file sao lưu** → tải về file `tien-do-doc-tcvn-<ngày>.json`.
   Webapp nhắc sao lưu sau mỗi 14 ngày (dải vàng đầu trang).
2. Muốn khôi phục, hoặc chuyển tiến độ sang máy khác: mở webapp trên máy đó → **Nhập file sao lưu** → chọn file `.json`.
   Dữ liệu được **gộp**: trang đã xem ở cả hai nơi đều giữ lại, không ghi đè mất.

## 3. Thêm tài liệu mới

Làm trên máy tính có thư mục dự án (cần Node.js):
1. Chép file PDF vào `D:\TCVN` **và** thư mục Google Drive. Đặt tên theo quy ước:
   `041. TCVN xxxx-yyyy - TÊN TÀI LIỆU.pdf` (số thứ tự 3 chữ số ở đầu).
2. Trên Drive, chia sẻ file: **Bất kỳ ai có đường liên kết – Người xem**.
3. Thêm 1 dòng *tên file → Drive ID* vào `data/drive-ids.json`
   (Drive ID là đoạn giữa `/d/` và `/view` trong link chia sẻ).
4. Thêm số thứ tự vào đúng nhóm trong `data/groups.json`.
5. Chạy 2 lệnh dưới đây; báo cáo cuối mỗi lệnh phải ghi **"Lỗi: không có"**:
   ```powershell
   npm run catalog
   ```
   ```powershell
   npm run text
   ```
   Lệnh `npm run text` trích chữ từng trang vào `public/data/text/` để **Tìm trong nội dung** tìm được tài liệu mới.
   Bảng báo cáo cho biết mỗi tài liệu có bao nhiêu trang có chữ / trang scan. Dòng ghi *"bản scan"* hoặc *"chữ bị mã hoá lạ"* nghĩa là
   tài liệu đó cần nhận dạng chữ — chạy thêm:
   ```powershell
   npm run ocr
   ```
   Lệnh này đọc ảnh các trang scan bằng Tesseract tiếng Việt (chạy trên máy, khoảng 0,5–1 giây/trang), in ra thời gian còn lại.
   Bị ngắt giữa chừng thì chạy lại lệnh — nó làm tiếp từ trang chưa xong. Kết quả lưu ở `data/ocr/` (nhớ commit cả thư mục này).
6. Thử ở máy (`npm run dev`, mở http://localhost:5173), rồi commit và đẩy lên GitHub — web tự cập nhật sau 1–2 phút:
   ```powershell
   git add -A
   git commit -m "Thêm tài liệu TCVN xxxx"
   git push
   ```

## 4. Dành cho người phát triển

| Lệnh | Việc |
|---|---|
| `npm install` | Cài thư viện (lần đầu) |
| `npm run dev` | Chạy ở máy: http://localhost:5173 |
| `npm run dev:lan` | Chạy để mở trên điện thoại cùng Wi-Fi (phải thêm địa chỉ IP vào giới hạn API key) |
| `npm test` | Kiểm thử tìm kiếm + tiến độ + tìm trong nội dung |
| `npm run build` | Đóng gói ra thư mục `dist/` |
| `npm run catalog` | Sinh lại `public/data/documents.json` từ `D:\TCVN` |
| `npm run ocr` | Nhận dạng chữ (OCR) các trang scan → `data/ocr/` + ghép vào `public/data/text/` (`-- --only <id>`, `-- --limit 10` để chạy thử, `-- --redo` để làm lại) |
| `npm run text` | Trích chữ từng trang các PDF trong `D:\TCVN` → `public/data/text/` (thêm `-- --src "E:\Thu muc"` để đổi thư mục, `-- --only <id>` để chạy 1 tài liệu) |

- **API key:** đặt trong `.env.local` (không đưa lên GitHub): `VITE_GDRIVE_API_KEY=...`.
  Trên GitHub, key nằm ở *Settings → Secrets and variables → Actions → `VITE_GDRIVE_API_KEY`*.
- Key được giới hạn trong Google Cloud Console: chỉ dùng cho **Google Drive API**, chỉ chạy từ
  `http://localhost:5173/*`, `http://127.0.0.1:5173/*` và địa chỉ web ở trên.
- Triển khai: GitHub Actions (`.github/workflows/deploy.yml`) tự build và đưa lên GitHub Pages mỗi lần `git push` lên nhánh `main`.
- Mã nguồn: `src/` (Vite + JavaScript thuần), PDF.js bản *legacy* (chạy được cả trên iPhone / trình duyệt trong Zalo).
- Kế hoạch và nhật ký lỗi: `KE_HOACH_V01.md`; phiếu thử: `KIEM_THU_V01.md`.
