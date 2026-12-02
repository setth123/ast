# Test case: Lớp và rung, thẻ thông tin, Dải Ngân Hà, mưa sao băng và sự kiện

Bạn tự thử và điền Pass/Fail vào cột cuối. Phần "Hướng dẫn thử" ở cuối dành cho người không viết code.
Các tính năng khác có file riêng: `sky-map-testcases.md` (bản đồ, cảm biến, vị trí, chế độ đỏ, offline), `search-object-testcases.md` (tìm kiếm), `tonight-planner-testcases.md` (Tối nay, mọc/lặn, thanh trượt thời gian, căn chỉnh).

## Setup

**Thiết bị**
- Điện thoại Android, Chrome (bản mới), địa chỉ app HTTPS bạn đã host (viết tắt `<ĐỊA-CHỈ>`). Cảm biến, vị trí và rung được phép.
- Một máy tính có Chrome cho các test dùng địa chỉ có đuôi `?...`. Các test **rung** cần điện thoại thật (máy tính không rung).

**Chạy thử trên máy tính (không cần host)**
```
cd /home/thanhnguyen/Documents/Ast
python3 -m http.server 8000
```
rồi mở `http://localhost:8000`. Bộ test tự động: `node --test` (kỳ vọng: 279 đạt, 0 lỗi; hai test đo tốc độ có thể fail lúc máy đang rất bận, chạy lại là đạt).

**Địa chỉ mẫu cố định giờ và vị trí** (thêm vào sau `<ĐỊA-CHỈ>`; `t=` là giờ UTC, chậm hơn giờ Việt Nam 7 tiếng; giờ hiển thị theo múi giờ của máy):

| Tên | Đuôi địa chỉ | Dùng để thử |
|---|---|---|
| U1 | `?lat=21.03&lon=105.85&t=2026-11-26T14:00:00Z&az=180&alt=35&fov=70` | Hà Nội, 21:00 ngày 26/11/2026 (địa chỉ chuẩn của các file test case khác) |
| X1 | `?lat=21.03&lon=105.85&t=2026-11-26T14:00:00Z&az=109&alt=20&fov=70` | Như U1 nhưng nhìn về hướng Sirius (cao 3°, hướng 109°): sao sáng nằm hơi thấp dưới giữa màn hình |
| X2 | `?lat=21.03&lon=105.85&t=2026-11-26T14:00:00Z&az=69&alt=25&fov=70` | Như U1 nhưng nhìn về hướng Mặt Trăng (cao 25°, hướng 69°) |
| X3 | `?lat=21.03&lon=105.85&t=2026-07-15T15:00:00Z&az=178&alt=40&fov=100` | Hà Nội, 22:00 ngày 15/7/2026, nhìn thẳng về tâm Dải Ngân Hà (cao 40°, hướng 178°), góc rộng |
| X4 | `?lat=21.03&lon=105.85&t=2026-12-10T14:00:00Z&az=62&alt=22&fov=70` | Hà Nội, 21:00 ngày 10/12/2026; điểm phóng Geminids nằm giữa màn hình, cạnh sao Castor |
| X5 | `?lat=21.03&lon=105.85&t=2026-12-25T14:00:00Z&az=62&alt=22&fov=70` | Như X4 nhưng ngày 25/12: Geminids đã hết hoạt động |

