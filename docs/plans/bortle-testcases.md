# Test case: Mức ô nhiễm ánh sáng (thang Bortle) trong "Tối nay"

Bạn tự thử và điền Pass/Fail vào cột cuối. Phần "Hướng dẫn thử" ở cuối dành cho người không viết code.
Kế hoạch và quyết định nằm ở `bortle.md`. Các test case của tính năng khác ở `tonight-planner-testcases.md`, `sky-map-testcases.md`.

## Setup

**Máy tính (không cần host)**
```
cd /home/thanhnguyen/Documents/Ast
python3 -m http.server 8000
```
rồi mở `http://localhost:8000` bằng Chrome. **Máy phải có file `data/bortle.bin`** (2,18 MB; không nằm trong git). Nếu chưa có, tạo bằng
`python3 tools/build-bortle.py <đường dẫn World_Atlas_2015.tif>` (cần `numpy`; file `.tif` giải nén từ `World_Atlas_2015.zip` tải ở trang
doi.org/10.5880/GFZ.1.4.2016.001).

**Đặt vị trí bằng địa chỉ** (thêm vào sau `http://localhost:8000/`; đây là cách nhanh nhất, không cần GPS):

| Tên | Đuôi địa chỉ | Nơi |
|---|---|---|
| B1 | `?lat=21.03&lon=105.85&t=2026-12-02T14:00:00Z&az=180&alt=35&fov=70` | Hà Nội, Hoàn Kiếm, 21:00 ngày 2/12/2026 |
| B2 | `?lat=22.30&lon=103.78&t=2026-12-02T14:00:00Z&az=180&alt=35&fov=70` | Fansipan |
| B3 | `?lat=22.34&lon=103.84&t=2026-12-02T14:00:00Z&az=180&alt=35&fov=70` | Sa Pa |
| B4 | `?lat=21.25&lon=105.85&t=2026-12-02T14:00:00Z&az=180&alt=35&fov=70` | Sóc Sơn (ngoại ô Hà Nội) |
| B5 | `?lat=35.68&lon=139.76&t=2026-12-02T14:00:00Z&az=180&alt=35&fov=70` | Tokyo |
| B6 | `?lat=40.71&lon=-74.00&t=2026-12-02T14:00:00Z&az=180&alt=35&fov=70` | New York |
| B7 | `?lat=23&lon=10&t=2026-12-02T14:00:00Z&az=180&alt=35&fov=70` | Sa mạc Sahara |
| B8 | `?lat=19.82&lon=-155.47&t=2026-12-02T14:00:00Z&az=180&alt=35&fov=70` | Mauna Kea (Hawaii) |
| B9 | `?lat=-25&lon=134&t=2026-12-02T14:00:00Z&az=180&alt=35&fov=70` | Vùng hoang mạc nước Úc |
| B10 | `?lat=-80&lon=0&t=2026-12-02T14:00:00Z&az=180&alt=35&fov=70` | Nam Cực (ngoài bản đồ) |
| B11 | `?lat=89&lon=0&t=2026-12-02T14:00:00Z&az=180&alt=35&fov=70` | Gần cực Bắc (ngoài bản đồ) |
| B12 | `?lat=0&lon=-150&t=2026-12-02T14:00:00Z&az=180&alt=35&fov=70` | Giữa Thái Bình Dương |
| B13 | `?lat=0&lon=180&t=2026-12-02T14:00:00Z&az=180&alt=35&fov=70` | Đường đổi ngày, phía Đông |
| B14 | `?lat=0&lon=-180&t=2026-12-02T14:00:00Z&az=180&alt=35&fov=70` | Đường đổi ngày, phía Tây |
| B15 | `?lat=90&lon=0&t=2026-12-02T14:00:00Z&az=180&alt=35&fov=70` | Đúng cực Bắc (biên của ô nhập) |

**Kết quả tự động đã chạy (11/12/2026):** `npm test`: 394 đạt, 0 lỗi. `node tools/e2e/run-all.mjs`: mọi bộ đạt ở 390px và 360px
(`bortle` 12 kiểm tra mỗi chiều rộng).

