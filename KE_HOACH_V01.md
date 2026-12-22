# Webapp Đọc TCVN — Kế hoạch V01

> File này là "bản đồ" của dự án. Mỗi phiên làm việc với Claude bắt đầu bằng câu:
> **"Đọc KE_HOACH_V01.md, làm Phần X."** — và kết thúc bằng việc đánh dấu ☑ vào checklist của phần đó.

Wireframe: https://claude.ai/artifact/DqJ3qAEXXqYQ9GV4mZxrvU

---

## 1. Các quyết định đã chốt (21/12/2026)

| # | Nội dung | Quyết định |
|---|---|---|
| Q1 | Tính tiến độ | Tự động đếm trang đã xem; % = số trang đã xem / tổng số trang của tài liệu |
| Q2 | Nơi lưu tiến độ | Lưu tạm ngay trên trình duyệt (localStorage), không cần đăng nhập, không có máy chủ |
| Q3 | Tìm kiếm | Theo thông tin văn bản: số hiệu, tên, năm, nhóm (lĩnh vực), loại |
| Q4 | Nguồn file PDF | Giữ file trên Google Drive, webapp đọc theo link Drive |

### Hệ quả kỹ thuật cần biết

- **Q1 + Q4:** Nếu chỉ nhúng trang xem trước của Google Drive (`/preview`), webapp **không biết** người dùng đang ở trang nào, nên không đếm tiến độ được.
  → Giải pháp: webapp tự hiển thị PDF bằng **PDF.js**, tải nội dung file qua **Google Drive API** bằng một API key, dạng `https://www.googleapis.com/drive/v3/files/<ID>?alt=media&key=<API_KEY>`.
  - Điều kiện 1: các file phải chia sẻ **"Bất kỳ ai có đường liên kết – Người xem"**.
  - Điều kiện 2: API key chỉ được dùng cho Drive API, và chỉ chạy được từ tên miền của webapp.
- **Hiện trạng Drive (kiểm tra 21/12/2026):**
  - Thư mục của bạn có đủ 40 PDF và sheet `TCVN_VTV`.
  - Hầu hết file đang ở chế độ **riêng tư**; chỉ một số file (vd `001. TCVN 4055-2012`) đã mở link.
  - Ngoài ra có một bản sao khác trong một Drive dùng chung mà người khác chia sẻ cho bạn.
  - V01 dùng **thư mục của bạn**.
- **Q2 (lưu tạm):** tiến độ gắn với từng trình duyệt trên từng thiết bị.
  - Xoá dữ liệu trình duyệt hoặc dùng tab ẩn danh thì mất tiến độ.
  - Máy tính và điện thoại không đồng bộ với nhau.
  - → Có thêm tính năng **Xuất/Nhập file sao lưu** (F-34) để không mất dữ liệu.
- **Q3:** tìm theo thông tin văn bản (metadata), nên các file bản scan không gây ảnh hưởng gì.
- **Số trang:** đếm sẵn từ bản PDF trong `D:\TCVN` bằng script, nên thư viện hiện được % tiến độ ngay cả khi chưa mở file.

### Công nghệ đề xuất (gọn, ít tốn lượt dùng Claude)

| Hạng mục | Chọn |
|---|---|
| Khung dự án | Vite + JavaScript thuần (không framework) |
| Hiển thị PDF | pdfjs-dist (PDF.js) |
| Dữ liệu danh mục | `public/data/documents.json`, sinh tự động bằng script |
| Lưu tiến độ | localStorage (key `tcvn.progress.v1`) |
| Tìm kiếm | Tự viết: chuẩn hoá bỏ dấu tiếng Việt + so khớp nhiều trường |
| Triển khai | GitHub Pages hoặc Netlify (miễn phí, có HTTPS) |
| Quản lý mã | Git + GitHub |

---

## 2. Danh sách tính năng đầy đủ

Mức ưu tiên: **A** = bắt buộc cho V01 · **B** = nên có trong V01 (làm nếu còn lượt dùng) · **C** = để V02.