**Giá trị tham chiếu** (đã đối chiếu: Horizons, lịch IMO, bảng quang phổ; máy bạn có thể hiện giờ kiểu 12 giờ "05:13 PM")
- **Thẻ sao** (X1 và tìm kiếm): Sirius: "Ký hiệu α CMa · Chòm sao Canis Major · Độ sáng −1,4 · Khoảng cách 8,6 năm ánh sáng · Loại sao A0 · trắng (7.500 đến 10.000 K) · Độ trưng 23 lần Mặt Trời", ghi chú "...rời sao này cách đây khoảng 8,6 năm." Vega 25,0 năm ánh sáng; Betelgeuse 498 (M2 Ib, đỏ, siêu khổng lồ, 13.400 lần); Polaris 433 (F7 Ib, 2.500 lần); Rigel 863; Antares 554. Sao **Polis** (độ sáng 3,8): "Khoảng cách chưa rõ", không có ghi chú ánh sáng.
- **Thẻ Mặt Trăng và hành tinh ở U1** (21:00 26/11/2026): Moon "Trăng khuyết cuối tháng, sáng 94%", khoảng cách 359.600 km, cách Mặt Trời 152°. Sun "148 triệu km (0,99 AU)", ánh sáng 8,2 phút, ghi chú không nhìn thẳng vào Mặt Trời. Venus 59 triệu km (0,40 AU), sáng 24%. Mars 182 triệu km (1,22 AU), sáng 90%. Jupiter 763 triệu km (5,1 AU), ánh sáng 42,4 phút. Saturn 1.325 triệu km (8,9 AU).
- **Thẻ Messier:** M31 "M31 · NGC 224", độ sáng 3,4, kích thước 190′ × 60′, "thấy được bằng mắt thường ở nơi tối".
- **Mưa sao băng đang hoạt động ở X4** (thứ tự): Geminids (150 sao băng mỗi giờ, đỉnh 14/12, Trăng sáng 25%), Sigma Hydrids (7, đỉnh 09/12), Northern Taurids (5, đỉnh 13/11). Thẻ Geminids: hoạt động 4/12 đến 20/12; số sao băng 150 mỗi giờ (ZHR); tốc độ 35 km/s; điểm phóng 07h 28m, +33°. Chip khi chọn Geminids ở X4: "Geminids · cao 22° · hướng 62°".
- **Đỉnh mưa theo ngày giờ máy ở Việt Nam:** Geminids 14/12/2026; Ursids 23/12/2026 (đỉnh 22:08 UTC, đã sang ngày 23 ở Việt Nam); Quadrantids 04/01/2027.
- **Sự kiện sắp tới** (giờ Việt Nam): Đông chí 22/12/2026 03:46; Venus giãn cực đại phía tây (47°) 04/01/2027 01:37; Jupiter xung đối 11/02/2027 07:11; Mars xung đối 19/02/2027 22:44; Xuân phân 21/03/2027 03:22; Saturn xung đối 18/10/2027 07:00. Từ địa chỉ X4, danh sách khoảng 103 hàng, từ "Tháng 12/2026" đến "Tháng 12/2027".

## Bảng test case

### A. Nút "Lớp" và hộp thoại công tắc

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-01 | Nút Lớp thay nút Nhãn | Mở U1 | Thanh nút dưới có ba nút: Cảm biến, Căn chỉnh, **Lớp** (biểu tượng ba lớp xếp chồng), cùng ô "Lệch". Không còn nút "Nhãn" | |
| TC-02 | Mở và đóng hộp thoại | Bấm Lớp; bấm Đóng; bấm Lớp rồi Esc | Hộp thoại có bốn công tắc: Tên sao chòm sao hành tinh, Đường nối chòm sao, Dải Ngân Hà, Rung khi ngắm trúng. Đóng bằng nút hoặc Esc | |
| TC-03 | Tắt/bật tên | Lớp, tắt công tắc tên, đóng | Chữ biến mất (sao, chòm sao, hành tinh); chấm sao và đường nối còn. Bật lại thì chữ hiện | |
| TC-04 | Tắt/bật đường nối | Lớp, tắt "Đường nối chòm sao" | Đường nối chòm sao biến mất, chữ và sao còn | |
| TC-05 | Nhớ lựa chọn | Tắt hai công tắc bất kỳ, tải lại trang, mở Lớp | Hai công tắc vẫn tắt, hai cái kia vẫn bật; bản đồ khớp | |
| TC-06 | Lựa chọn cũ của nút Nhãn được giữ | Trước khi cập nhật, nếu từng tắt Nhãn: mở app mới | Công tắc "Tên sao..." vẫn tắt (dùng chung khóa lưu cũ) | |
| TC-07 | Công tắc dùng bàn phím | Tab tới từng công tắc, bấm Enter hoặc Space | Mỗi công tắc đổi trạng thái; có vòng tiêu điểm màu nhấn; thứ tự Tab từ trên xuống | |
| TC-08 | Thông tin công tắc cho trình đọc | Với trình đọc màn hình hoặc kiểm tra DevTools | Mỗi công tắc có `role="switch"` và `aria-checked` đúng (true khi bật) | |