## Bảng kết quả mong đợi theo nơi (dùng cho nhiều test case)

Dòng 1 của mục "Bầu trời" là "Bortle N: tên". Dòng 2 là "Sao mờ nhất thấy bằng mắt thường: cấp …". Dòng 3 là "Quan sát … " kèm mô tả.

| N | Tên | Cấp sao | Quan sát |
|---|---|---|---|
| 1 | Bầu trời tối nhất | 7,6–8,0 | rất tốt |
| 2 | Bầu trời rất tối | 7,1–7,5 | rất tốt |
| 3 | Bầu trời nông thôn | 6,6–7,0 | tốt |
| 4 | Chuyển từ nông thôn sang ngoại ô | 6,1–6,5 | tốt |
| 7 | Ranh giới ngoại ô và đô thị | 4,6–5,0 | hạn chế |
| 9 | Trung tâm thành phố | 4,0 hoặc kém hơn | kém |

## Test case

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-01 | Luồng chính: mức Bortle ở Hà Nội | Mở B1. Bấm nút "Tối nay" | Có mục **BẦU TRỜI** với "Bortle 7: Ranh giới ngoại ô và đô thị", "… cấp 4,6–5,0", "Quan sát hạn chế. …" và một dòng ghi chú nhỏ hơn bên dưới | |
| TC-02 | Vị trí của mục trong hộp thoại | Ở TC-01, nhìn thứ tự các tiêu đề | Thứ tự: Độ tối, Mặt Trăng, **Bầu trời**, (Mây nếu bật), Hành tinh, Mưa sao băng (nếu có) | |
| TC-03 | Nơi rất tối | Mở B2, bấm "Tối nay" | "Bortle 2: Bầu trời rất tối", cấp 7,1–7,5, "Quan sát rất tốt." | |
| TC-04 | Nông thôn | Mở B3 (Sa Pa). Rồi mở B4 (Sóc Sơn) | Sa Pa: Bortle 3. Sóc Sơn: Bortle 4 (tối hơn trung tâm Hà Nội 7) | |
| TC-05 | Thành phố lớn nước ngoài | Mở B5 rồi B6 | Cả hai: "Bortle 9: Trung tâm thành phố", cấp "4,0 hoặc kém hơn", "Quan sát kém." và có lời khuyên ra xa thành phố | |
| TC-06 | Bao phủ cả thế giới (Bắc, Nam, Đông, Tây) | Mở lần lượt B7, B8, B9 | Sahara: Bortle 1. Mauna Kea: Bortle 2. Hoang mạc Úc (vĩ độ âm): Bortle 1. Không nơi nào báo thiếu dữ liệu | |
| TC-07 | Ngoài vùng phủ của bản đồ | Mở B10 rồi B11 | Chỉ một dòng "Chưa có dữ liệu ô nhiễm ánh sáng cho vị trí này." và **không** có dòng ghi chú ước lượng; phần còn lại của "Tối nay" bình thường | |
| TC-08 | Biên: đúng cực | Mở B15 | Như TC-07 (một dòng chưa có dữ liệu), app không báo lỗi | |
| TC-09 | Biên: đường đổi ngày | Mở B13 rồi B14 | Hai kết quả **giống nhau** (Bortle 1) | |
| TC-10 | Biển không bị coi là thiếu dữ liệu | Mở B12 | "Bortle 1: Bầu trời tối nhất" (không phải "chưa có dữ liệu") | |
| TC-11 | Dữ liệu sai khi nhập tay | Bấm ô tọa độ ở thanh trên, nhập vĩ độ `91`, kinh độ `10`, bấm Lưu | Trình duyệt hoặc hộp thoại từ chối; vị trí cũ giữ nguyên; mục "Bầu trời" vẫn đúng với vị trí cũ | |
| TC-12 | Đổi vị trí rồi mở lại | Mở B1, xem "Tối nay", đóng. Đổi sang B5 bằng địa chỉ mới (hoặc nhập tay tọa độ). Mở lại "Tối nay". Sau đó quay lại B1 | Kết quả theo đúng vị trí hiện tại mỗi lần (7, rồi 9, rồi 7), không giữ kết quả cũ | |
| TC-13 | Ghi chú ước lượng và nguồn | Ở TC-01, đọc dòng ghi chú. Đóng, bấm nút giới thiệu (chữ i) | Ghi chú nói rõ là **ước lượng**, dữ liệu **2015**, ô khoảng 2 km. Hộp giới thiệu có đủ hai trích dẫn (Science Advances doi 10.1126/sciadv.1600377 và GFZ doi 10.5880/GFZ.1.4.2016.001) và ghi CC BY-NC, chỉ dùng cá nhân | |
| TC-14 | Trạng thái đang tải | Chrome DevTools > Network > chọn "Slow 4G" > tải lại với B1 > bấm "Tối nay" ngay | Mục "Bầu trời" hiện "Đang tra…" cỡ nhỏ rồi được thay bằng kết quả, không đứng mãi | |
| TC-15 | Trạng thái thiếu file | Đóng trình duyệt. Đổi tên `data/bortle.bin` thành `data/bortle.bin.hold`. Mở lại B1 (nên tải lại cứng Ctrl+Shift+R), bấm "Tối nay". **Xong nhớ đổi tên lại.** | Mục "Bầu trời" chỉ một dòng "Chưa có dữ liệu ô nhiễm ánh sáng trên máy này."; mọi mục khác vẫn hiện; app hoạt động bình thường | |
| TC-16 | Offline | Mở B1 lúc có mạng, bấm "Tối nay" một lần, đóng. Tắt máy chủ (Ctrl+C ở cửa sổ lệnh) hoặc bật Offline trong DevTools. Tải lại B1, bấm "Tối nay" | Mục "Bầu trời" vẫn hiện đúng "Bortle 7…" | |
| TC-17 | Không gửi vị trí ra ngoài | DevTools > Network. Mở B1, bấm "Tối nay" (công tắc "Dự báo mây" tắt). Xem danh sách yêu cầu | Chỉ có yêu cầu `data/bortle.bin` tới chính máy bạn. Không có yêu cầu nào mang tọa độ tới trang khác (yêu cầu quỹ đạo vệ tinh tới celestrak.org đã có từ trước và không chứa vị trí) | |
| TC-18 | File dữ liệu không bị đưa lên git | Chạy `git status` và `git check-ignore -v data/bortle.bin` trong thư mục dự án | `data/bortle.bin` không xuất hiện trong `git status`; `check-ignore` chỉ ra dòng của `.gitignore` | |
| TC-19 | Nướng lại cho cùng kết quả (không bắt buộc, cần file .tif) | `python3 tools/build-bortle.py <file.tif> /tmp/kiemtra.bin` rồi `sha256sum /tmp/kiemtra.bin data/bortle.bin` | Hai mã băm giống nhau (15ae6e1e…3c26) | |
| TC-20 | Test tự động | `npm test` rồi `node tools/e2e/run-all.mjs` | `394` đạt, `0` lỗi; mọi bộ e2e báo `ok` ở 390px và 360px | |
| TC-21 | Tính năng khác không bị hỏng | Với B1 bật "Dự báo mây" trong Lớp, mở "Tối nay"; bấm một hành tinh trong danh sách; mở "Sự kiện sắp tới…" | Mục Mây vẫn hiện sau Bầu trời; bấm hành tinh vẫn dẫn tới hành tinh đó; hộp sự kiện vẫn mở | |
| TC-22 | Màn hình nhỏ (UI) | Chrome DevTools > thiết bị 360×640, mở B1, "Tối nay" | Hộp thoại nằm trọn trong màn hình, không cuộn ngang; mục "Bầu trời" đọc được (có thể cuộn dọc trong hộp thoại) | |
| TC-23 | Màn hình lớn (UI) | Cửa sổ trình duyệt rộng (≥ 1280 px), B1, "Tối nay" | Hộp thoại không bị kéo giãn xấu; chữ vẫn ≥ 12 px; ghi chú không tràn | |
| TC-24 | Bàn phím (UI) | Trên máy tính: Tab tới nút "Tối nay", Enter để mở; Tab trong hộp thoại; Esc | Mở/đóng bằng bàn phím được; tiêu điểm thấy rõ; Esc đóng hộp thoại | |
| TC-25 | Tương phản màu (UI) | Nhìn mục "Bầu trời" ở chế độ thường và dùng công cụ đo (DevTools > Inspect > Contrast) trên dòng chữ chính và dòng ghi chú | Chữ chính (màu sao) và ghi chú (màu nhãn) đạt ≥ 4,5:1 | |
| TC-26 | Chế độ đỏ (UI) | Bấm nút chế độ đỏ rồi mở "Tối nay" ở B1 | Toàn bộ mục "Bầu trời" chỉ có sắc đỏ trên nền đen, không có xanh lục hay xanh lam | |
| TC-27 | Dữ liệu rất dài và rất ngắn (UI) | Dài: B1 (lớp 7 có mô tả dài nhất, kèm lời khuyên). Ngắn: B10 (chỉ một dòng) và B7 (lớp 1) | Chữ dài xuống dòng gọn, không tràn khung; chữ ngắn không để lại khoảng trống lạ | |
| TC-28 | Đúng `docs/ui-style.md` (UI) | Xem mục "Bầu trời" và đối chiếu mục "Bầu trời (ô nhiễm ánh sáng)" trong `docs/ui-style.md` | Mức Bortle là **chữ**, không có biểu tượng/emoji/thanh màu; cỡ chữ ≥ 12 px; không có công tắc; dùng đúng biến màu của app | |

