# Test case: Tìm kiếm một thiên thể

Bạn tự thử và điền Pass/Fail vào cột cuối. Phần "Hướng dẫn thử" ở cuối dành cho người không viết code.
Các test case chung của app (cảm biến, vị trí, chế độ đỏ, offline…) nằm ở `docs/plans/sky-map-testcases.md`; file này chỉ cho tính năng tìm kiếm.

## Setup

**Thiết bị**
- Điện thoại Android, Chrome (bản mới), địa chỉ app HTTPS bạn đã host (viết tắt `<ĐỊA-CHỈ>` bên dưới). Cảm biến và vị trí được phép.
- Một máy tính có Chrome cho các test dùng địa chỉ có đuôi `?...` (xem lưu ý).

**Chạy thử trên máy tính (không cần host)**
```
cd /home/thanhnguyen/Documents/Ast
python3 -m http.server 8000
```
rồi mở `http://localhost:8000`. Chạy bộ test tự động: `node --test` (kỳ vọng: 125 đạt, 0 lỗi).

**Dữ liệu mẫu: địa chỉ cố định giờ và vị trí (chạy trên máy tính)**
Thêm đuôi sau `<ĐỊA-CHỈ>`. Tham số: `lat`, `lon` (vị trí), `t` (giờ UTC), `az`, `alt` (hướng nhìn lúc đầu), `fov` (độ rộng góc nhìn).

| Tên | Đuôi địa chỉ | Giờ Hà Nội | Dùng để thử |
|---|---|---|---|
| U1 | `?lat=21.03&lon=105.85&t=2026-11-26T14:00:00Z&az=180&alt=35&fov=70` | 21:00 | Hầu hết các test bên dưới |
| U2 | `?lat=21.03&lon=105.85&t=2026-11-26T05:00:00Z&az=180&alt=45&fov=70` | 12:00 trưa | Vật thể dưới chân trời, Mặt Trời |
| U3 | `?lat=21.03&lon=105.85&t=2026-11-25T21:00:00Z&az=180&alt=35&fov=70` | 04:00 sáng | Mộc tinh, Hỏa tinh trên cao |

**Giá trị tham chiếu ở U1** (độ cao, hướng; kết quả hiện trên danh sách và chip):
Sirius 3°, 109° · Orion (tâm chòm) 30°, 87° · M42 23°, 106° · M45 57° · M57 5°, 304° · M41 1° · Mặt Trăng 25°, 69° (sáng 94%) · M13, M4, M44, M47 đang dưới đường chân trời (M13 ở −16°).
**U2:** Sirius ở −56°, 271° (dưới đường chân trời); Mặt Trời cao khoảng 48°. **U3:** Mộc tinh 66°, 105°.

> **Lưu ý:** trên điện thoại có cảm biến, app bắt đầu ở chế độ cảm biến và ghi đè `az/alt` trong địa chỉ. Các test dùng địa chỉ (U1–U3) nên chạy trên **máy tính** (không có cảm biến, app tự về chế độ kéo tay sau khoảng 3 giây). Các test mũi tên chỉ hướng cần điện thoại thật.

## Bảng test case