### B. Rung khi ngắm trúng (điện thoại thật)

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-09 | Rung khi tới đích | Bật Cảm biến; chọn một sao sáng đang trên trời; từ từ xoay điện thoại cho vòng ngắm giữa màn hình tới sao | Một nhịp rung ngắn (khoảng 0,04 giây) khi tâm ngắm vào trong khoảng 1,5° quanh sao | |
| TC-10 | Không rung liên tục | Giữ điện thoại hơi rung tay quanh đích | Không rung lại khi chỉ dao động dưới khoảng 4° | |
| TC-11 | Rung lại sau khi đi xa | Xoay ra xa đích hơn 4°, rồi quay lại | Lại một nhịp rung | |
| TC-12 | Không rung khi vừa chọn đích đã ngắm đúng | Hướng điện thoại vào Sirius; rồi tìm "Sirius" | Không rung ngay lúc chọn | |
| TC-13 | Tắt rung | Lớp, tắt "Rung khi ngắm trúng"; lặp TC-09 | Không rung | |
| TC-14 | Không rung khi xem giờ khác | Dịch giờ +3 giờ; chọn đích; ngắm vào vị trí đích | Không rung (bầu trời trên màn hình không còn là bầu trời thật) | |
| TC-15 | Không rung khi đích dưới chân trời | Chọn Sun vào ban đêm; xoay hướng về phía vị trí mũi tên | Không rung | |
| TC-16 | Trình duyệt không hỗ trợ rung | Mở trên trình duyệt không có rung (vd Firefox máy tính) | Công tắc rung mờ đi, có ghi chú "Trình duyệt này không hỗ trợ rung" | |

