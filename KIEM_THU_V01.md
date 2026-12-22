# Phiếu thử Đọc TCVN V01 (Phần P7)

Làm theo 6 bước dưới đây, **một lượt trên máy tính, một lượt trên điện thoại**.
Bước nào đúng như "Kết quả đúng" thì đánh ☑. Bước nào khác thì ghi vào mục **C. Ghi lỗi** ở cuối file
(hoặc nhắn thẳng cho Claude). Không cần đúng chữ, chỉ cần mô tả đã làm gì và thấy gì.

---

## A. Chuẩn bị

### Máy tính
1. Mở PowerShell trong thư mục dự án, chạy:
   ```powershell
   npm run dev
   ```
2. Mở **Chrome hoặc Edge** tại `http://localhost:5173`.

### Điện thoại (cùng mạng Wi-Fi với máy tính)
1. Trên máy tính, dừng lệnh cũ (Ctrl + C) rồi chạy:
   ```powershell
   npm run dev:lan
   ```
   Lần đầu Windows có thể hỏi cho phép **Node.js** truy cập mạng. Chọn cho phép với **mạng riêng (Private)**.
2. Dòng `Network:` trên màn hình cho biết địa chỉ, ví dụ `http://192.168.1.237:5173`.
   Gõ đúng địa chỉ đó vào trình duyệt trên điện thoại.
3. **Cho API key chạy được ở địa chỉ này.** Hiện key chỉ cho phép `localhost:5173`, nên trên điện thoại
   Thư viện vẫn hiện nhưng mở tài liệu sẽ báo lỗi "API key bị chặn".
   - Vào Google Cloud Console → *APIs & Services* → *Credentials* → bấm vào API key của webapp.
   - Mục *Website restrictions* → **Add**: `http://192.168.1.237:5173/*` (đổi số IP cho đúng với dòng `Network:`).
   - Lưu lại, chờ khoảng 1–5 phút rồi thử lại.
   - Đến Phần P8 (đưa lên web) sẽ xoá dòng này và thêm tên miền thật.

> Địa chỉ IP do router cấp nên có thể đổi sau khi khởi động lại máy. Nếu đổi thì sửa lại dòng trong API key.

---

## B. Kịch bản 6 bước

Trước khi bắt đầu: lần đầu dùng nên thấy **0/40 đã đọc xong · 0 đang đọc**.

| Bước | Làm gì | Kết quả đúng | Máy tính | Điện thoại |
|---|---|---|---|---|
| **1. Mở thư viện** | Mở webapp. | Thấy danh sách 40 tài liệu, dòng tổng quan "x/40 đã đọc xong · y đang đọc". Điện thoại: hiện dạng thẻ, có hàng chip lọc dưới ô tìm. | ☑ | ☑ |
| **2. Tìm / lọc** | Gõ lần lượt `coc khoan nhoi`, `4453`, `4453:1995`, `be tong`. Thử thêm bộ lọc Lĩnh vực, Loại, Năm, Trạng thái, rồi bấm **Xoá lọc**. | Ra đúng tài liệu ngay khi gõ, chữ trùng được tô vàng. Số bên cạnh mỗi mục lọc thay đổi theo. Gõ `xyz` thì hiện "Không tìm thấy tài liệu nào". Điện thoại: bấm chip "Lĩnh vực ▾" thì khung lọc trượt lên, có nút "Xem N kết quả". | ☑ | ☑ |
| **3. Chọn TCVN** | Bấm vào dòng (thẻ) **TCVN 5574:2018**. | Mở Trình đọc, có thanh tải %; tải xong hiện trang 1. Số trang **193**. | ☑ | ☑ |
| **4. Đọc PDF** | Lật trang (nút ‹ ›, máy tính thêm phím ← →), gõ số trang **34** vào ô Trang rồi Enter (điện thoại: chạm vào "1 / 193"). Phóng to, thu nhỏ (điện thoại: chụm / xoè 2 ngón). Mở Mục lục / ảnh thu nhỏ, bấm 1 ảnh. Máy tính: bấm nút toàn màn hình hoặc phím **F**. | Trang hiện rõ, chuyển đúng trang. Phóng to không bị mờ lâu. Xoè nhỏ hết thì trang về vừa khổ màn hình. Toàn màn hình bật / tắt được (Esc để thoát). | ☑ | ☑ |
| **5. Đánh dấu** | Ở yên trang 34 khoảng **6 giây**. Mở bảng Tiến độ (nút biểu đồ ở máy tính, chữ "Dấu trang" ở điện thoại). Bấm nút dấu trang 🔖, đặt nhãn "Bảng 8", Lưu. Mở 1 tài liệu ngắn (vd TCVN 3116, 8 trang), đọc hết từng trang mỗi trang ~6 giây, rồi bấm **✓ Đã đọc xong**. | Bản đồ trang: ô 34 xanh (hoặc vàng vì đang ở). % tăng, "x/193 trang đã xem". Dấu trang "34 · Bảng 8" hiện trong danh sách, bấm vào thì nhảy về trang 34. TCVN 3116 xem đủ 8/8 thì có gợi ý "Đã đọc xong"; bấm xong thì trạng thái **Đã xong**, 100%. | ☑ | ☑ |
| **6. Tiếp tục** | Về Thư viện. Đóng hẳn trình duyệt, mở lại webapp. | Tổng quan: **1/40 đã đọc xong · 1 đang đọc**. Ô "Tiếp tục đọc" có TCVN 5574 "Trang 34/193". Bấm **Tiếp tục** thì mở đúng trang 34. | ☑ | ☑ |

