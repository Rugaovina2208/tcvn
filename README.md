# Đọc TCVN — V02

Webapp đọc 40 tiêu chuẩn, quy chuẩn xây dựng (TCVN, QCVN, Nghị định, VBHN) ngay trên trình duyệt:
tìm / lọc tài liệu, tìm chữ trong nội dung, đọc PDF, tự đếm tiến độ đọc theo trang, đánh dấu trang, tô sáng và ghi chú,
đồng bộ máy tính – điện thoại, đọc khi không có mạng.

- **Địa chỉ web:** https://rugaovina2208.github.io/tcvn/
- File PDF nằm trên Google Drive của chủ dự án; webapp tải về bằng Google Drive API và hiển thị bằng PDF.js.
- Tiến độ, dấu trang, ghi chú lưu **trên trình duyệt** và, nếu bật đồng bộ, trong Google Drive của chính người dùng. Không có máy chủ riêng; không đăng nhập vẫn đọc được bình thường.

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
  Danh sách ghi chú nằm trong bảng bên phải (điện thoại: chữ "Dấu trang" ở thanh dưới): bấm để nhảy tới, ✎ sửa, ✕ xoá, **Xuất văn bản** để tải file .txt dán vào báo cáo. Ghi chú được đồng bộ qua Google Drive (xem mục Đồng bộ) và nằm trong file sao lưu.
- **Sổ ghi chú chung:** ở Thư viện bấm **✎ Ghi chú** để xem tô sáng, vùng khoanh, dấu trang của mọi tài liệu. Tìm không dấu, lọc theo màu / loại / tài liệu / lĩnh vực; bấm một dòng là mở đúng trang. Mở *Đặt tên cho màu* để ghi ý nghĩa từng màu (chỉ lưu trên máy đang dùng, có trong file sao lưu).
- **Xuất Word:** ở trang Ghi chú, lọc phần cần lấy rồi bấm **Xuất Word**. File tạo ngay trên máy, mỗi tài liệu một bảng (trang, trích dẫn, ghi chú). Tích *Kèm ảnh vùng khoanh* để chèn ảnh; tài liệu chưa có trong máy sẽ được tải từ Google Drive.
- **Bôi chọn, chép chữ:** kéo chuột (điện thoại: chạm giữ) trên chữ của trang rồi chép như bình thường. Bản scan không có lớp chữ nên không bôi chọn được (vẫn tìm được bằng chữ nhận dạng).

**Tiến độ đọc được tính thế nào**
- Một trang được tính là **đã xem** khi nằm trên màn hình liên tục **5 giây** (lật nhanh qua thì không tính).
- **%** = số trang đã xem / tổng số trang.
- Trạng thái: **Chưa đọc** → **Đang đọc** (đã xem ≥ 1 trang, hoặc đã lật qua trang 1) → **Đã xong**
  (xem ≥ 95% thì webapp gợi ý; bấm **✓ Đã đọc xong** để xác nhận, bấm lại để bỏ).
- **Dấu trang:** bấm 🔖, đặt nhãn (vd "Bảng 8"), Lưu. Bấm vào dấu trang để nhảy về.
- **Đặt lại** (trong bảng Tiến độ): xoá tiến độ của 1 tài liệu, vẫn giữ dấu trang.

### Đồng bộ máy tính – điện thoại

- **Bật:** bấm nút **☁ Đồng bộ** ở Thư viện → đăng nhập Google → tích ô cho phép lưu vào Google Drive. Làm trên **cả hai máy**, **cùng một tài khoản**.
- Chỉ những Gmail nằm trong danh sách *Test users* trên Google Cloud mới đăng nhập được.
- **Được đồng bộ:** tiến độ, dấu trang, tô sáng, ghi chú. **Không đồng bộ:** tài liệu đã lưu offline (mỗi máy tự lưu).
- Dữ liệu nằm ở vùng riêng của ứng dụng trong Google Drive của anh/chị; webapp không xem được các file khác trong Drive đó.
- Máy kia tự nhận trong khoảng 1 phút, hoặc ngay khi quay lại webapp. Muốn gửi ngay: ☁ → **Đồng bộ ngay**.
- Google chỉ cho mỗi lần đăng nhập khoảng 1 giờ. Thấy **Đăng nhập lại** hoặc dải vàng **Đang ngừng đồng bộ** thì bấm để tiếp tục; ghi chú viết trong lúc đó vẫn còn trên máy.
- Ô ☁ ghi **"Có thay đổi trên máy này chưa gửi lên Drive"** thì chưa nên xoá dữ liệu trình duyệt hay gỡ ứng dụng.
- **Nhiều người dùng chung một máy:** mỗi tài khoản có tiến độ, ghi chú riêng. Đăng nhập trên máy đã có tiến độ chưa thuộc ai thì webapp hỏi trước khi gộp.
- **Đăng xuất:** chọn *giữ lại* (cất trên máy, đăng nhập lại thì hiện) hoặc *xoá khỏi máy này* (dùng cho máy chung). Bản trên Google Drive luôn còn.
- **Mời đồng nghiệp:** thêm Gmail của họ vào *Test users* trên Google Cloud, rồi gửi link https://rugaovina2208.github.io/tcvn/#/huong-dan
- **iPhone:** đăng nhập bằng Safari hoặc ứng dụng đã cài ở màn hình chính, không đăng nhập được trong trình duyệt của Zalo / Facebook.