### C. Chạm chọn và thẻ thông tin sao

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-17 | Chạm một sao sáng | Mở X1; chạm vào Sirius | Hiện vòng khoanh và khung dưới: "Sirius · cao 3° · hướng 109°". Bản đồ **không xoay** | |
| TC-18 | Chạm không xoay bản đồ | Sau TC-17, chạm lại đúng chỗ đó | Vẫn chọn Sirius (nếu bản đồ xoay thì sẽ chọn nhầm cái khác) | |
| TC-19 | Chạm chỗ trống | Xóa đích; chạm một chỗ không có sao nào gần | Không có gì xảy ra, không hiện khung dưới | |
| TC-20 | Chạm hơi lệch | Chạm cách Sirius chừng 6 px | Vẫn chọn Sirius (sao sáng được dung sai rộng, khoảng 30 px) | |
| TC-21 | Sao mờ cần chạm sát | Chạm một sao rất mờ, lệch hơn khoảng 12 px | Không chọn sao đó; chạm sát hơn thì chọn được | |
| TC-22 | Hai sao sát nhau | Phóng to; chạm giữa hai sao rất gần nhau, một sáng một mờ | Chọn sao sáng hơn | |
| TC-23 | Kéo không chọn | Bắt đầu kéo từ Sirius và kéo đi xa | Bản đồ xoay theo tay, không chọn gì | |
| TC-24 | Pinch không chọn | Hai ngón pinch trên bản đồ | Chỉ zoom, không chọn | |
| TC-25 | Nhấn giữ không chọn | Nhấn giữ trên Sirius hơn một giây rồi nhả | Không chọn | |
| TC-26 | Chạm Mặt Trăng và hành tinh | Mở X2; chạm Moon | Chọn "Moon · cao 25° · hướng 69°" | |
| TC-27 | Nút ⓘ trên khung dưới | Sau TC-17 | Khung dưới có nút ⓘ cạnh nút xóa (cao ≥ 48 px); "Căn" chỉ hiện ở chế độ cảm biến | |
| TC-28 | Thẻ Sirius | Bấm ⓘ | Đúng bảng tham chiếu: ký hiệu, chòm sao, độ sáng, khoảng cách, loại sao, độ trưng, ghi chú ánh sáng | |
| TC-29 | Thẻ các sao khác | Tìm Vega, Betelgeuse, Polaris, Rigel; bấm ⓘ mỗi sao | Khoảng cách 25,0 / 498 / 433 / 863 năm ánh sáng; Betelgeuse "đỏ ... siêu khổng lồ" | |
| TC-30 | Sao chưa rõ khoảng cách | Tìm "Polis"; bấm ⓘ | "Khoảng cách: chưa rõ", không có ghi chú "ánh sáng rời sao" | |
| TC-31 | Sao không có tên | Chạm một sao mờ không có tên (vd ở X1 hơi xa Sirius) | Khung dưới ghi "Sao độ sáng x,x"; thẻ có ký hiệu (vd σ And), chòm sao, khoảng cách | |
| TC-32 | Thẻ Mặt Trăng | X2: chạm Moon, bấm ⓘ | Đúng bảng tham chiếu: pha, 359.600 km, 152° | |
| TC-33 | Thẻ Mặt Trời | Tìm "Sun" (tìm được cả khi Mặt Trời đang dưới chân trời), bấm ⓘ | 148 triệu km (0,99 AU), ánh sáng 8,2 phút, cảnh báo không nhìn thẳng vào Mặt Trời | |
| TC-34 | Thẻ hành tinh | Tìm Venus, Mars, Jupiter, Saturn; bấm ⓘ | Khoảng cách, thời gian ánh sáng, độ sáng, góc cách Mặt Trời, phần chiếu sáng đúng bảng tham chiếu | |
| TC-35 | Thẻ Messier | Tìm "M31"; bấm ⓘ | Đúng bảng tham chiếu. Tìm một Messier mờ (độ sáng > 6): "cần ống nhòm hoặc kính thiên văn" | |
| TC-36 | Chòm sao không có thẻ | Tìm "Orion" | Khung dưới không có nút ⓘ | |
| TC-37 | Messier không chạm chọn được | Nhìn vào vị trí M31 và chạm | Không chọn gì (Messier không vẽ trên bản đồ), chỉ chọn qua tìm kiếm | |
| TC-38 | Đóng thẻ | Mở thẻ; bấm Đóng; mở lại, bấm Esc | Đóng được cả hai cách | |
| TC-39 | Thẻ sao khi mất mạng lần đầu | Mở app lần đầu ở chế độ máy bay mà chưa từng mở thẻ sao khi online | Nếu chưa từng tải: thông báo "Chưa tải được dữ liệu...". Nếu đã mở app online một lần trước đó: thẻ vẫn mở (dữ liệu nằm trong cache offline) | |
| TC-40 | Thẻ dài, màn hình thấp | Xoay ngang điện thoại, mở thẻ Sirius | Các hàng cuộn được, nút Đóng vẫn thấy được | |