### 2.1 Dữ liệu & danh mục

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| F-01 | Script quét `D:\TCVN`, tách từ tên file: số thứ tự, loại (TCVN/QCVN/NĐ/VBHN), số hiệu, năm, tên | A | P1 |
| F-02 | Gán nhóm (lĩnh vực) cho từng tài liệu: 6 nhóm, sửa được trong 1 file cấu hình | A | P1 |
| F-03 | Đếm số trang từng PDF, ghi vào danh mục | A | P1 |
| F-04 | Ghép Drive file ID theo tên file → `documents.json` | A | P1 |
| F-05 | Kiểm tra lỗi danh mục: thiếu ID, trùng tên, tên sai quy ước | A | P1 |
| F-06 | Thêm tài liệu mới: chép PDF lên Drive + `D:\TCVN`, chạy lại script | A | P1 |
| F-07 | Kiểm tra số trang lúc mở file; nếu lệch thì tự sửa theo file thật | B | P5 |

### 2.2 Thư viện

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| F-10 | Bảng tài liệu: STT, số hiệu, tên, nhóm, năm, số trang, % tiến độ, trạng thái | A | P2 |
| F-11 | Dải "Tiếp tục đọc": 3 tài liệu đọc gần nhất, mở thẳng trang dở | A | P2 / P5 |
| F-12 | Tổng quan: đã đọc xong x/40, đang đọc y | A | P2 / P5 |
| F-13 | Bấm 1 dòng → mở Trình đọc đúng trang dở | A | P2 |
| F-14 | Đếm số tài liệu cạnh từng mục lọc | B | P3 |

### 2.3 Tìm kiếm & bộ lọc

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| F-20 | Ô tìm một dòng: số hiệu, tên, năm, nhóm, loại | A | P3 |
| F-21 | Gõ không dấu vẫn ra ("be tong", "coc khoan nhoi"); gõ "4453", "4453-1995", "4453:1995" đều ra | A | P3 |
| F-22 | Kết quả lọc ngay khi gõ, tô sáng chữ trùng | A | P3 |
| F-23 | Lọc theo trạng thái đọc: Tất cả / Đang đọc / Chưa đọc / Đã xong | A | P3 |
| F-24 | Lọc theo loại văn bản (chọn nhiều) | A | P3 |
| F-25 | Lọc theo nhóm (lĩnh vực) (chọn nhiều) | A | P3 |
| F-26 | Lọc theo năm ban hành: khoảng năm | A | P3 |
| F-27 | Sắp xếp: đọc gần đây, STT, năm mới nhất, % tiến độ | A | P3 |
| F-28 | Nút Xoá lọc + chip bộ lọc đang bật | A | P3 |
| F-29 | Giữ tìm/lọc trên URL (gửi link, F5 không mất) | B | P3 |
| F-2A | Phím tắt `/` để nhảy vào ô tìm | B | P3 |

### 2.4 Trình đọc PDF

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| F-40 | Tải PDF từ Google Drive, hiển thị bằng PDF.js, có thanh tải % | A | P4a |
| F-41 | Cuộn dọc liên tục, chỉ vẽ các trang gần màn hình (file 35 MB vẫn mượt) | A | P4a |
| F-42 | Trang trước/sau, nhập số trang, phím ← → | A | P4a |
| F-43 | Phóng to/thu nhỏ, vừa khổ ngang | A | P4a |
| F-44 | Báo lỗi dễ hiểu: mất mạng, file chưa chia sẻ, sai ID | A | P4a |
| F-45 | Mục lục (nếu PDF có); không có thì hiện dải ảnh thu nhỏ các trang | B | P4b |
| F-46 | Toàn màn hình | B | P4b |
| F-47 | Nút "Mở trên Google Drive" (dự phòng) | A | P4b |
| F-48 | Tìm chữ trong tài liệu (chỉ với PDF có lớp chữ) | C | V02 |