### A. Luồng chính: tìm và dẫn hướng

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-01 | Nút tìm kiếm | Mở app, nhìn góc trên bên trái | Có nút kính lúp ngay dưới nút "i", không bị che bởi thông báo | |
| TC-02 | Mở hộp thoại | Bấm kính lúp | Hộp thoại "Tìm thiên thể" mở, con trỏ nhấp nháy sẵn trong ô gõ (bàn phím ảo hiện trên điện thoại), có dòng gợi ý ví dụ | |
| TC-03 | Gõ và xem kết quả | Mở U1 trên máy tính, gõ "sir" | Chỉ một kết quả: "Sirius", dòng phụ "Sao · độ sáng −1,4 · trên trời, cao 3°" | |
| TC-04 | Chọn bằng Enter | Gõ "sir", nhấn Enter | Hộp thoại đóng. Bản đồ xoay để Sirius ở giữa màn hình, có vòng khoanh màu hổ phách và tên "Sirius" bên cạnh | |
| TC-05 | Chip đích | Sau TC-04 nhìn phía trên thanh nút dưới | Chip hiện "Sirius · cao 3° · hướng 109°" kèm nút ✕ | |
| TC-06 | Xóa đích | Bấm ✕ trên chip | Chip biến mất, vòng khoanh biến mất | |
| TC-07 | Chọn bằng chạm | Gõ "orion", chạm vào kết quả "Orion" | Hộp thoại đóng, bản đồ xoay tới tâm chòm Orion (cao khoảng 30°, hướng khoảng 87°), chip "Orion · cao 30° · hướng 87°" | |
| TC-08 | Đóng không chọn | Mở hộp thoại, bấm "Đóng" (rồi thử lại bằng Esc) | Hộp thoại đóng, không có đích nào được đặt | |
| TC-09 | Đổi đích | Chọn Sirius, rồi tìm và chọn "Rigel" | Đích chuyển sang Rigel, chip đổi, chỉ còn một vòng khoanh | |
| TC-10 | Dẫn hướng bằng mũi tên (điện thoại) | Ngoài trời, bật "Cảm biến". Tìm "Moon" (hoặc một hành tinh đang trên trời), chọn | Điện thoại không tự xoay màn hình. Có mũi tên màu hổ phách ở mép màn hình chỉ hướng cần xoay, kèm số độ còn lại | |
| TC-11 | Mũi tên tới nơi (điện thoại) | Làm theo TC-10, xoay điện thoại theo mũi tên | Số độ giảm dần. Khi vào khung nhìn, mũi tên biến mất và có vòng khoanh quanh thiên thể, cùng tên. Đối chiếu với bầu trời thật: thiên thể thật nằm gần tâm vòng ngắm | |
| TC-12 | Mũi tên có đúng hướng | Chọn một thiên thể ở phía sau lưng, rồi một ở trên đỉnh đầu, một ở dưới chân trời | Mũi tên chỉ đúng phía cần xoay (qua trái/phải, lên, xuống), không đổi hướng thất thường | |
| TC-13 | Mũi tên không đè lên nút | Với TC-10, xoay để mũi tên chạy dọc cả bốn mép | Mũi tên không bao giờ nằm dưới nút "i", kính lúp, nút mặt trăng, chip hay thanh nút dưới | |

### B. Từng loại thiên thể

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-14 | Sao có tên | U1: tìm "betelgeuse", "vega", "rigil kentaurus" | Cả ba tìm được, dòng phụ có "Sao" và độ sáng. Vega không nằm trên bản đồ khi dưới chân trời nhưng vẫn chọn được | |
| TC-15 | Chòm sao | Tìm "canis minor", "taurus", "serpens" | Tìm được bằng tên IAU. "serpens" ra hai mục: Serpens Caput và Serpens Cauda | |
| TC-16 | Mặt Trời | U2: tìm "sun" | Kết quả "Sun", dòng phụ "Mặt Trời · trên trời, cao …" (không có độ sáng). Chọn thì vòng khoanh lớn hơn đĩa Mặt Trời | |
| TC-17 | Mặt Trăng | U1: tìm "moon" | "Moon · Mặt Trăng · trên trời, cao 25°". Chọn thì vòng khoanh bao quanh đĩa Mặt Trăng, tên "Moon" bên cạnh | |
| TC-18 | Hành tinh | U3: tìm "jupiter", rồi "mars" | Mỗi cái ra đúng một kết quả "Hành tinh · độ sáng … · trên trời, cao …". Mộc tinh cao khoảng 66°, vòng khoanh bao quanh chấm hành tinh | |
| TC-19 | Messier: M31 | Tìm "m31", "M 31", "ngc224", "NGC 224", "andromeda" | "m31", "M 31", "ngc224", "NGC 224" đều cho "M31 Andromeda" đầu tiên, dòng phụ "Thiên hà · độ sáng 3,4 · …". "andromeda" ra hai mục: chòm sao Andromeda và M31 Andromeda | |
| TC-20 | Messier: tên thường gọi | Tìm "orion nebula", "pleiades", "bodes", "ptolemys" | Ra M42, M45, M81 (Bode's Galaxy), M7 (Ptolemy's Cluster) | |
| TC-21 | Messier hiện khi chọn | U1: chọn "M42 Orion Nebula" | Bản đồ xoay tới M42, vòng khoanh nằm ngay dưới Đai Orion, nhãn "M42 Orion Nebula". M42 không hề hiện trên bản đồ khi chưa chọn | |
| TC-22 | Messier mờ | Tìm "m57", rồi "m51" | Dòng phụ có "cần ống nhòm hoặc kính" (độ sáng lớn hơn 6). Tìm "m45" thì không có dòng này | |
| TC-23 | Số liệu mẫu Messier | Tìm "m4" | Kết quả đầu là chính xác "M4"; M45, M44, M42, M47… theo sau | |