### D. Dải Ngân Hà

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-41 | Hiện đúng chỗ | Mở X3 | Dải sáng mờ chạy từ góc trên bên trái qua giữa màn hình xuống dưới phải, đi qua Cái Khiên (Scutum) và Cung Thủ (Sagittarius) về phía Bọ Cạp (Scorpius); lõi sáng nhất quanh tâm màn hình | |
| TC-42 | Nằm dưới sao | Nhìn X3 | Sao, đường nối và chữ đều rõ ràng trên dải, dải không che chúng | |
| TC-43 | Tắt/bật | Lớp, tắt "Dải Ngân Hà" | Dải biến mất ngay, sao còn nguyên. Bật lại thì hiện. Tải lại trang vẫn nhớ | |
| TC-44 | Ghi chú nơi tối | Mở Lớp | Công tắc Dải Ngân Hà ghi "Chỉ thấy được bằng mắt ở nơi tối, xa đèn thành phố." | |
| TC-45 | Theo thời gian | Ở X3 dịch giờ +6 giờ (thanh trượt) | Dải xoay cùng bầu trời (đi lên cao rồi lặn về phía tây), không đứng yên trên màn hình | |
| TC-46 | Theo vị trí | Ở X3 (có thể giữ nguyên `t=`), đổi vị trí sang Sydney (−33,87; 151,21) và nhìn hướng 266°, cao 53° (sửa `az=266&alt=53`) | Tâm thiên hà nằm giữa màn hình (ở Hà Nội cùng giờ là cao 40°, hướng 178°): dải nằm ở chỗ khác hẳn, không còn như ở Hà Nội | |
| TC-47 | Phần dưới chân trời mờ | Ở X3 nhìn xuống dưới đường chân trời | Dải dưới chân trời mờ hơn rõ rệt so với phần trên | |
| TC-48 | Ngược tâm thiên hà | Mở U1 nhìn hướng Perseus/Auriga | Dải mờ và hẹp (đặc điểm của dữ liệu nguồn), không có "lỗ hổng" lạ ở chỗ khác | |
| TC-49 | Mượt ở chế độ cảm biến | Bật Cảm biến trên điện thoại ở X3, xoay điện thoại liên tục | Bản đồ mượt, không giật. Nếu giật: tắt công tắc thì mượt lại (ghi nhận để giảm độ phân giải) | |
| TC-50 | Thiếu hỗ trợ giải nén | Mở trên Chrome/Android đời cũ (nếu có) hoặc kiểm tra thủ công qua DevTools | Công tắc Dải Ngân Hà mờ đi, ghi lý do; không có lỗi, bản đồ vẫn vẽ bình thường | |

### E. Điểm phóng mưa sao băng

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-51 | Ký hiệu điểm phóng | Mở X4 | Giữa màn hình, cạnh sao Castor, có ký hiệu tia 6 nhánh màu nhấn kèm chữ "Geminids". Cũng có "Northern Taurids" và "Sigma Hydrids" nếu nằm trong khung | |
| TC-52 | Chỉ khi đang hoạt động | Mở X5 (25/12) | Không còn ký hiệu Geminids ở vị trí đó | |
| TC-53 | Biên khoảng hoạt động | Mở X4, bấm đồng hồ để mở bảng giờ; bấm "−1 ngày" 6 lần (4/12), rồi thêm 1 lần nữa (3/12) | 4/12: ký hiệu Geminids còn. 3/12: không còn (IMO ghi hoạt động từ 4/12) | |
| TC-54 | Tìm bằng tên | Tìm "Geminids", "gem", "Perseids", "Taurids" | Tìm được; "Taurids" cho cả Southern và Northern; mỗi kết quả ghi "Điểm phóng mưa sao băng · ..." | |
| TC-55 | Điểm phóng là đích | Tìm "Geminids" | Bản đồ xoay tới điểm phóng (chế độ kéo), có vòng khoanh; khung dưới "Geminids · cao 22° · hướng 62°" ở X4; có dòng mọc/lặn | |
| TC-56 | Không có nút Căn | Ở chế độ cảm biến, chọn điểm phóng | Khung dưới có ⓘ và xóa, **không** có nút "Căn" | |
| TC-57 | Mũi tên dẫn tới điểm phóng | Cảm biến bật; quay điện thoại ra xa điểm phóng | Mũi tên ở mép màn hình chỉ hướng cần quay, kèm số độ còn lại | |
| TC-58 | Thẻ điểm phóng | Chọn Geminids, bấm ⓘ | Đúng bảng tham chiếu; ghi chú giải thích ZHR | |
| TC-59 | Điểm phóng không hoạt động vẫn chọn được | Ở X4 (Lyrids không hoạt động vào tháng 12), tìm "Lyrids" | Chọn được; ký hiệu tia 6 nhánh **không** hiện trên bản đồ nhưng vòng khoanh hoặc mũi tên của đích vẫn hiện và thẻ ⓘ mở được (ghi hoạt động 14/4 đến 30/4) | |
| TC-60 | Tìm nhầm tên | Gõ "lyr" | Hiện cả "Lyrids" (khớp mã LYR, đứng trước) và chòm sao "Lyra" | |