### Thử thêm (nên làm trên máy tính)

| Việc | Kết quả đúng | Đạt |
|---|---|---|
| Thư viện → **Xuất file sao lưu** | Tải về file `tien-do-doc-tcvn-<ngày>.json`. Dòng nhắc sao lưu màu vàng biến mất. | ☐ |
| Mở bảng Tiến độ của TCVN 5574 → **Đặt lại tiến độ tài liệu này**, rồi về Thư viện → **Nhập file sao lưu**, chọn file vừa xuất | Sau khi đặt lại thì 5574 về "Chưa đọc". Nhập file xong thì 5574 lại là "Trang 34/193". | ☐ |
| Mở 1 tài liệu, rồi tắt Wi-Fi | Có báo "Mất kết nối mạng…", trang đang mở vẫn đọc tiếp được. Mở tài liệu khác thì hiện thẻ lỗi có nút **Thử lại**. Bật lại mạng, bấm Thử lại thì mở được. | ☐ |
| Mở webapp trong **tab ẩn danh** | Có dải vàng báo tiến độ sẽ mất khi đóng trang. | ☐ |
| Gửi một link đang lọc (vd `…/#/?q=coc`) sang tab khác | Tab mới hiện đúng bộ lọc đó. | ☐ |

---

## C. Ghi lỗi

Ghi mỗi lỗi một dòng, Claude sẽ chép sang mục 5 của `KE_HOACH_V01.md` và sửa.

| # | Bước | Máy (máy tính / điện thoại, trình duyệt) | Đã làm gì | Thấy gì (nên kèm ảnh chụp màn hình) |
|---|---|---|---|---|
| 1 |  |  |  |  |
| 2 |  |  |  |  |
| 3 |  |  |  |  |

---

## D. Claude đã tự thử trước (22/12/2026)

Đã chạy đủ 6 bước trên trình duyệt giả lập ở các khổ 1366, 800, 741 và 375 px, gồm cả giả lập chụm 2 ngón.
Đã tìm ra và sửa 3 lỗi:

1. Khổ máy tính bảng dựng đứng (700–899 px): cột lọc chiếm hết đầu trang, phải cuộn mới thấy danh sách.
   → Khổ này giờ dùng bố cục điện thoại (chip + khung lọc trượt lên + thẻ).
2. Tài liệu dài, đã xem 1/193 trang: trạng thái là "Đang đọc" nhưng hiện **0%**.
   → Đã xem ít nhất 1 trang thì hiện tối thiểu 1%.
3. Tải lại trang (F5) khi đang đọc: nút "← Thư viện" về danh sách đầy đủ, mất bộ lọc đang dùng.
   → Giờ nhớ bộ lọc trong suốt phiên làm việc.

**Claude không tự thử được, cần anh/chị thử:** máy điện thoại thật (chụm ngón thật, mạng 4G),
nút toàn màn hình trên Chrome / Edge thật, tải / chọn file sao lưu.