### C. Dữ liệu biên và sai

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-24 | Ô gõ trống | Mở hộp thoại, không gõ gì (rồi gõ vài chữ và xóa hết) | Chỉ có dòng gợi ý, không có danh sách. Enter không làm gì và không lỗi | |
| TC-25 | Toàn dấu cách | Gõ vài dấu cách | Như ô trống, không treo | |
| TC-26 | Không có kết quả | Gõ "zzzz" | Thông báo `Không tìm thấy "zzzz"…` nêu rõ những gì tìm được. Enter không làm gì | |
| TC-27 | Hành tinh không có | Gõ "uranus", "neptune" | Không tìm thấy (app chỉ có 5 hành tinh nhìn được bằng mắt thường) | |
| TC-28 | Sao không có tên | Gõ "hip 32349" hoặc "alpha canis majoris" | Không tìm thấy (chỉ sao có tên riêng tìm được) | |
| TC-29 | Tên tiếng Việt | Gõ "mặt trăng", "sao kim" | Không tìm thấy (đã quyết định chỉ dùng tên quốc tế); thông báo nhắc gõ tên quốc tế | |
| TC-30 | Hoa thường và dấu | Gõ "SIRIUS", "sIrIuS", "Síríus" | Cả ba cùng ra Sirius | |
| TC-31 | Khớp giữa tên | Gõ "kent", "taur" | "kent" ra Rigil Kentaurus và Menkent. "taur" ra Taurus trước, Rigil Kentaurus sau | |
| TC-32 | Ký tự đặc biệt | Gõ `<b>x</b>`, `<img src=x onerror=alert(1)>`, `' OR 1=1`, `%%%` | Chỉ hiện thành chữ trong thông báo "không tìm thấy". Không có hộp thoại nào bật lên, không có hình ảnh hay định dạng nào chèn vào | |
| TC-33 | Chuỗi rất dài | Dán một chuỗi 500 ký tự | Không treo, báo không tìm thấy, giao diện không vỡ | |
| TC-34 | Một chữ cái | Gõ "m", rồi "s" | Danh sách tối đa 8 mục, cuộn được nếu dài, có thanh cuộn màu theo bảng màu | |
| TC-35 | Hai sao trùng tên | Gõ "p eridani" | Hai kết quả cùng tên "p Eridani", sao sáng hơn (độ sáng 5,8) đứng trước | |
| TC-36 | Gõ nhanh | Gõ và xóa liên tục rất nhanh | Danh sách luôn khớp với chữ hiện tại, không đứng hình | |

### D. Trạng thái: dưới chân trời, thay đổi theo thời gian và vị trí

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-37 | Dưới đường chân trời | U1: tìm "m13", chọn | Dòng phụ ghi "dưới đường chân trời". Chip "M13 Great Hercules Cluster · dưới đường chân trời (−16°)", chữ xuống hai dòng, không bị cắt (kiểm tra cả ở màn hình 360px) | |
| TC-38 | Dẫn hướng khi dưới chân trời | U2: tìm "sirius", chọn (kéo tay) | Bản đồ xoay xuống tới Sirius dưới chân trời, chip "Sirius · dưới đường chân trời (−56°)". Ở chế độ cảm biến, mũi tên chỉ xuống | |
| TC-39 | Đích di động | Trên điện thoại (giờ thật) chọn "Moon", đợi 30 phút, kéo/xoay để xem lại | Vòng khoanh vẫn bám đúng Mặt Trăng, chip cập nhật độ cao và hướng (khoảng 15° mỗi giờ) | |
| TC-40 | Đổi vị trí | Chọn một đích, bấm tọa độ trên cùng, nhập vị trí khác (vd Sydney: −33.87, 151.21), Lưu | Chip cập nhật độ cao/hướng theo vị trí mới. Vòng khoanh dời theo. Với đích mà bầu trời Nam không thấy, chip ghi "dưới đường chân trời" | |
| TC-41 | Đích không lưu | Chọn một đích, đóng app hẳn rồi mở lại | Không còn đích nào (không có chip, không vòng khoanh) | |