### F. "Tối nay" và sự kiện sắp tới

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-61 | Mục mưa sao băng | Mở X4, bấm nút Tối nay (kéo xuống cuối danh sách hành tinh) | Mục "Mưa sao băng đang hoạt động" với đúng ba hàng theo bảng tham chiếu (Geminids đầu tiên) | |
| TC-62 | Không có khi hết mưa | Mở địa chỉ `?lat=21.03&lon=105.85&t=2026-03-01T14:00:00Z&az=180&alt=35&fov=70`, bấm Tối nay | Không có mục "Mưa sao băng đang hoạt động" (đầu tháng 3 không có mưa nào trong bảng) | |
| TC-63 | Chạm hàng mưa | Ở X4, Tối nay, chạm "Geminids" | Hộp thoại đóng; Geminids được chọn làm đích | |
| TC-64 | Nút Sự kiện sắp tới | Ở Tối nay | Hàng hai nút "Sự kiện sắp tới…" và "Đóng", mỗi nút cao ≥ 48 px, đủ chữ | |
| TC-65 | Danh sách sự kiện | Bấm "Sự kiện sắp tới…" ở X4 | Thoáng "Đang tính…", rồi danh sách theo tháng ("Tháng 12/2026" ... "Tháng 12/2027"), khoảng 103 hàng, đủ các loại: pha Mặt Trăng, phân/chí, xung đối, giãn cực đại, gần nhau, đỉnh mưa sao băng | |
| TC-66 | Đối chiếu sự kiện | Tìm các hàng ở bảng tham chiếu | Đông chí 22/12/2026 03:46; Venus giãn cực đại phía tây (47°) 04/01/2027 01:37; Jupiter 11/02/2027; Mars 19/02/2027; Xuân phân 21/03/2027; Saturn xung đối 18/10/2027 (giờ Việt Nam, sai số khoảng vài phút) | |
| TC-67 | Mưa sao băng ghi ngày | Xem hàng "Geminids đạt đỉnh" | Ghi "14/12 (có thể lệch khoảng 1 ngày)" kèm số sao băng và nhận xét Trăng; **không** có giờ | |
| TC-68 | Pha Mặt Trăng | Xem các hàng Trăng non, tròn, thượng/hạ huyền | Mỗi tháng đúng bốn pha theo thứ tự thời gian (có thể đối chiếu lịch âm: Trăng non ≈ mùng 1, Trăng tròn ≈ ngày 15) | |
| TC-69 | Xung đối và giãn cực đại | Đọc dòng phụ | Xung đối ghi "đối diện Mặt Trời: mọc lúc hoàng hôn, thấy cả đêm"; giãn cực đại ghi buổi sáng/tối đúng phía (tây = buổi sáng, đông = buổi tối) | |
| TC-70 | Chạm một sự kiện | Chạm "Trăng tròn" đầu tiên | Hộp thoại đóng, bảng thời gian mở, đồng hồ ghi ngày giờ của sự kiện (và độ lệch), đích không đổi | |
| TC-71 | Chạm đỉnh mưa | Chạm "Geminids đạt đỉnh" | Dịch giờ tới 14/12; Geminids được chọn làm đích, khung dưới ghi độ cao tại lúc đó (khoảng 22° ở X4, cùng giờ) | |
| TC-72 | Về hiện tại | Sau TC-70 hoặc TC-71, bấm "Về hiện tại" | Quay về giờ đang xem ban đầu, thanh trượt về 0 | |
| TC-73 | Sự kiện xa nhất | Chạm hàng cuối danh sách (cuối "Tháng 12/2027") | Dịch được: danh sách chỉ lấy 12 tháng nên luôn nằm trong giới hạn ±1 năm của thanh thời gian; đồng hồ ghi độ lệch gần "+364 ngày" | |
| TC-74 | Đúng năm khác | Mở địa chỉ `t=2028-01-02T00:00:00Z` | Danh sách vẫn đủ sự kiện của 12 tháng sau mốc đó, Quadrantids xuất hiện trong tháng 1/2028 | |
| TC-75 | Danh sách dài, cuộn | Cuộn danh sách; thử bàn phím | Cuộn mượt; có thanh cuộn theo bảng màu (không trắng); Tab đi qua từng hàng; Enter chạm | |
| TC-76 | Ghi chú đầu danh sách | Đọc dòng đầu | "12 tháng từ bây giờ, giờ theo đồng hồ máy..." và ghi chú vị trí Mặt Trăng tính theo tâm Trái Đất | |
| TC-77 | Hợp gần | Tìm "Venus gần Saturn" (08/05/2027, giờ Việt Nam) và "Venus gần Mars" (25/11/2027) | Có, cách nhau khoảng 0,6° và 0,3°; các hợp gần cách Mặt Trời dưới 15° không xuất hiện | |

