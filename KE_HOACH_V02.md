# Webapp Đọc TCVN — Kế hoạch V02

> Tiếp nối V01 (`v0.1.0`, web: https://rugaovina2208.github.io/tcvn/). Mỗi phiên làm việc bắt đầu bằng câu:
> **"Đọc KE_HOACH_V02.md, làm Phần X."** — và kết thúc bằng việc đánh dấu ☑ vào checklist của phần đó + `git commit` + `git push`.
> (Push lên `main` là web tự cập nhật sau 1–2 phút, nên mỗi phần phải chạy ổn ở máy trước rồi mới push.)

---

## 1. Các quyết định đã chốt (22/12/2026)

| # | Nội dung | Quyết định |
|---|---|---|
| Q1 | Ai dùng V02 | **Chỉ một người (anh).** Không có máy chủ, không có cơ sở dữ liệu dùng chung. |
| Q2 | Đồng bộ tiến độ | Đăng nhập Google ngay trên webapp; tiến độ + dấu trang + ghi chú lưu vào **vùng ẩn của ứng dụng trong Google Drive của anh** (`appDataFolder`). localStorage vẫn giữ làm bản trên máy — mất mạng vẫn đọc và lưu được, có mạng thì tự khớp. |
| Q3 | Tìm trong nội dung | Script chạy **trên máy anh** trích chữ từng trang của 40 PDF ra file dữ liệu; webapp tìm trên file đó. Bản scan (không có lớp chữ) thì nhận dạng chữ (OCR) bằng script, cũng chạy trên máy anh. |
| Q4 | Ghi chú / tô sáng | Tô sáng theo **vùng chữ nhật trên trang** (dùng được cho cả PDF có chữ lẫn bản scan) + ô ghi chú. PDF có lớp chữ thì bôi chữ để tô cho nhanh. |
| Q5 | Đọc offline | Biến webapp thành **ứng dụng cài được (PWA)**; anh chọn tài liệu nào "Lưu để đọc offline". |
| Q6 | Cảnh báo bị thay thế (C-06) | Anh chọn cả "có" lẫn "để V03" → kế hoạch xếp vào **phần cuối, mức B** (làm nếu còn lượt; không làm thì chuyển V03). Chốt lại khi tới phần đó. |

### Hệ quả kỹ thuật cần biết
- **Đồng bộ (Q2):**
  - Cần tạo thêm **OAuth Client ID** (loại *Web application*) trong Google Cloud Console, cùng project với API key hiện tại.
  - Màn hình đồng ý (*OAuth consent screen*) để chế độ **Testing**, thêm Gmail của anh vào *Test users* — không cần Google duyệt app. (Dòng vàng "Remember to configure the OAuth consent screen" ở trang Credentials chính là việc này.)
  - Quyền xin là `drive.appdata`: webapp **chỉ thấy file của chính nó** trong vùng ẩn, không đọc được file khác trong Drive của anh.
  - Mỗi giờ Google bắt đăng nhập lại ngầm (thường không cần bấm gì); nếu hết phiên thì webapp hiện nút "Đăng nhập lại", tiến độ vẫn lưu tạm trên máy.
  - Cách khớp dữ liệu phải **đổi cách lưu**: mỗi mục (trang đã xem, dấu trang, ghi chú, "đã xong", "đặt lại") có thời điểm sửa; mục bị xoá được đánh dấu "đã xoá" thay vì biến mất — nếu không, dấu trang đã xoá ở điện thoại sẽ "sống lại" khi khớp với máy tính.
- **Tìm nội dung (Q3):**
  - Chữ của 1910 trang dự kiến vài MB; webapp chỉ tải khi anh bắt đầu tìm trong nội dung.
  - **Claude không đọc nội dung PDF, cũng không đọc file chữ trích ra** — chỉ xem số liệu tổng hợp do script in ra (số trang có chữ, số trang scan, dung lượng).
  - Kho mã đang công khai → file chữ trích ra cũng công khai (cũng như PDF vốn đã mở link).
  - OCR tiếng Việt chạy lâu (ước vài giây/trang trên máy anh) và có thể sai dấu ở bản scan mờ.
- **Ghi chú (Q4):** trình đọc V01 chỉ vẽ ảnh trang; V02 thêm **lớp chữ** (text layer) lên trên ảnh để bôi/chép chữ và tô vàng kết quả tìm.
- **Offline (Q5):**
  - PDF lưu trong bộ nhớ trình duyệt; iPhone có thể tự xoá dữ liệu của web không mở trong 7 ngày → trên iPhone nên **"Thêm vào màn hình chính"** để thành ứng dụng (không bị xoá kiểu đó).
  - Webapp hiện dung lượng đã dùng và nút xoá bản offline.
- **Sao lưu file `.json`** (F-34 của V01) vẫn giữ, định dạng mới có thêm ghi chú; nhập được cả file sao lưu cũ của V01.

---

## 2. Danh sách tính năng V02

Mức ưu tiên: **A** = bắt buộc cho V02 · **B** = nên có (làm nếu còn lượt) · **C** = để V03.

### 2.1 Nền dữ liệu mới (chuẩn bị cho đồng bộ + ghi chú)

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| V-01 | Dữ liệu tiến độ phiên bản 2: mỗi mục có thời điểm sửa, mục xoá thì đánh dấu "đã xoá" | A | P1 |
| V-02 | Tự chuyển dữ liệu V01 trên trình duyệt sang phiên bản 2, không mất gì | A | P1 |
| V-03 | Hàm khớp 2 bộ dữ liệu (máy này ↔ Drive / file sao lưu), có kiểm thử tự động | A | P1 |
| V-04 | File sao lưu định dạng mới; vẫn nhập được file sao lưu V01 | A | P1 |

### 2.2 Đồng bộ tiến độ (C-01)

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| V-10 | Nút "Đăng nhập Google để đồng bộ" ở Thư viện; hiện tên tài khoản, nút Đăng xuất | A | P2 |
| V-11 | Lưu / đọc file tiến độ trong vùng ẩn `appDataFolder` của Drive | A | P2 |
| V-12 | Tự đồng bộ: khi mở webapp, khi rời trang / ẩn tab, và vài phút một lần khi đang đọc | A | P2 |
| V-13 | Biểu tượng trạng thái: Đã đồng bộ · Đang đồng bộ · Chưa đồng bộ (mất mạng) · Cần đăng nhập lại | A | P2 |
| V-14 | Lần đầu đăng nhập trên máy thứ hai: gộp dữ liệu 2 máy, không ghi đè | A | P2 |
| V-15 | Không đăng nhập thì webapp chạy y như V01 | A | P2 |

### 2.3 Tìm chữ trong nội dung (F-48 + C-02)

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| V-20 | Script `npm run text`: trích chữ từng trang của 40 PDF trong `D:\TCVN` → `public/data/text/`; báo cáo số trang có chữ / trang scan theo từng tài liệu | A | P3 |
| V-21 | Thư viện: chế độ "Tìm trong nội dung" — kết quả theo tài liệu, mỗi kết quả có số trang + đoạn trích có tô vàng, bấm vào mở đúng trang | A | P3 |
| V-22 | Tìm không dấu, nhiều từ (dùng lại bộ chuẩn hoá tiếng Việt của V01) | A | P3 |
| V-23 | Trình đọc: lớp chữ trên trang — bôi chọn và chép chữ được | A | P4 |
| V-24 | Trình đọc: ô tìm trong tài liệu (phím `Ctrl+F` / nút 🔍), tô vàng trên trang, nút kết quả trước / sau, "3 / 17 kết quả" | A | P4 |
| V-25 | OCR các bản scan bằng script (Tesseract, tiếng Việt), ghép vào dữ liệu chữ; đánh dấu kết quả từ OCR là "có thể sai chữ" | B | P5 |

### 2.4 Ghi chú / tô sáng (C-03)

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| V-30 | Tô sáng: kéo chuột / ngón tay khoanh vùng trên trang (mọi loại PDF); PDF có chữ thì bôi chữ rồi bấm "Tô sáng" | A | P6 |
| V-31 | 3–4 màu tô; mỗi vùng tô có ô ghi chú (tuỳ chọn) | A | P6 |
| V-32 | Bảng "Ghi chú" trong trình đọc: danh sách theo trang, bấm để nhảy tới, sửa / xoá | A | P6 |
| V-33 | Thư viện: biểu tượng số ghi chú ở mỗi tài liệu; lọc "Có ghi chú" | B | P6 |
| V-34 | Ghi chú được đồng bộ và nằm trong file sao lưu | A | P6 |
| V-35 | Xuất ghi chú của 1 tài liệu ra file văn bản (để dán vào báo cáo) | B | P6 |

### 2.5 Đọc offline (C-05)

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| V-40 | Cài được như ứng dụng (biểu tượng, tên "Đọc TCVN", mở toàn màn hình) | A | P7 |
| V-41 | Mở webapp khi không có mạng: Thư viện + các tài liệu đã lưu vẫn dùng được | A | P7 |
| V-42 | Nút "Lưu để đọc offline" cho từng tài liệu; dấu ✓ ở Thư viện; lọc "Đã lưu offline" | A | P7 |
| V-43 | Xem dung lượng đã dùng, xoá bản offline từng tài liệu hoặc tất cả | A | P7 |
| V-44 | Tài liệu vừa mở gần đây tự giữ lại để đọc offline (tối đa vài tài liệu) | B | P7 |
| V-45 | Báo "Có phiên bản mới — Tải lại" khi web được cập nhật | A | P7 |

### 2.6 Văn bản thay thế / liên quan (C-06) — mức B

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| V-50 | File `data/relations.json` (anh khai báo): thay thế bởi / thay thế cho / liên quan | B | P8 |
| V-51 | Nhãn đỏ "Đã bị thay thế bởi …" ở Thư viện và Trình đọc, bấm để mở văn bản mới | B | P8 |
| V-52 | Mục "Văn bản liên quan" trong bảng bên của Trình đọc | B | P8 |

### 2.7 Để V03

| Mã | Tính năng |
|---|---|
| C-04 | Nhiều người dùng, báo cáo tiến độ theo nhóm cho CHT / phòng QA (cần cơ sở dữ liệu dùng chung) |
| C-06 | Văn bản thay thế / liên quan (V-50…V-52, trước là P8) — anh chốt chuyển sang V03 ngày 23/12/2026 |

---

## 3. Chia phần làm việc cho gói Claude Pro

**Nguyên tắc** (giữ như V01):
1. **Mỗi phần = 1 phiên mới:** `Đọc KE_HOACH_V02.md, làm Phần X`.
2. Mỗi phần nhỏ, kết quả kiểm được ngay trên `npm run dev`.
3. **Không cho Claude đọc nội dung PDF**, kể cả file chữ trích ra (`public/data/text/`). Script tự làm, Claude chỉ xem báo cáo tổng hợp.
4. Cuối mỗi phần: ☑ checklist + `git commit` + `git push` (web tự cập nhật).
5. Điểm dừng an toàn = ☐ đầu tiên chưa tick. Không bắt đầu phần mới khi phần cũ chưa xong.
6. Phần nào đổi cách lưu dữ liệu thì **xuất file sao lưu trước** khi thử.

| Phần | Nội dung | Tính năng | Ai làm chính | Ước lượng |
|---|---|---|---|---|
| **P0** | Chuẩn bị: OAuth Client ID, consent screen, test user | — | Anh (Claude hướng dẫn) | ½ giờ |
| **P1** | Nền dữ liệu phiên bản 2 + khớp dữ liệu + sao lưu mới | V-01…V-04 | Claude | 1 phiên |
| **P2** | Đăng nhập Google + đồng bộ qua Drive | V-10…V-15 | Claude + anh thử 2 máy | 1–2 phiên |
| **P3** | Script trích chữ + tìm trong nội dung ở Thư viện | V-20…V-22 | Claude (anh chạy script) | 1 phiên |
| **P4** | Lớp chữ + tìm trong tài liệu ở Trình đọc | V-23, V-24 | Claude | 1 phiên |
| **P5** | OCR bản scan (chỉ làm nếu P3 báo có trang scan) | V-25 | Claude (anh chạy script) | 1 phiên |
| **P6** | Ghi chú / tô sáng | V-30…V-35 | Claude | 1–2 phiên |
| **P7** | Đọc offline (PWA) | V-40…V-45 | Claude | 1 phiên |
| **P8** | Văn bản thay thế / liên quan (mức B) | V-50…V-52 | Anh nhập dữ liệu, Claude làm | ½–1 phiên |
| **P9** | Kiểm thử toàn bộ (máy tính + iPhone, 2 máy đồng bộ, offline) + sửa lỗi | — | Anh thử, Claude sửa | 1 phiên |
| **P10** | Phát hành: README, giới hạn OAuth/API key, nhãn `v0.2.0` | — | Claude + anh | ½ phiên |

### Checklist từng phần

**P0 — Chuẩn bị** (anh làm, Claude hướng dẫn) — ✔ **XONG 22/12/2026**
- ☑ Google Cloud Console → *OAuth consent screen*: loại **External**, tên app "Đọc TCVN", chế độ **Testing**, thêm Gmail của anh vào *Test users*.
- ☑ *Credentials → Create credentials → OAuth client ID*, loại **Web application**; *Authorized JavaScript origins*: `http://localhost:5173`, `https://rugaovina2208.github.io`.
- ☑ Bật quyền `drive.appdata` trong consent screen (*Data access → Add scopes*).
- ☑ Đưa Client ID cho webapp: thêm `VITE_GOOGLE_CLIENT_ID=…` vào `.env.local` **và** secret cùng tên trên GitHub (Client ID không phải bí mật như mật khẩu, nhưng vẫn để chung chỗ với API key cho gọn).
- ☑ Kiểm tra thư mục `D:\TCVN` vẫn đủ 40 PDF (cho P3, P5). → có 40 PDF.

**P1 — Nền dữ liệu phiên bản 2** — ✔ **XONG 22/12/2026**
- ☑ Cấu trúc `tcvn.progress.v2`: trang đã xem, trang hiện tại, đã xong, dấu trang, ghi chú — mỗi mục có thời điểm sửa; xoá = đánh dấu "đã xoá".
- ☑ Tự chuyển dữ liệu V01 (`tcvn.progress.v1`) sang v2 khi mở webapp; giữ bản v1 thêm 30 ngày để phòng.
- ☑ Hàm khớp dữ liệu + kiểm thử: dấu trang xoá ở máy A không sống lại; "Đặt lại" ở máy A thắng trang đã xem cũ ở máy B; trang đã xem ở 2 máy được cộng dồn.
- ☑ Sao lưu định dạng mới; nhập được cả file V01 (thử bằng `tien-do-doc-tcvn-2026-12-22.json`).
- ☑ Commit + push.

**P2 — Đồng bộ qua Google Drive** — ✔ **XONG 22/12/2026**
- ☑ Nút đăng nhập / đăng xuất, tên tài khoản; không đăng nhập thì chạy như V01.
- ☑ Đọc / ghi file tiến độ trong `appDataFolder`; tự đồng bộ khi mở, khi ẩn tab, mỗi vài phút; dùng hàm khớp của P1.
- ☑ Biểu tượng trạng thái đồng bộ; mất mạng thì chờ, có mạng tự gửi.
- ☑ Anh thử: đọc trên máy tính → mở điện thoại thấy đúng trang; thêm dấu trang ở điện thoại → máy tính thấy; xoá ở máy tính → điện thoại cũng mất.
- ☑ Commit + push.

**P3 — Tìm trong nội dung** — ✔ **XONG 22/12/2026**
- ☑ Script `npm run text` (pdfjs-dist chạy bằng Node): trích chữ từng trang → `public/data/text/`; báo cáo: số trang có chữ, số trang scan, dung lượng, theo từng tài liệu.
- ☑ Thư viện: công tắc "Tìm trong nội dung"; kết quả theo tài liệu → trang → đoạn trích tô vàng; bấm mở đúng trang.
- ☑ Chỉ tải dữ liệu chữ khi bật chế độ này; có thanh "Đang tải dữ liệu tìm kiếm…".
- ☑ Cập nhật hướng dẫn "Thêm tài liệu mới" trong README: chạy thêm `npm run text`.
- ☑ Commit + push.

**P4 — Lớp chữ + tìm trong tài liệu** — ✔ **XONG 22/12/2026**
- ☑ Lớp chữ trên các trang đang hiện (bôi chọn, chép được); không làm chậm lật trang trên iPhone.
- ☑ Ô tìm trong tài liệu, tô vàng kết quả, nút trước / sau, đếm "3 / 17"; mở từ kết quả của P3 thì tự tô từ khoá.
- ☑ Commit + push.

**P5 — OCR bản scan** — ✔ **XONG 22/12/2026**
- ☑ Script `npm run ocr`: Tesseract tiếng Việt cho các trang scan, chạy trên máy anh, làm tiếp được nếu bị ngắt giữa chừng; ghi thời gian ước tính.
- ☑ Ghép kết quả vào dữ liệu chữ; kết quả từ OCR có nhãn "chữ nhận dạng, có thể sai".
- ☑ Commit + push.

**P6 — Ghi chú / tô sáng** — ✔ **XONG 23/12/2026**
- ☑ Khoanh vùng tô sáng (chuột + ngón tay), bôi chữ để tô; chọn màu; thêm ghi chú.
- ☑ Bảng "Ghi chú" trong trình đọc: theo trang, nhảy tới, sửa, xoá.
- ☑ Ghi chú vào đồng bộ (P2) + sao lưu (P1); thử 2 máy (anh đã thử: hiện trên iPhone).
- ☑ (B) Số ghi chú + lọc "Có ghi chú" ở Thư viện; xuất ghi chú ra văn bản.
- ☑ Commit + push.

**P7 — Đọc offline (PWA)** — ✔ **XONG 23/12/2026**
- ☑ Cài được như ứng dụng (máy tính: biểu tượng cài trên thanh địa chỉ; iPhone: Chia sẻ → Thêm vào MH chính). Anh đã thử trên iPhone: đúng.
- ☑ Lưu / xoá bản offline từng tài liệu, dấu ✓ + lọc "Đã lưu offline", xem dung lượng.
- ☑ Tắt mạng: mở được webapp, đọc được tài liệu đã lưu, tiến độ lưu tạm rồi tự đồng bộ khi có mạng.
- ☑ Báo "Có phiên bản mới — Tải lại".
- ☑ Commit + push.

**P8 — Văn bản thay thế / liên quan** (mức B) — ➜ **CHUYỂN SANG V03** (anh chốt 23/12/2026), các mục dưới làm ở V03
- ☑ Chốt lại: chuyển V03.
- ☐ Anh điền `data/relations.json` (Claude soạn mẫu + hướng dẫn).
- ☐ Nhãn "Đã bị thay thế bởi …", mục "Văn bản liên quan".
- ☐ Commit + push.

**P9 — Kiểm thử**
- ☑ Phiếu thử `KIEM_THU_V02.md` (Claude soạn): máy tính + iPhone, đồng bộ 2 máy, tìm nội dung, ghi chú, offline (tắt mạng / chế độ máy bay).
- ☑ Claude tự thử trên bản web thật: 59 mục, đều đạt.
- ☑ Anh thử theo phiếu: 15 bước đều đạt (bước 14 có lỗi, đã sửa và thử lại).
- ☑ Commit + push.

**P10 — Phát hành V02**
- ☑ README: đăng nhập / đồng bộ, tìm nội dung, ghi chú, cài ứng dụng & offline.
- ☑ Rà lại giới hạn API key và OAuth origins (chỉ localhost + github.io).
- ☑ Nhãn phiên bản `v0.2.0`.

---

## 4. Tiến độ dự kiến

Giả định như V01: 1 phần mỗi ngày làm việc. (V01 thực tế xong cả 9 phần trong 1 ngày 22/12/2026, nên lịch này là mức an toàn.) Nghỉ Tết Dương lịch 01/01/2027.

| Tuần | Ngày | Phần | Kết quả kiểm được |
|---|---|---|---|
| 1 | T4 23/12/2026 | **P0** Chuẩn bị | Có OAuth Client ID trong `.env.local` + GitHub secret |
| 1 | T5 24/12 | **P1** Dữ liệu v2 | Dữ liệu V01 chuyển sang v2 không mất; kiểm thử khớp dữ liệu đạt |
| 1 | T6 25/12 | **P2** Đồng bộ (phiên 1) | Đăng nhập, lưu lên Drive |
| 2 | T2 28/12 | **P2** Đồng bộ (phiên 2) | Máy tính ↔ iPhone khớp tiến độ |
| 2 | T3 29/12 | **P3** Tìm nội dung | Gõ "lớp bê tông bảo vệ" ra đúng trang trong TCVN 5574 |
| 2 | T4 30/12 | **P4** Tìm trong tài liệu | Ctrl+F trong trình đọc, tô vàng, trước / sau |
| 2 | T5 31/12 | **P5** OCR (nếu cần) | Bản scan tìm được chữ |
| — | T6 01/01/2027 | Nghỉ | — |
| 3 | T2 04/01/2027 | **P6** Ghi chú | Tô sáng + ghi chú, thấy ở cả 2 máy |
| 3 | T3 05/01 | **P7** Offline | Chế độ máy bay vẫn đọc được tài liệu đã lưu |
| 3 | T4 06/01 | **P8** Văn bản liên quan (B) | Nhãn "Đã bị thay thế" |
| 3 | T5 07/01 | **P9** Kiểm thử | Phiếu thử V02 không lỗi |
| 3 | T6 08/01 | **P10** Phát hành | **V02 — `v0.2.0`** |

**Dự phòng:**
- Nếu P3 báo không có trang scan → bỏ P5, sớm 1 ngày.
- Nếu cần gọn: bỏ P8 và các mục mức **B** (V-25, V-33, V-35, V-44), tiết kiệm khoảng 2 phiên.
- Rủi ro lớn nhất: **P2** (đăng nhập Google, khớp dữ liệu) — đã dành 2 phiên.

---

## 5. Nhật ký lỗi / thay đổi

| Ngày | Phần | Nội dung | Trạng thái |
|---|---|---|---|
| 22/12/2026 | — | Lập kế hoạch V02: 1 người dùng; đồng bộ qua Google Drive `appDataFolder`; tìm nội dung + OCR; ghi chú / tô sáng; offline (PWA); C-06 để mức B ở P8; C-04 để V03 | Xong |
| 22/12/2026 | P0 | Claude kiểm tra: Client ID trong `.env.local` đúng dạng; Google chấp nhận đăng nhập từ `localhost:5173` và `rugaovina2208.github.io`, chặn trang lạ; `D:\TCVN` đủ 40 PDF. Chưa kiểm được (sẽ thấy ở P2): quyền `drive.appdata`, test user, secret trên GitHub | Xong |
| 22/12/2026 | P1 | Dữ liệu v2 (`tcvn.progress.v2`) + tự chuyển từ V01 + hàm khớp `mergeData` (20 kiểm thử mới, tổng 38). Quyết định: nhập file sao lưu = **khôi phục** (thắng cả lần "Đặt lại" / "Xoá dấu trang" làm sau khi xuất file — giữ như V01); còn khớp giữa 2 máy (P2) thì lần sửa sau cùng thắng. Thử thật: dữ liệu V01 trong trình duyệt chuyển sang v2 không mất; file `tien-do-doc-tcvn-2026-12-22.json` nhập được 2 tài liệu | Xong |
| 22/12/2026 | P2 | Người dùng thử trên iPhone: bấm Đăng nhập Google thì cửa sổ "Sign In - Google Accounts" trắng trơn. Nguyên nhân: link mở trong trình duyệt nhúng của ứng dụng chat (Zalo…) — Google chặn đăng nhập trong các trình duyệt này. Sửa: webapp tự nhận ra trình duyệt nhúng (Zalo, Messenger/Facebook, Instagram, TikTok, Line, WebView không có chữ "Safari") và thay nút đăng nhập bằng hướng dẫn "⋯ → Mở bằng trình duyệt" + nút Chép link. Lưu ý: tiến độ trong trình duyệt của Zalo và trong Safari là 2 nơi lưu riêng | Xong (người dùng thử bằng Safari: đồng bộ máy tính ↔ iPhone đúng) |
| 22/12/2026 | P3 | `npm run text` trích chữ 40 PDF (≈7 giây, 2,4 MB). Kết quả: **21 tài liệu có chữ** (952 trang); **16 tài liệu là bản scan** (không có lớp chữ, 849 trang); **3 tài liệu chữ bị mã hoá lạ** (TCVN 9395, 9393, 9361 — font tự mã hoá, chữ trích ra vô nghĩa → coi như scan); 9 tài liệu có vài trang scan (bìa, hình). Sửa trong script: ghép các ký tự rời theo toạ độ (nhiều PDF lưu từng chữ cái riêng); đổi font cũ TCVN3 (.VnTime) sang Unicode (TCVN 4453, 5637). Claude chỉ xem số liệu thống kê, không đọc chữ. Thư viện: công tắc "Tìm trong nội dung", chỉ tải dữ liệu khi bật; tìm ≈6 ms/lần gõ. **→ P5 (OCR) cần làm: 19 tài liệu, ≈1.000 trang.** | Xong |
| 22/12/2026 | P4 | Trình đọc: lớp chữ trong suốt của PDF.js trên các trang đang hiện (vẽ **sau** ảnh trang nên không làm chậm lật trang); đo bằng điểm ảnh: 99,9% chữ in nằm trong lớp chữ, lệch 0 px. Ô tìm (nút 🔍 / Ctrl+F / F3): tìm đúng cụm, không dấu, qua xuống dòng; tô vàng, chỗ đang xem tô cam, "4 / 8", Enter / Shift+Enter, Esc đóng; không có đúng cụm thì tô từng từ. Mở từ Thư viện (`&q=`) tự tô từ khoá và nhảy tới kết quả đầu từ trang đó. Tài liệu font cũ TCVN3 (4453, 5637): tìm được, chép chữ tự đổi sang Unicode. Bản scan / chữ mã hoá lạ: báo rõ lý do. Bộ ghép chữ dùng chung với `npm run text` (`src/pagetext.js`, dữ liệu chữ xuất ra không đổi); thêm 8 kiểm thử. Chưa thử trên iPhone thật | Xong |
| 22/12/2026 | P4 (sửa) | Người dùng mở TCVN 4453 trên web: "Không kết nối được tới Google Drive — Failed to fetch". Nguyên nhân: Google **tạm chặn tải file từ mạng nhà** (trang "Sorry… your computer or network may be sending automated queries"), do hôm nay mở/tải PDF nhiều lần lúc thử nghiệm; đọc thông tin file vẫn được, chỉ tải nội dung bị chặn. Không phải lỗi code, thường tự hết sau vài giờ. Sửa: webapp nhận ra trường hợp này và báo đúng lý do + cách xử lý (đợi, dùng 4G, Mở trên Google Drive). Bản đọc offline (P7) sẽ giảm số lần tải lại | Xong |
| 22/12/2026 | P5 | `npm run ocr`: Tesseract tiếng Việt (tesseract.js, chạy bằng Node, không cần cài phần mềm), 300 dpi, 6 luồng; **958 trang scan trong ≈9 phút (0,5 giây/trang)**; lưu từng trang vào `data/ocr/` nên ngắt giữa chừng chạy lại làm tiếp; in thời gian còn lại. Kết quả: độ tin cậy 73–93% ở 19 tài liệu scan (số liệu thống kê giống tài liệu có chữ thật: ~80% từ có dấu, đủ từ thông dụng); bỏ các trang tin cậy < 50% (trang hình vẽ / bảng trong TCVN 8790, 7201, 6477). Dùng được **913 trang OCR, 40/40 tài liệu tìm được trong nội dung** (dữ liệu chữ 4,5 MB). Thư viện: kết quả ở trang OCR có nhãn vàng "chữ nhận dạng, có thể sai". Trình đọc: tài liệu scan tìm theo chữ OCR — nhảy đúng trang nhưng không tô được vị trí. `npm run text` chạy lại vẫn giữ chữ OCR. Claude chỉ xem số liệu, không đọc chữ | Xong |
| 23/12/2026 | P6 | Tô sáng: bôi chữ → thanh 4 màu (vàng, xanh lá, xanh dương, hồng) → tô (đo: vùng tô phủ 100% chữ đã bôi); nút ✎ khoanh vùng bằng chuột / ngón tay (dùng được bản scan). Vị trí lưu theo tỉ lệ trang → đúng ở mọi mức phóng to, mọi máy. Bấm vùng tô → ô ghi chú (đổi màu, viết, xoá; điện thoại: ô nằm ở cuối màn hình). Bảng bên phải: mục Ghi chú (nhảy tới + nháy sáng, sửa, xoá, **Xuất văn bản** .txt). Thư viện: dấu ✎ số ghi chú + lọc "Có ghi chú" (`nt=1`). Dữ liệu `notes` trong tiến độ v2 → tự đồng bộ (bản sửa sau cùng thắng, xoá = đánh dấu) + nằm trong file sao lưu; 7 kiểm thử mới (có khớp 2 máy). Chưa thử thật trên 2 máy / iPhone | Xong |
| 23/12/2026 | P6 (sửa) | Anh thử 2 máy: ghi chú không hiện trên iPhone. Dựng lại được 2 lỗi: (1) tab mở sẵn không tự tải thay đổi từ Drive; (2) phiên Google hết hạn (~1 giờ) mà webapp vẫn báo "Đã đồng bộ", điện thoại chỉ có chấm đỏ nhỏ. Sửa: tải về khi quay lại tab + mỗi phút khi đang xem; dải nhắc "Đăng nhập lại" trong Trình đọc; Thư viện trên điện thoại hiện chữ "Đăng nhập lại". Đã thử với Drive giả lập | Xong (anh đã thử 2 máy, đúng) |
| 23/12/2026 | P7 | Cài được như ứng dụng (biểu tượng, manifest); service worker tự viết (tạo lúc build, có mã kiểm tra từng file) giữ webapp trong máy; nút ⤓ / ✓ lưu, xoá từng tài liệu; tự giữ 5 tài liệu vừa mở (≤ 100 MB); lọc "Đã lưu offline" (`off=1`); khung dung lượng + xoá tất cả; báo mất mạng; báo "Có phiên bản mới — Tải lại". Trình đọc ưu tiên bản trong máy → đỡ tải lại từ Google. Đã thử trên bản build với **máy chủ tắt hẳn**: mở được Thư viện, tài liệu có chữ + bản scan, ghi tiến độ, tìm trong nội dung; cập nhật phiên bản không mất bản đã lưu. Anh đã thử trên iPhone: đúng | Xong |
| 23/12/2026 | P8 | Anh chốt chuyển C-06 (văn bản thay thế / liên quan) sang V03 | Chuyển V03 |
| 23/12/2026 | P9 | Claude tự thử trên bản web thật bằng Edge (chuột, phím, ngón tay mô phỏng; 2 máy với Google Drive giả lập): 59 mục, đều đạt, không thấy lỗi chức năng. Sửa chữ: đã bật đồng bộ mà vẫn ghi "Tiến độ chỉ lưu trên trình duyệt này". Soạn phiếu thử `KIEM_THU_V02.md` cho phần cần máy thật | Xong: anh thử 15 bước, đạt hết |
| 23/12/2026 | P9 | Anh báo lỗi bước 14: ghi chú viết lúc máy bay không sang máy tính. Dựng 6 trường hợp có mạng lại, bản cũ hỏng 4: yêu cầu bị treo chặn các lần gửi sau; máy vẫn báo "mất mạng" dù đã có mạng; phần đăng nhập Google chưa tải sẵn (iPhone dễ chặn cửa sổ). Đã sửa `src/sync.js`, thêm dòng "chưa gửi lên Drive" ở ô ☁ | Đã sửa, anh thử lại trên iPhone: đã sang |
| 23/12/2026 | P10 | Cập nhật README cho V02 (thêm mục Đồng bộ, viết lại Sao lưu). Key: thử từ ngoài, chỉ github.io và máy tính của anh dùng được; anh đã rà API được phép và OAuth origins. Chặn file sao lưu cá nhân khỏi GitHub (`.gitignore`). Gắn nhãn `v0.2.0` | Phát hành V02 |