### Đọc khi không có mạng (offline)

- **Lưu sẵn:** ở Thư viện bấm nút **⤓** cạnh số hiệu, nút đổi thành **✓** là đã lưu. Trong Trình đọc: bảng bên phải → **Đọc offline**. Bấm lại ✓ để xoá.
- Tài liệu vừa mở được **tự giữ** (✓ viền đứt): tối đa 5 tài liệu, khoảng 100 MB, cũ thì tự bỏ. Muốn giữ hẳn thì bấm vào dấu đó.
- Lọc **Đã lưu offline** ở Thư viện. Cuối trang có khung **Đọc offline**: dung lượng đang dùng, xoá tất cả.
- Khi mất mạng: mở webapp như thường; tiến độ, ghi chú lưu trên máy và tự đồng bộ khi có mạng (nếu phiên Google còn hạn). Muốn *tìm trong nội dung* khi offline thì tìm thử một lần lúc có mạng.
- **Cài thành ứng dụng:** máy tính bấm **Cài thành ứng dụng** ở khung trên (hoặc biểu tượng cài trên thanh địa chỉ Chrome / Edge). iPhone: mở bằng **Safari** → Chia sẻ → **Thêm vào Màn hình chính**. Ứng dụng trên iPhone có bộ nhớ **riêng, tách khỏi Safari** → đăng nhập ☁ và lưu tài liệu lại trong ứng dụng.
- Có bản web mới thì hiện **"Có phiên bản mới — Tải lại"**; tài liệu đã lưu không bị mất.
- Chế độ offline chỉ chạy ở bản trên web, không chạy với `npm run dev`.

## 2. Sao lưu tiến độ

- **Chưa bật đồng bộ:** tiến độ, ghi chú chỉ nằm trên trình duyệt đang dùng. Xoá dữ liệu trình duyệt, dùng tab ẩn danh hay đổi máy là **mất**.
- **Đã bật đồng bộ:** đăng nhập lại trên máy mới là có đủ. Vẫn nên thỉnh thoảng xuất file sao lưu cho chắc.

Cách sao lưu bằng file:
1. Ở Thư viện, kéo xuống cuối trang → **Xuất file sao lưu** → tải về file `tien-do-doc-tcvn-<ngày>.json`.
   Webapp nhắc sao lưu sau mỗi 14 ngày (dải vàng đầu trang).
2. Muốn khôi phục, hoặc chuyển tiến độ sang máy khác: mở webapp trên máy đó → **Nhập file sao lưu** → chọn file `.json`.
   File này chứa ghi chú cá nhân: nên cất ngoài thư mục dự án, vì kho mã trên GitHub là công khai.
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
   git add data public/data
   git commit -m "Thêm tài liệu TCVN xxxx"
   git push
   ```

### Tình trạng hiệu lực

Nhãn "Đã bị thay thế bởi …" và mục *Hiệu lực*, *Văn bản liên quan* lấy từ `data/hieu-luc.json`. Chỉ dòng có `"duyet": true` mới hiện.
Sửa file này xong phải chạy `npm run catalog`; lệnh báo lỗi nếu số hiệu không khớp danh mục, thiếu nguồn hoặc sai ngày.
Đây là thông tin để nhắc, không thay cho tra cứu chính thức. Quá 6 tháng chưa tra lại, webapp ghi là có thể đã cũ.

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
- Đăng nhập Google: `VITE_GOOGLE_CLIENT_ID` (cùng chỗ với API key); *Authorized JavaScript origins* chỉ gồm `http://localhost:5173` và `https://rugaovina2208.github.io`.
- Kế hoạch và nhật ký lỗi: `KE_HOACH_V03.md` (cũ: `KE_HOACH_V02.md`, `KE_HOACH_V01.md`); phiếu thử: `KIEM_THU_V02.md` (cũ: `KIEM_THU_V01.md`).