### 2.5 Tiến độ đọc (tự động, lưu tạm)

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| F-30 | Tự ghi nhận trang đã xem: trang hiện trên màn hình ≥ 5 giây | A | P5 |
| F-31 | % = số trang đã xem / tổng số trang; thanh % ở thư viện và trình đọc | A | P5 |
| F-32 | Tự lưu trang hiện tại; mở lại thì về đúng chỗ | A | P5 |
| F-33 | Trạng thái tự động: Chưa đọc → Đang đọc → Đã xong (≥ 95% thì gợi ý); nút "Đã đọc xong" và "Đặt lại" | A | P5 |
| F-34 | Xuất/Nhập file sao lưu tiến độ (.json) | A | P5 |
| F-35 | Bản đồ trang: ô xanh đã xem, ô vàng đang ở; bấm để nhảy trang | B | P5 |
| F-36 | Dấu trang có nhãn | B | P5 |
| F-37 | Lần đọc cuối (ngày giờ) | A | P5 |

### 2.6 Giao diện & vận hành

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| F-50 | Dùng tốt trên điện thoại (thư viện + trình đọc) | A | P6 |
| F-51 | Trạng thái tải / rỗng ("không tìm thấy tài liệu") / lỗi | A | P6 |
| F-52 | Thông báo nhỏ: "Tiến độ lưu trên trình duyệt này" + nhắc sao lưu | A | P6 |
| F-53 | Triển khai lên web có HTTPS, link cố định | A | P8 |
| F-54 | Hướng dẫn sử dụng + hướng dẫn thêm tài liệu (README) | A | P8 |

### 2.7 Để V02 (ngoài phạm vi V01)

| Mã | Tính năng |
|---|---|
| C-01 | Đăng nhập, đồng bộ tiến độ giữa nhiều thiết bị và nhiều người |
| C-02 | OCR các bản scan, tìm toàn văn trong nội dung |
| C-03 | Ghi chú / tô sáng trong trang |
| C-04 | Báo cáo tiến độ theo nhóm người dùng (cho CHT / phòng QA) |
| C-05 | Đọc offline (cài như ứng dụng – PWA) |
| C-06 | Cảnh báo tiêu chuẩn đã bị thay thế, liên kết văn bản liên quan |

---

## 3. Chia phần làm việc cho gói Claude Pro

**Nguyên tắc** (gói Pro có giới hạn lượt dùng, làm mới theo chu kỳ 5 giờ và theo tuần):

1. **Mỗi phần = 1 phiên mới.** Bấm New session, rồi gõ: `Đọc KE_HOACH_V01.md, làm Phần X`. Phiên mới không mang theo lịch sử dài, nên đỡ tốn lượt.
2. **Mỗi phần nhỏ, kết quả kiểm được ngay:** mở trình duyệt thấy chạy.
3. **Không cho Claude đọc nội dung PDF.** 230 MB PDF rất tốn lượt. Script tự đếm trang; Claude chỉ viết script.
4. **Cuối mỗi phần:** đánh dấu ☑ checklist trong file này + `git commit`. Hết lượt giữa chừng thì phiên sau làm tiếp từ mục chưa ☑.
5. Mỗi phần đều có **điểm dừng an toàn** (☐ đầu tiên chưa tick). Không bắt đầu phần mới khi phần cũ chưa xong.

| Phần | Nội dung | Tính năng | Ai làm chính | Ước lượng |
|---|---|---|---|---|
| **P0** | Chuẩn bị máy & Google Drive | — | Bạn (Claude hướng dẫn) | 1–2 giờ, ít lượt Claude |
| **P1** | Khởi tạo dự án + script danh mục `documents.json` | F-01…F-06 | Claude | 1 phiên |
| **P2** | Giao diện Thư viện (dữ liệu thật, chưa lọc) | F-10…F-13 | Claude | 1 phiên |
| **P3** | Tìm kiếm, bộ lọc, sắp xếp | F-14, F-20…F-2A | Claude | 1 phiên |
| **P4a** | Trình đọc: tải từ Drive, hiển thị, điều hướng, zoom | F-40…F-44 | Claude | 1 phiên |
| **P4b** | Trình đọc: mục lục / ảnh thu nhỏ, toàn màn hình, mở Drive | F-45…F-47 | Claude | ½–1 phiên |
| **P5** | Tiến độ tự động + lưu tạm + sao lưu | F-07, F-30…F-37, nối F-11, F-12 | Claude | 1–2 phiên |
| **P6** | Điện thoại + hoàn thiện giao diện | F-50…F-52 | Claude | 1 phiên |
| **P7** | Kiểm thử toàn bộ + sửa lỗi | — | Bạn thử, Claude sửa | 1 phiên |
| **P8** | Triển khai web + hướng dẫn | F-53, F-54 | Claude + Bạn | 1 phiên |