### E. Quyền, offline, bàn phím

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-42 | Không có cảm biến | Chặn "Cảm biến chuyển động" cho trang, mở lại, tìm và chọn một sao | Tìm kiếm hoạt động bình thường ở chế độ kéo tay, bản đồ xoay tới đích | |
| TC-43 | Offline | Mở app một lần có mạng, bật chế độ máy bay, mở lại, tìm "orion" | Kết quả vẫn hiện đúng, chọn được, vòng khoanh/chip hoạt động (toàn bộ dữ liệu, kể cả Messier, nằm sẵn trong app) | |
| TC-44 | Bàn phím | Trên máy tính: Tab tới nút kính lúp, Enter để mở, gõ chữ, Tab sang kết quả, Enter; Esc | Mọi bước làm được bằng bàn phím; vòng focus màu nhấn hiện ở nút/kết quả đang chọn; Esc đóng hộp thoại | |
| TC-45 | Bấm nhầm | Mở hộp thoại, chạm ra vùng tối bên ngoài hộp thoại | Hộp thoại không bị đóng bất ngờ làm mất chữ đang gõ (hoặc đóng sạch, không lỗi) | |

### F. Giao diện

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-46 | Chế độ đỏ | Bật chế độ đỏ (nút mặt trăng), mở hộp thoại tìm, gõ "m4", chọn một kết quả | Hộp thoại, danh sách, thanh cuộn, ô gõ, vòng focus, chip, vòng khoanh: toàn bộ chỉ có màu đỏ trên nền đen, không trắng/xanh | |
| TC-47 | Màn hình nhỏ (360px) | Mở ở rộng 360px, chọn một đích | Nút dưới xuống hai hàng, chip nằm trên đó, không chồng lên nút nào, không bị tràn khỏi màn hình | |
| TC-48 | Tên đích dài | Chọn "M13 Great Hercules Cluster" ở màn hình hẹp | Tên nằm giữa ngay dưới vòng khoanh, đọc được hết, không tràn ra ngoài mép | |
| TC-49 | Màn hình lớn | Mở ở cửa sổ rộng hoặc máy tính bảng, mở hộp thoại tìm | Hộp thoại không quá rộng, danh sách cuộn khi dài, không vỡ bố cục | |
| TC-50 | Cảm ứng xuyên qua | Kéo ngón tay ở vùng trống ngay cạnh/giữa các nút dưới (ở chế độ kéo tay) | Bản đồ vẫn xoay (vùng trống giữa các nút không nuốt cảm ứng) | |
| TC-51 | Thông báo không đè nút | Gây thông báo (vd từ chối quyền vị trí) trong khi nhìn góc trên trái | Dòng thông báo nằm giữa hai cột nút, không che nút kính lúp hay nút mặt trăng | |
| TC-52 | Độ tương phản và cỡ chữ | Quan sát hộp thoại và chip ban đêm ở độ sáng màn hình thấp | Chữ đọc rõ ở cả hai chế độ (đo tự động: mọi màu chữ đạt tương phản ≥ 4,5:1). Chữ không nhỏ hơn 12px; ô gõ 16px (Chrome không tự phóng to trang khi gõ) | |
| TC-53 | Khớp `docs/ui-style.md` | Đối chiếu bằng mắt mục "Tìm thiên thể" trong file | Nút ≥ 48px, không emoji, không màu mới, nền mờ 40%, không đổ bóng, không hoạt ảnh | |

### G. Đối chiếu từng mục tiêu trong plan