## Hướng dẫn thử (cho người không viết code)

1. **Mở app trên máy tính.** Mở cửa sổ lệnh (Terminal), gõ `cd /home/thanhnguyen/Documents/Ast` rồi `python3 -m http.server 8000`. Để cửa sổ đó chạy. Mở Chrome, gõ vào thanh địa chỉ `http://localhost:8000`.
2. **Đến một nơi cụ thể.** Trong bảng "Đặt vị trí" ở trên, chọn một dòng (ví dụ B2), ghép đuôi địa chỉ vào sau `http://localhost:8000/` rồi Enter. Thanh trên cùng sẽ hiện tọa độ của nơi đó.
3. **Xem mức ô nhiễm ánh sáng.** Bấm nút **"Tối nay"** (cạnh nút chế độ đỏ ở góc trên bên phải). Cuộn xuống đến tiêu đề **BẦU TRỜI**. So 3 dòng đầu với "Bảng kết quả mong đợi" và với cột "Kết quả mong đợi" của từng test case. Ví dụ B2 phải ra "Bortle 2".
4. **Đổi sang nơi khác.** Đóng hộp thoại, rồi dùng địa chỉ của dòng khác trong bảng (mỗi lần gõ lại địa chỉ mới).
5. **Chế độ đỏ.** Bấm nút chế độ đỏ (cột nút bên phải ở góc trên, nằm trên nút "Tối nay"), rồi mở "Tối nay"; mọi thứ phải ngả đỏ.
6. **Thử thiếu file (TC-15).** Trong cửa sổ lệnh mới, đổi tên file: `mv data/bortle.bin data/bortle.bin.hold`. Thử xong, **đổi lại ngay**: `mv data/bortle.bin.hold data/bortle.bin`.
7. **Thử offline (TC-16).** Sau khi đã mở "Tối nay" một lần, nhấn Ctrl+C ở cửa sổ lệnh đang chạy máy chủ để tắt, rồi tải lại trang. App vẫn phải chạy và mục "Bầu trời" vẫn hiện.
8. **Ghi lại.** Với mỗi test case, điền **Pass** hoặc **Fail** vào cột cuối; nếu Fail, chụp ảnh màn hình và ghi tên test case để tôi sửa từng ca.