### Checklist từng phần

**P0 — Chuẩn bị** (bạn làm) — ✔ **XONG 22/12/2026**
- ☑ Cài Node.js (v26.15.1) và Git (2.56.1); đã khai báo tên/email Git.
- ☑ Tạo tài khoản GitHub (nếu chưa có).
- ☑ Google Drive: thư mục chứa 40 PDF → Chia sẻ → "Bất kỳ ai có đường liên kết – Người xem" (đã kiểm 40/40 file).
- ☑ Google Cloud Console:
  - tạo project và bật **Google Drive API**;
  - tạo **API key**, giới hạn chỉ cho Drive API;
  - giới hạn tên miền: `localhost` + tên miền webapp sau này.
- ☑ Lưu API key vào file `.env.local`. **Không dán key vào chat.** Đã thử: tải được PDF 001 từ `localhost:5173` (HTTP 200); gọi từ nơi khác bị chặn (403) → giới hạn key hoạt động đúng.

**P1 — Dự án + danh mục**
- ☑ Khởi tạo Vite, cấu trúc thư mục, `git init`, `.gitignore` (loại `.env.local`). `npm run dev` chạy ở cổng 5173 (cố định, `strictPort`).
- ☑ Script `scripts/build-catalog.mjs`: quét `D:\TCVN`, tách tên, đếm trang (pdf-lib). 40 tài liệu, 1910 trang.
- ☑ File `data/groups.json`: gán 6 nhóm cho 40 tài liệu.
- ☑ Ghép Drive ID: Claude liệt kê thư mục Drive qua connector → `data/drive-ids.json` (40/40; đã kiểm bằng API key: đúng tên + đúng dung lượng).
- ☑ Sinh `public/data/documents.json` + báo cáo lỗi danh mục: "Lỗi: không có". (023 VBHN 03-BXD: năm lấy từ `data/overrides.json` — ban hành 20/01/2026.)
- ☑ Commit.

> **Thêm tài liệu mới (F-06):** chép PDF vào `D:\TCVN` và thư mục Drive (đặt tên đúng quy ước `041. TCVN xxxx-yyyy - TÊN.pdf`, mở link "Bất kỳ ai có đường liên kết") → thêm dòng tên file + Drive ID vào `data/drive-ids.json` → thêm STT vào nhóm trong `data/groups.json` → chạy `npm run catalog`. Báo cáo cuối lệnh phải ghi "Lỗi: không có".

**P2 — Thư viện**
- ☑ Khung trang: thanh trên, cột lọc (chưa hoạt động), vùng chính. Mã: `src/views/library.js`, `src/style.css`.
- ☑ Bảng 40 tài liệu từ `documents.json` (STT, số hiệu, tên, lĩnh vực, năm, trang, % tiến độ, trạng thái).
- ☑ Dải "Tiếp tục đọc" + tổng quan: dữ liệu giả trong `src/progress.js` (có dải báo "minh hoạ"); P5 thay phần bên trong, giữ nguyên các hàm.
- ☑ Bấm dòng → chuyển sang `#/doc/<id>` (id dạng `tcvn-5574-2018`); trang tạm `src/views/reader.js` chờ P4a.
- ☑ Commit.

