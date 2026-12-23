# Webapp Đọc TCVN — Kế hoạch V03

> Tiếp nối V02 (`v0.2.0`, web: https://rugaovina2208.github.io/tcvn/). Mỗi phiên làm việc bắt đầu bằng câu:
> **"Đọc KE_HOACH_V03.md, làm Phần X."** — và kết thúc bằng việc đánh dấu ☑ vào checklist của phần đó + `git commit` + `git push`.
> (Push lên `main` là web tự cập nhật sau 1–2 phút, nên mỗi phần phải chạy ổn ở máy trước rồi mới push.)

---

## 1. Các quyết định đã chốt (23/12/2026)

| # | Nội dung | Quyết định |
|---|---|---|
| Q1 | Ai dùng V03 | **Anh và vài đồng nghiệp, ai dùng riêng.** Mỗi người đăng nhập Gmail của mình, tiến độ và ghi chú nằm trong Drive của người đó. Không có máy chủ; anh **không** xem được tiến độ của người khác. |
| Q2 | Tình trạng hiệu lực của 40 tài liệu | **Claude tra trên trang công khai theo số hiệu, anh duyệt từng dòng.** Dòng chưa duyệt thì không hiện trên webapp. |
| Q3 | Tính năng thêm | Sổ ghi chú chung · Bộ tài liệu theo việc · Thêm tài liệu dễ hơn |
| Q4 | Không làm ở V03 | Kế hoạch đọc (hạn đọc, nhắc) · báo cáo tiến độ theo nhóm |

### Hệ quả kỹ thuật cần biết

- **Nhiều người dùng (Q1):**
  - Giữ chế độ **Testing** trên Google Cloud và thêm Gmail từng người vào *Test users* (tối đa 100 người). Không cần Google duyệt ứng dụng.
  - Ở chế độ này, quyền đã cấp cho webapp hết hạn sau **7 ngày**, nên thỉnh thoảng Google hỏi lại phần cho phép. Việc phải đăng nhập lại khoảng mỗi giờ **vẫn còn** như V02.
  - **Phải sửa trước khi mời đồng nghiệp:** hiện nay, nếu hai người lần lượt đăng nhập trên cùng một trình duyệt, tiến độ và ghi chú của hai người bị **gộp vào nhau**. V03 tách dữ liệu theo từng tài khoản.
  - Ai có link vẫn đọc được mà không cần đăng nhập, như hiện nay.
  - **Không ghi Gmail của đồng nghiệp vào kế hoạch hay mã nguồn**, vì kho mã công khai. Chỉ nhập trên Google Cloud.
- **Hiệu lực (Q2):**
  - Claude chỉ dùng số hiệu, tên và trang web công khai, **không mở PDF**. Mỗi dòng phải có đường dẫn nguồn và ngày tra.
  - Trang công khai có thể sai hoặc cập nhật chậm. Nhãn trên webapp để **nhắc kiểm tra lại**, không thay cho việc tra cứu chính thức trước khi áp dụng vào hồ sơ. Webapp ghi rõ "tra ngày …".
  - Tình trạng thay đổi theo thời gian: quá 6 tháng chưa tra lại thì webapp ghi chú là thông tin đã cũ.
- **Bộ tài liệu (Q3):**
  - Lưu thành **file riêng** trong vùng ẩn của Drive, không nhét vào file tiến độ. Lý do: máy nào còn chạy bản V02 sẽ bỏ mất phần dữ liệu nó không biết khi đồng bộ.
  - Mất mạng vẫn tạo, sửa được. Khớp 2 máy theo cách của V02 (có thời điểm sửa, xoá thì đánh dấu "đã xoá").
- **Xuất Word (Q3):** tạo file `.docx` ngay trong trình duyệt, không gửi ghi chú lên dịch vụ nào.
- **Thêm tài liệu (Q3):** lệnh đọc danh sách file trong thư mục Drive bằng API key sẵn có, nên không phải chép mã Drive bằng tay. Việc tải PDF lên Drive và bật chia sẻ **vẫn do anh làm**.

---

## 2. Danh sách tính năng V03

Mức ưu tiên: **A** = bắt buộc cho V03 · **B** = nên có (làm nếu còn lượt) · **C** = để V04.

### 2.1 Nhiều người dùng riêng

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| W-01 | Dữ liệu trên máy tách theo tài khoản: đổi người thì đổi dữ liệu, không trộn | A | P1 |
| W-02 | Dữ liệu V02 đang có của anh tự chuyển sang, không mất gì | A | P1 |
| W-03 | Đăng nhập lần đầu khi máy đã có dữ liệu chưa thuộc ai: hỏi "Đây là tiến độ của bạn?" trước khi gộp | A | P1 |
| W-04 | Đăng xuất: chọn giữ hay xoá dữ liệu trên máy này; còn ghi chú chưa gửi thì cảnh báo | A | P1 |
| W-05 | Gmail chưa được thêm: báo dễ hiểu "nhờ chủ webapp thêm Gmail của bạn" | A | P1 |
| W-06 | Trang hướng dẫn ngắn cho người mới (cài, đăng nhập, đọc offline), gửi được bằng link | B | P1 |

### 2.2 Hiệu lực, văn bản thay thế / liên quan (C-06)

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| W-10 | `data/hieu-luc.json`: tình trạng, thay thế bởi / cho, liên quan, nguồn, ngày tra, đã duyệt hay chưa | A | P2 |
| W-11 | Bảng duyệt `DUYET_HIEU_LUC.md`: 40 dòng, mỗi dòng có đường dẫn nguồn và mức chắc chắn | A | P2 |
| W-12 | Nhãn ở Thư viện và Trình đọc: đỏ "Đã bị thay thế bởi …", vàng "Hết hiệu lực một phần / cần kiểm tra" | A | P3 |
| W-13 | Mục "Văn bản liên quan" ở bảng bên; văn bản có trong thư viện thì bấm mở được, chưa có thì mở nguồn | A | P3 |
| W-14 | Lọc theo tình trạng hiệu lực ở Thư viện | B | P3 |

### 2.3 Sổ ghi chú chung

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| W-20 | Trang "Ghi chú": gom ghi chú, tô sáng, dấu trang của mọi tài liệu; bấm là mở đúng chỗ | A | P4 |
| W-21 | Tìm trong ghi chú (không dấu); lọc theo màu, tài liệu, lĩnh vực | A | P4 |
| W-22 | Đặt tên cho màu, ví dụ "Vàng = cần hỏi TVGS" | B | P4 |
| W-23 | Xuất Word phần đang lọc: số hiệu, trang, đoạn tô, ghi chú; đúng dấu tiếng Việt | A | P5 |
| W-24 | Vùng khoanh trên bản scan: chèn ảnh vùng đó vào file Word | B | P5 |

### 2.4 Bộ tài liệu theo việc

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| W-30 | Tạo, đổi tên, xoá bộ; thêm / bớt tài liệu từ Thư viện hoặc Trình đọc; sắp thứ tự | A | P6 |
| W-31 | Ghim trang cụ thể vào bộ, kèm nhãn (ví dụ "TCVN 9395 – tr. 12 – Bảng dung sai") | A | P6 |
| W-32 | Bộ tài liệu đồng bộ giữa các máy và nằm trong file sao lưu | A | P6 |
| W-33 | Nút "Lưu offline cả bộ": báo tổng dung lượng trước khi tải, tải lần lượt từng file | A | P7 |
| W-34 | Mở bộ trên điện thoại: danh sách nút to, dùng được khi mất mạng | A | P7 |
| W-35 | Gửi bộ cho đồng nghiệp bằng link; người nhận bấm "Thêm vào của tôi" (không kèm ghi chú cá nhân) | B | P7 |

### 2.5 Thêm tài liệu dễ hơn

| Mã | Tính năng | Mức | Phần |
|---|---|---|---|
| W-40 | Một lệnh `npm run them`: tìm PDF mới, tự lấy mã Drive theo tên file, cập nhật danh mục, trích chữ, OCR nếu là bản scan | A | P8 |
| W-41 | Thiếu gì báo rõ cách sửa: chưa tải lên Drive, chưa bật chia sẻ, tên file sai quy ước, chưa chọn lĩnh vực | A | P8 |
| W-42 | Hỏi lĩnh vực ngay trong lệnh, không phải mở file `groups.json` | A | P8 |
| W-43 | Chạy lại nhiều lần không sao; tài liệu cũ không bị làm lại | A | P8 |
| W-44 | Đánh dấu "Mới" ở Thư viện trong 14 ngày | B | P8 |

### 2.6 Để V04

| Mã | Tính năng |
|---|---|
| C-04 | Báo cáo tiến độ theo nhóm cho CHT / phòng QA (cần cơ sở dữ liệu dùng chung) |
| W-50 | Kế hoạch đọc: hạn đọc xong, chia số trang mỗi ngày, nhắc khi mở |
| W-51 | Giữ đăng nhập Google lâu hơn 1 giờ (cần một máy chủ nhỏ giữ phiên) |

---

## 3. Chia phần làm việc cho gói Claude Pro

**Nguyên tắc** (giữ như V02):
1. **Mỗi phần = 1 phiên mới:** `Đọc KE_HOACH_V03.md, làm Phần X`.
2. Mỗi phần nhỏ, kết quả kiểm được ngay trên `npm run dev`.
3. **Không cho Claude đọc nội dung PDF**, kể cả file chữ trích ra (`public/data/text/`). Script tự làm, Claude chỉ xem báo cáo tổng hợp.
4. Cuối mỗi phần: ☑ checklist + `git commit` + `git push`. Thêm file theo tên, không dùng `git add -A`.
5. Điểm dừng an toàn = ☐ đầu tiên chưa tick. Không bắt đầu phần mới khi phần cũ chưa xong.
6. Phần nào đổi cách lưu dữ liệu (**P1, P6**) thì **xuất file sao lưu trước** khi thử.

| Phần | Nội dung | Tính năng | Ai làm chính | Ước lượng |
|---|---|---|---|---|
| **P1** | Tách dữ liệu theo tài khoản | W-01…W-06 | Claude + anh thử | 1–2 phiên |
| **P2** | Tra hiệu lực 40 tài liệu | W-10, W-11 | Claude tra, **anh duyệt** | 1 phiên + khoảng 1 giờ của anh |
| **P3** | Nhãn thay thế, văn bản liên quan | W-12…W-14 | Claude | 1 phiên |
| **P4** | Sổ ghi chú chung | W-20…W-22 | Claude | 1 phiên |
| **P5** | Xuất Word | W-23, W-24 | Claude, anh mở thử bằng Word | 1 phiên |
| **P6** | Bộ tài liệu: tạo, ghim trang, đồng bộ | W-30…W-32 | Claude + anh thử 2 máy | 1–2 phiên |
| **P7** | Bộ tài liệu: offline cả bộ, điện thoại, gửi link | W-33…W-35 | Claude + anh thử iPhone | 1 phiên |
| **P8** | Lệnh thêm tài liệu | W-40…W-44 | Claude, anh thử với 1 tài liệu mới | 1 phiên |
| **P9** | Kiểm thử toàn bộ + sửa lỗi, mời 1–2 đồng nghiệp dùng thử | — | Anh thử, Claude sửa | 1 phiên |
| **P10** | Phát hành: README, nhãn `v0.3.0` | — | Claude | ½ phiên |

P2 không phụ thuộc phần nào nên làm lúc nào cũng được, nhưng phải xong trước P3. Các phần còn lại làm theo thứ tự.

### Checklist từng phần

**P1 — Tách dữ liệu theo tài khoản** — ✔ **XONG 23/12/2026**
- ☐ Anh xuất file sao lưu trước khi thử.
- ☑ Dữ liệu trên máy tách theo tài khoản; dữ liệu V02 tự chuyển, giữ bản cũ thêm 30 ngày.
- ☑ Hỏi trước khi gộp dữ liệu chưa thuộc ai; đăng xuất chọn giữ / xoá; cảnh báo khi còn ghi chú chưa gửi.
- ☑ Kiểm thử tự động: người A và người B lần lượt dùng 1 máy, không thấy dữ liệu của nhau, Drive của ai chỉ có dữ liệu người đó.
- ☑ Báo dễ hiểu khi Gmail chưa được thêm; (B) trang hướng dẫn cho người mới.
- ☑ Anh thử: tiến độ và ghi chú cũ còn đủ trên máy tính và iPhone.
- ☑ Commit + push.

**P2 — Tra hiệu lực** — ✔ **XONG 23/12/2026** (còn 028, 036 để trống)
- ☑ Claude tra 40 số hiệu trên trang công khai, ghi nguồn + ngày tra + mức chắc chắn. Không tìm thấy thì ghi "chưa rõ", không đoán.
- ☑ Soạn `DUYET_HIEU_LUC.md`, xếp dòng cần chú ý lên đầu.
- ☑ **Anh duyệt** từng dòng (đúng / sai / để trống): 38 dòng duyệt; 028, 036 chưa duyệt.
- ☑ Ghi các dòng đã duyệt vào `data/hieu-luc.json`.
- ☑ Commit + push.

**P3 — Nhãn thay thế, văn bản liên quan** — ✔ **XONG 23/12/2026**
- ☑ Nhãn đỏ / vàng ở Thư viện và Trình đọc, có ngày tra và nguồn; chỉ hiện dòng đã duyệt.
- ☑ Mục "Văn bản liên quan" ở bảng bên (máy tính + điện thoại).
- ☑ (B) Lọc theo tình trạng hiệu lực.
- ☑ Lệnh `npm run catalog` báo lỗi nếu số hiệu trong `hieu-luc.json` không khớp danh mục.
- ☑ Commit + push.

**P4 — Sổ ghi chú chung** — ✔ **XONG 23/12/2026**
- ☑ Trang "Ghi chú" + đường vào từ Thư viện; gom theo tài liệu → trang; bấm mở đúng chỗ.
- ☑ Tìm không dấu, lọc theo màu / tài liệu / lĩnh vực.
- ☑ (B) Đặt tên cho màu.
- ☑ Dùng được khi mất mạng; vừa khổ iPhone.
- ☑ Commit + push.

**P5 — Xuất Word**
- ☑ Nút "Xuất Word" xuất đúng phần đang lọc; file tạo ngay trên máy.
- ☑ (B) Chèn ảnh vùng khoanh.
- ☐ Anh mở thử bằng Word trên máy tính: đúng dấu, dán được vào báo cáo.
- ☑ Commit + push.

**P6 — Bộ tài liệu**
- ☐ Anh xuất file sao lưu trước khi thử.
- ☐ Tạo / đổi tên / xoá bộ; thêm, bớt, sắp thứ tự tài liệu; ghim trang kèm nhãn.
- ☐ Đồng bộ cả tên màu tự đặt (P4 mới lưu trên từng máy) bằng cùng file riêng đó.
- ☐ Đồng bộ bằng file riêng trong Drive; có trong file sao lưu; vẫn nhập được file sao lưu V01, V02.
- ☐ Kiểm thử tự động: 2 máy cùng sửa 1 bộ, xoá không sống lại, máy còn chạy V02 không làm mất bộ.
- ☐ Anh thử 2 máy.
- ☐ Commit + push.

**P7 — Bộ tài liệu ở công trường**
- ☐ "Lưu offline cả bộ": báo dung lượng, tải lần lượt, huỷ được, đứt mạng thì làm tiếp.
- ☐ Màn hình bộ trên điện thoại; mở được khi bật chế độ máy bay.
- ☐ (B) Gửi bộ bằng link, không kèm ghi chú cá nhân.
- ☐ Commit + push.

**P8 — Lệnh thêm tài liệu**
- ☐ `npm run them`: tự lấy mã Drive, hỏi lĩnh vực, cập nhật danh mục, trích chữ, OCR khi cần.
- ☐ Báo lỗi kèm cách sửa; chạy lại không làm lại việc cũ; không in API key ra màn hình.
- ☐ Kiểm tra file trên Drive đã chia sẻ và **cùng dung lượng** với file trên máy.
- ☐ (B) Nhãn "Mới" 14 ngày.
- ☐ Anh thử với 1 tài liệu mới thật; viết lại mục "Thêm tài liệu mới" trong README.
- ☐ Commit + push.

**P9 — Kiểm thử**
- ☐ Claude tự thử trên bản web thật, gồm lại toàn bộ bài thử V02.
- ☐ Phiếu thử `KIEM_THU_V03.md`.
- ☐ Anh thêm Gmail của 1–2 đồng nghiệp vào *Test users* (Google Cloud → *Audience*) và nhờ họ thử theo phiếu.
- ☐ Ghi lỗi vào mục 5; Claude sửa.
- ☐ Commit + push.

**P10 — Phát hành V03**
- ☐ README: người dùng mới, hiệu lực, sổ ghi chú, bộ tài liệu, thêm tài liệu.
- ☐ Nhãn phiên bản `v0.3.0`.

---

## 4. Tiến độ dự kiến

Mỗi ngày làm việc 1 phần, là mức an toàn (V01 xong trong 1 ngày, V02 trong 2 ngày). Nghỉ Tết Dương lịch 01/01/2027.

| Tuần | Ngày | Phần | Kết quả kiểm được |
|---|---|---|---|
| 1 | T5 24/12/2026 | **P1** Tách tài khoản | Hai người dùng 1 máy không lẫn dữ liệu |
| 1 | T6 25/12 | **P2** Tra hiệu lực | Có bảng 40 dòng để anh duyệt (cuối tuần duyệt) |
| 2 | T2 28/12 | **P3** Nhãn thay thế | Tài liệu bị thay thế có nhãn đỏ |
| 2 | T3 29/12 | **P4** Sổ ghi chú | Tìm được ghi chú của mọi tài liệu ở một chỗ |
| 2 | T4 30/12 | **P5** Xuất Word | Mở được file Word đúng dấu |
| 2 | T5 31/12 | **P6** Bộ tài liệu | Bộ "Cọc khoan nhồi" hiện ở cả 2 máy |
| — | T6 01/01/2027 | Nghỉ | — |
| 3 | T2 04/01/2027 | **P7** Bộ ở công trường | Chế độ máy bay vẫn mở được cả bộ |
| 3 | T3 05/01 | **P8** Thêm tài liệu | Thêm 1 tài liệu bằng 1 lệnh |
| 3 | T4 06/01 | **P9** Kiểm thử | Phiếu thử V03 không lỗi |
| 3 | T5 07/01 | **P10** Phát hành | **V03 — `v0.3.0`** |

**Dự phòng:**
- Nếu cần gọn: bỏ các mục mức **B** (W-06, W-14, W-22, W-24, W-35, W-44).
- Nếu P1 hoặc P6 cần thêm 1 phiên thì lùi các phần sau 1 ngày.
- Rủi ro lớn nhất: **P1**, vì đụng tới tiến độ và ghi chú thật của anh. Vì vậy có bước xuất sao lưu và giữ bản cũ 30 ngày.
- Nhiều người cùng tải PDF từ một mạng thì Google có thể chặn tạm (đã gặp một lần ở V02). Nên lưu offline các tài liệu hay dùng.

---

## 5. Nhật ký lỗi / thay đổi

| Ngày | Phần | Nội dung | Trạng thái |
|---|---|---|---|
| 23/12/2026 | — | Lập kế hoạch V03, chốt phạm vi với anh | Xong |
| 23/12/2026 | P1 | Mỗi tài khoản một ngăn dữ liệu riêng trên máy; dữ liệu V02 tự vào ngăn của tài khoản đang đăng nhập (giữ bản chụp 30 ngày). Hỏi trước khi gộp tiến độ chưa thuộc ai, hỏi khi chọn nhầm tài khoản; đăng xuất chọn giữ / xoá; trang `#/huong-dan`. Tự thử 34 mục "hai người một máy" với 2 Drive giả lập (gồm 2 tab, đang đồng bộ thì đăng xuất) và lại bộ thử V02: đều đạt | Xong: anh thử, dữ liệu cũ còn đủ |
| 23/12/2026 | P2 | Tra 40 số hiệu (TCVN: trang Viện Tiêu chuẩn Chất lượng VN; còn lại: Bộ Xây dựng, Cổng Chính phủ, trang pháp luật). 4 dòng hết hiệu lực (9362:2012, 9393:2012, 8264:2009, 03/VBHN-BXD), 1 chưa rõ (7201:2015), 1 đã sửa đổi (QCVN 07:2023), 2 còn hiệu lực nhưng cần chú ý, 32 còn hiệu lực. Mọi dòng trong `data/hieu-luc.json` đang để `duyet: false` | Xong: anh duyệt 38 dòng, trừ 028 và 036 |
| 23/12/2026 | P3 | Nhãn đỏ (9362, 9393, 03/VBHN-BXD), nhãn vàng (QCVN 07:2023), dải cảnh báo ở Trình đọc, mục Hiệu lực + Văn bản liên quan, bộ lọc hiệu lực, `npm run catalog` kiểm tra `hieu-luc.json`. Tài liệu chưa duyệt (028, 036) ghi "Chưa có thông tin đã kiểm tra" | Đã thử máy tính, điện thoại (giả lập), mất mạng |
| 23/12/2026 | P4 | Trang `#/ghi-chu`: gom tô sáng, vùng khoanh, dấu trang của mọi tài liệu; tìm không dấu, lọc màu / loại / tài liệu / lĩnh vực; bấm mở đúng vùng; đặt tên màu (lưu trên từng máy, có trong file sao lưu). Kiểm thử nay lấy PDF từ `D:\TCVN`, không tải Google Drive | Đã thử máy tính, điện thoại (giả lập), mất mạng, 1.500 ghi chú |
| 23/12/2026 | P5 | Nút "Xuất Word" ở trang Ghi chú: xuất đúng phần đang lọc, bảng Trang / Trích dẫn / Ghi chú theo từng tài liệu, kèm ảnh vùng khoanh và cảnh báo hiệu lực; tạo ngay trên máy, không dùng dịch vụ ngoài. iPhone: mở bảng Chia sẻ | Word trên máy mở được file thử, đúng dấu. Chờ anh mở thử file từ ghi chú thật |