### H. Giao diện chung

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-78 | Chế độ đỏ | Bật chế độ đỏ; mở Lớp, thẻ sao, thẻ điểm phóng, Tối nay, Sự kiện, X3, X4 | Mọi thứ chỉ có màu đỏ và đen: dải Ngân Hà, ký hiệu điểm phóng, công tắc, thanh cuộn, nút, vòng tiêu điểm. Không có chỗ nào trắng, xanh hay vàng | |
| TC-79 | Màn hình nhỏ 360 px | Mở trên điện thoại hẹp hoặc thu cửa sổ 360 px | Khung dưới (có ⓘ), các hộp thoại, danh sách sự kiện đều nằm trong màn hình; không nút nào chồng nhau | |
| TC-80 | Màn hình lớn | Mở trên máy tính 1920 px | Bố cục vẫn gọn, hộp thoại không quá rộng, bản đồ vẽ đúng tỉ lệ | |
| TC-81 | Xoay ngang | Xoay ngang điện thoại | Các hộp thoại có thanh cuộn, nút Đóng vẫn bấm được | |
| TC-82 | Bàn phím | Chỉ dùng Tab, Enter, Esc | Mở được Lớp, Tối nay, Sự kiện, thẻ; vòng tiêu điểm màu nhấn luôn thấy; Esc đóng hộp thoại; không bẫy tiêu điểm | |
| TC-83 | Tương phản màu | Nhìn chữ nhãn, dòng phụ, ghi chú | Đọc rõ ở độ sáng thấp; tự động kiểm tra cũng bảo đảm tương phản ≥ 4,5:1 (đã chạy trong bộ test) | |
| TC-84 | Chữ rất dài | Chọn "Southern Delta Aquariids" hoặc "September Epsilon Perseids" | Tên dài xuống dòng hoặc rút gọn, không tràn khung, không che nút | |
| TC-85 | Dữ liệu rất ngắn/ít | Thẻ Sun (ít dòng), thẻ Polis (không có ghi chú) | Không có dòng trống, không có chữ "undefined"/"NaN" | |
| TC-86 | Khớp `docs/ui-style.md` | Đối chiếu với mục "Chạm chọn và thẻ thông tin" và "Mưa sao băng và sự kiện sắp tới" | Khớp mô tả: kích thước chạm ≥ 48 px, chữ ≥ 12 px, màu theo bảng màu, không biểu tượng emoji | |
| TC-87 | Offline | Mở app online một lần; bật chế độ máy bay; mở lại và thử Dải Ngân Hà, thẻ sao, Tối nay, Sự kiện | Mọi thứ hoạt động như online (số file cache là 39) | |
| TC-88 | Không lỗi trình duyệt | Mở DevTools, Console, dùng các tính năng trên | Không có lỗi đỏ | |
| TC-89 | Không hồi quy | Chạy lại các test của các file test case khác (TC bản đồ, tìm kiếm, Tối nay) | Vẫn đạt; riêng test "Bật/tắt nhãn" (TC-11 trong sky-map-testcases.md) dùng nút Lớp thay cho nút Nhãn (đã sửa trong file đó) | |
| TC-90 | Tự động | Chạy `node --test` | 279 đạt, 0 lỗi | |