**P3 — Tìm & lọc**
- ☑ Hàm bỏ dấu + chuẩn hoá số hiệu (`4453:1995` = `4453-1995`): `src/search.js`.
- ☑ Ô tìm lọc tức thì, tô sáng; phím tắt `/`, phím Esc xoá ô tìm.
- ☑ Lọc trạng thái, loại, nhóm, năm; đếm số lượng (theo các bộ lọc khác đang bật); chip; Xoá lọc; báo "Không tìm thấy".
- ☑ Sắp xếp; giữ trạng thái trên URL (vd `#/?q=coc+khoan&nhom=be-tong,thep-son`), quay về từ tài liệu vẫn giữ bộ lọc.
- ☑ Kiểm tra với 15 câu tìm mẫu + tô sáng: `npm run test:search` → tất cả đúng.
- ☑ Commit.

**P4a — Trình đọc (lõi)**
- ☑ Tải PDF từ Drive API có thanh % (MB đã tải / tổng); báo lỗi rõ ràng: mất mạng, sai ID, chưa chia sẻ, API key bị chặn, quá lượt tải — kèm nút Thử lại + Mở trên Google Drive. Mã: `src/drive.js`, `src/views/reader.js`.
- ☑ Cuộn liên tục, chỉ vẽ trang gần màn hình (khoảng 2–3 trang cùng lúc), trang xa được giải phóng bộ nhớ.
- ☑ Trang trước/sau, nhập số trang (Enter), phím ← → và + −, zoom 50–400%, nút Vừa khổ; địa chỉ `#/doc/<id>?p=N` giữ trang khi F5.
- ☑ Thử với file nhỏ (TCVN 3116 – 8 trang) và file lớn (TCVN 5573 – 35 MB: tải ~4 giây, 97 trang, nhảy trang 50 / 97 mượt).
- ☑ Commit.

**P4b — Trình đọc (phụ)**
- ☑ Mục lục / ảnh thu nhỏ (`src/views/reader-sidebar.js`); toàn màn hình (nút + phím F); nút "Mở trên Drive". Ghi chú: cả 10 file có "mục lục" đều là nhãn tự sinh (tên ảnh scan, "Word Bookmarks") nên bị lọc bỏ → mọi tài liệu hiện tại mở tab "Trang" (ảnh thu nhỏ). Toàn màn hình chưa thử được trong khung trình duyệt của Claude (bị chặn) → kiểm ở P7 trên Chrome/Edge thật.
- ☑ Commit.

**P5 — Tiến độ**
- ☑ Module `progress.js`: đọc/ghi localStorage (key `tcvn.progress.v1`, có `version`), chế độ ẩn danh thì giữ tạm + cảnh báo; tự cập nhật giữa 2 tab. Kiểm thử: `npm run test:progress` (16 trường hợp).
- ☑ Theo dõi trang hiển thị ≥ 5 giây → đánh dấu đã xem (lật nhanh qua không tính); lưu trang hiện tại, mở lại tự về đúng trang. F-07: số trang lệch thì theo file thật.
- ☑ % và trạng thái tự động (Chưa đọc → Đang đọc → Đã xong), xem ≥ 95% thì gợi ý; nút Đã đọc xong (bấm lại để bỏ) / Đặt lại (giữ dấu trang); lần đọc cuối.
- ☑ Bản đồ trang (bấm ô để nhảy trang), dấu trang có nhãn (thêm/sửa/xoá) — bảng "Tiến độ của bạn": `src/views/reader-panel.js`.
- ☑ Nối dữ liệu thật vào bảng thư viện, dải Tiếp tục (mở thẳng trang dở), tổng quan, bộ lọc trạng thái; bỏ dải "minh hoạ".
- ☑ Xuất/Nhập sao lưu .json (khung "Sao lưu tiến độ" ở cột lọc Thư viện); nhập = gộp, không mất dữ liệu đang có.
- ☑ Commit.