| Mục tiêu / yêu cầu | Test case |
|---|---|
| Tìm kiếm một thiên thể theo tên | TC-02 đến TC-09, TC-14 đến TC-23 |
| Dẫn hướng + căn giữa (kéo tay: xoay tới và khoanh vòng) | TC-04, TC-05, TC-07, TC-21, TC-38 |
| Dẫn hướng + căn giữa (cảm biến: mũi tên, tới nơi thì vòng khoanh) | TC-10 đến TC-13 |
| Phạm vi: sao tên riêng, chòm sao, Mặt Trời, Mặt Trăng, hành tinh | TC-14 đến TC-18 |
| Thêm Messier (110 vật thể, nhắn "cần ống nhòm" khi mờ) | TC-19 đến TC-23 |
| Chỉ tên quốc tế | TC-27 đến TC-30 |
| Dưới chân trời vẫn dẫn hướng và báo rõ | TC-37, TC-38 |
| Đích di động và thay đổi theo vị trí | TC-39, TC-40 |
| Chạy offline | TC-43 |
| Phong cách UI, chế độ đỏ, màn hình nhỏ/lớn, bàn phím | TC-44, TC-46 đến TC-53 |
| Dữ liệu biên, sai, lỗi | TC-24 đến TC-36, TC-42 |

## Hướng dẫn thử (dành cho người không viết code)

1. **Thử cơ bản (làm trên điện thoại, nơi nào cũng được):** mở app, bấm kính lúp, gõ "Sirius", chạm vào kết quả. Xem chip hiện ở dưới và (nếu chế độ cảm biến đang bật) mũi tên ở mép màn hình. Bấm ✕ để xóa.
2. **Thử với vật thể thật ngoài trời (quan trọng nhất):** bật "Cảm biến" và vẽ số 8 để hiệu chuẩn la bàn. Tìm một thứ bạn đã nhìn thấy bằng mắt, ví dụ Mặt Trăng, một hành tinh sáng, hoặc Pleiades ("M45"). Chọn nó, xoay điện thoại theo mũi tên, rồi so xem thiên thể thật có nằm gần tâm vòng khoanh không. Sai vài độ do la bàn là bình thường; dùng nút "Căn Polaris" trước nếu lệch nhiều.
3. **Các test dùng địa chỉ có đuôi `?lat=...` (U1, U2, U3):** làm trên **máy tính**. Mở địa chỉ app, gõ thêm phần đuôi vào thanh địa chỉ của trình duyệt, nhấn Enter, chờ khoảng 4 giây rồi thử. Nhớ: giờ trong đuôi (`t=`) là giờ UTC, chậm hơn giờ Việt Nam 7 tiếng. Với các đuôi này giờ bị cố định nên các giá trị "độ cao, hướng" khớp với bảng tham chiếu.
4. **Ghi kết quả:** điền **Pass** nếu đúng "Kết quả mong đợi", **Fail** nếu sai, kèm: làm bước nào, thấy gì, điện thoại gì, ảnh chụp màn hình nếu được.
5. **Khi mũi tên rung hoặc lệch:** thử vẽ số 8 để hiệu chuẩn lại la bàn và tránh xa kim loại, loa. Cảm biến la bàn điện thoại có thể lệch vài đến chục độ; đó là giới hạn phần cứng.
6. **Vài điều bình thường, đừng báo là lỗi:** nhiều vật thể Messier không nhìn thấy được bằng mắt thường (chỉ 27 trong 110); Uranus/Neptune và các sao không có tên không tìm được; gõ tên tiếng Việt không ra kết quả.

## Lưu ý và giới hạn đã biết

- Messier không vẽ sẵn lên bản đồ, chỉ hiện (vòng khoanh và tên) khi bạn chọn tìm.
- Sao không có tên riêng (khoảng 4.700 trong 5.070 sao) không tìm được.
- Không có giờ mọc/lặn: nếu vật thể đang dưới chân trời, app chỉ báo độ cao âm và chỉ hướng, không nói bao giờ mọc.
- Tọa độ sao theo J2000, chưa bù tiến động (lệch khoảng 0,36°); mũi tên và vòng khoanh theo cùng quy ước đó.