## Hướng dẫn thử (cho người không viết code)

1. **Chạy thử trên máy tính:** mở Terminal, gõ `cd /home/thanhnguyen/Documents/Ast`, rồi `python3 -m http.server 8000`, để Terminal đó mở. Mở Chrome, vào `http://localhost:8000`. Muốn thử một địa chỉ mẫu (U1, X1...), gõ địa chỉ gốc rồi dán đuôi, ví dụ `http://localhost:8000/?lat=21.03&lon=105.85&t=2026-12-10T14:00:00Z&az=62&alt=22&fov=70` cho X4.
2. **Chạm trên máy tính** là bấm chuột (không kéo). **Kéo** là giữ chuột trái và di. **Zoom** là lăn con lăn chuột.
3. **Giờ trên màn hình** là giờ máy của bạn. Các địa chỉ mẫu cố định giờ bằng `t=` (UTC), nên Hà Nội thấy "21:00" khi `t=...T14:00:00Z`. Nếu máy bạn dùng múi giờ khác, giờ hiển thị sẽ khác nhưng ngày của sự kiện có thể lệch một ngày so với bảng tham chiếu.
4. **Bảng tham chiếu** ở phần Setup là đáp án. Nếu số bạn thấy lệch **vài phút** hoặc **1 đơn vị cuối** (ví dụ 8,6 và 8,7) thì vẫn chấp nhận; lệch nhiều thì ghi Fail kèm ảnh chụp màn hình.
5. **Các test rung (TC-09 đến TC-16) và test cảm biến** chỉ làm được trên điện thoại thật, với địa chỉ HTTPS bạn đã host. Bật Cảm biến, chọn một sao sáng, rồi chậm rãi xoay điện thoại cho vòng ngắm ở giữa màn hình tới sao; bạn sẽ cảm thấy một nhịp rung ngắn.
6. **Chế độ đỏ** bật bằng nút hình mặt trăng ở góc trên bên phải. Khi bật, mọi thứ trên màn hình chỉ có màu đỏ và đen; nếu thấy bất kỳ chỗ nào trắng, xanh hoặc vàng thì ghi Fail kèm ảnh.
7. **Offline:** mở app khi có mạng ít nhất một lần, bật chế độ máy bay, đóng hẳn trình duyệt rồi mở lại app. Mọi tính năng nên chạy như cũ.
8. **Ghi kết quả:** điền Pass hoặc Fail vào cột cuối. Với Fail, ghi thêm bạn thấy gì (hoặc chụp màn hình) để tôi sửa từng test case một.
9. **Test TC-62, TC-74** cần đổi đuôi địa chỉ; hãy giữ `?lat=21.03&lon=105.85&` ở đầu và đổi giá trị `t=`, thêm `&az=180&alt=35&fov=70` ở cuối.