**P6 — Điện thoại + hoàn thiện**
- ☑ Bố cục điện thoại cho 2 màn hình (theo wireframe bảng 3). Thư viện: chip lọc nhanh (Đang đọc · Lĩnh vực · Loại · Năm · Trạng thái), khung lọc trượt lên có nút "Xem N kết quả", bảng → thẻ, dải Tiếp tục vuốt ngang. Trình đọc: thanh dưới (‹ › · trang/% · Mục lục · Dấu trang · ✓ Xong), chụm 2 ngón để phóng to (xoè nhỏ thì tự về vừa khổ), chạm trang để đóng bảng nổi.
- ☑ Trạng thái tải / rỗng / lỗi; thông báo lưu tạm. Tải danh mục có vòng quay + màn lỗi có nút Thử lại; mất mạng khi đang đọc thì báo (tài liệu đã mở vẫn đọc được); nhắc "Tiến độ chỉ lưu trên trình duyệt này" khi chưa sao lưu ≥ 14 ngày (nút Để sau = 7 ngày); báo khi không ghi được tiến độ.
- ☑ Commit.

**P7 — Kiểm thử**
- ☑ Bạn dùng thử trên máy tính + điện thoại theo kịch bản 6 bước — phiếu thử: `KIEM_THU_V01.md` (Claude đã tự chạy trước 1 lượt, sửa 3 lỗi).
- ☑ Ghi lỗi vào mục 5 dưới đây; Claude sửa.
- ☑ Commit.

**P8 — Triển khai** — ✔ **XONG 22/12/2026**
- ☑ Đẩy lên GitHub, bật GitHub Pages: https://rugaovina2208.github.io/tcvn/ (kho công khai Rugaovina2208/tcvn, nhánh `main`; GitHub Actions tự build mỗi lần push, API key lấy từ secret `VITE_GDRIVE_API_KEY`).
- ☑ Thêm tên miền webapp vào giới hạn API key: `https://rugaovina2208.github.io/*` (đã xoá địa chỉ thử qua Wi-Fi 192.168.1.237; giữ localhost + 127.0.0.1 để chạy thử ở máy).
- ☑ README: cách dùng, cách thêm tài liệu, cách sao lưu tiến độ.
- ☑ Gắn nhãn phiên bản `v0.1.0`.

---

## 4. Tiến độ dự kiến

Giả định: làm 1 phần mỗi ngày làm việc, mỗi ngày 1 phiên Claude (khoảng 1–3 giờ). Nghỉ Tết Dương lịch 01/01/2027.

| Tuần | Ngày | Phần | Kết quả kiểm được |
|---|---|---|---|
| 1 | T2 21/12/2026 | Phân tích + wireframe + kế hoạch | ✔ Xong |
| 1 | T3 22/12 | **P0** Chuẩn bị | ✔ Xong 22/12 |
| 1 | T4 23/12 | **P1** Dự án + danh mục | `documents.json` đủ 40 tài liệu, đủ số trang + Drive ID |
| 1 | T5 24/12 | **P2** Thư viện | Mở localhost thấy bảng 40 tài liệu |
| 1 | T6 25/12 | **P3** Tìm & lọc | Gõ "coc khoan nhoi" ra đúng tài liệu |
| 2 | T2 28/12 | **P4a** Trình đọc lõi | Đọc được TCVN 5574 từ Drive, lật trang, zoom |
| 2 | T3 29/12 | **P4b** Trình đọc phụ | Mục lục / ảnh thu nhỏ, toàn màn hình |
| 2 | T4 30/12 | **P5** Tiến độ (phiên 1) | Đọc vài trang → % tăng, mở lại về đúng trang |
| 2 | T5 31/12 | **P5** Tiến độ (phiên 2) | Bản đồ trang, dấu trang, sao lưu |
| — | T6 01/01/2027 | Nghỉ | — |
| 3 | T2 04/01/2027 | **P6** Điện thoại + hoàn thiện | Dùng tốt trên điện thoại |
| 3 | T3 05/01 | **P7** Kiểm thử + sửa lỗi | Chạy hết kịch bản 6 bước không lỗi |
| 3 | T4 06/01 | **P8** Triển khai | Có link web công khai, HTTPS |
| 3 | T5–T6 07–08/01 | Dùng thử thực tế, sửa lỗi nhỏ | **Phát hành V01 — 08/01/2027** |

**Dự phòng:**
- Nếu hết lượt Pro trong tuần, mỗi phần lùi 1 ngày; còn 2 ngày đệm (07–08/01).
- Nếu cần gọn hơn: bỏ các mục mức **B**, tiết kiệm khoảng 1 phiên.

---

## 5. Nhật ký lỗi / thay đổi

| Ngày | Phần | Mô tả | Trạng thái |
|---|---|---|---|
| 22/12/2026 | P1 | Tên file VBHN 03-BXD không có năm → thêm `data/overrides.json` (ngày ban hành 20/01/2026, người dùng xác nhận) | Xong |
| 22/12/2026 | P2 | Sửa checklist: lệnh tick "Commit" ở P1 đã tick nhầm mục Commit của P3–P7 → đã bỏ tick lại | Xong |
| 22/12/2026 | P6 | Thư viện & Trình đọc gắn thêm bộ xử lý bấm mỗi lần mở lại màn hình (không gỡ khi rời đi) → sau vài lần qua lại, bấm chip năm bị bật rồi tắt ngay. Đã sửa: rời màn hình là gỡ hết | Xong |
| 22/12/2026 | P6 | Chưa thử được trên điện thoại thật (chỉ giả lập khổ 375 px, giả lập chụm 2 ngón). Cần thử ở P7: chụm phóng to, thanh dưới, khung lọc, mẹo chụm ngón, tải file 35 MB qua 4G | Chờ P7 |
| 22/12/2026 | P7 | Claude tự thử 6 bước (giả lập 1366/800/741/375 px). Khổ máy tính bảng dựng đứng 700–899 px: cột lọc chiếm hết đầu trang → dùng bố cục điện thoại cho khổ này | Xong |
| 22/12/2026 | P7 | Tài liệu dài xem 1/193 trang: "Đang đọc" nhưng hiện 0% → đã xem ≥ 1 trang thì tối thiểu 1% (thêm 1 kiểm thử) | Xong |
| 22/12/2026 | P7 | F5 khi đang đọc thì nút "← Thư viện" mất bộ lọc → nhớ bộ lọc trong phiên (sessionStorage) | Xong |
| 22/12/2026 | P7 | Phiếu thử cho người dùng: `KIEM_THU_V01.md`; lệnh `npm run dev:lan` để mở trên điện thoại cùng Wi-Fi (cần thêm địa chỉ IP vào giới hạn API key) | Xong (người dùng thử xong trên máy tính + iPhone, không còn lỗi) |
| 22/12/2026 | P7 | Người dùng báo: "không thấy lưu tiến độ đọc". Thực ra trang đang đọc vẫn được lưu, nhưng lật nhanh (chưa trang nào đứng đủ 5 giây) thì vẫn hiện "Chưa đọc 0%" và không có ở "Tiếp tục đọc" → người dùng chọn: đã lật qua trang 1 là "Đang đọc"; % vẫn chỉ đếm trang xem đủ 5 giây (thêm 1 kiểm thử). Lỗi phụ: `npm run dev` báo "Found another Vite dev process" vì máy chủ thử của Claude còn chạy → đã tắt | Xong |
| 22/12/2026 | P7 | Người dùng thử trên iPhone: trang PDF trắng, chỉ hiện số trang, nhưng vẫn tính 7% → (1) đổi sang bản PDF.js "legacy" chạy được trên trình duyệt cũ hơn (iPhone, trình duyệt trong Zalo/Messenger); (2) trang chưa vẽ được thì không tính là đã xem; (3) trang lỗi hiện dòng báo lỗi thay vì để trắng. Máy tính vẫn hiển thị đúng | Xong (người dùng xác nhận trang đã hiện trên iPhone) |
| 22/12/2026 | P8 | GitHub đặt nhánh mặc định là `main` (máy đang dùng `master`) → đổi tên nhánh thành `main` để GitHub Pages cho phép triển khai. Web lên lần đầu: Thư viện chạy, nhưng mở tài liệu bị chặn cho tới khi thêm `https://rugaovina2208.github.io/*` vào giới hạn API key | Xong |
| 22/12/2026 | P8 | Người dùng thử web thật trên điện thoại bằng 4G: chạy được | Xong |
