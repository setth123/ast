# Test case: Sky Map

Bạn tự thử và điền Pass/Fail vào cột cuối. Phần "Hướng dẫn thử" ở cuối dành cho người không viết code.

## Setup

**Thiết bị và trình duyệt**
- Điện thoại Android, Chrome (bản mới), bật Cảm biến chuyển động và Vị trí.
- Một máy tính có Chrome (cho các test dùng URL, xem lưu ý bên dưới).
- Nên thử ngoài trời, buổi tối, trời quang. Có thể mở thêm ứng dụng tham chiếu (Stellarium, Google Sky Map) để so.

**Địa chỉ app** (viết tắt là `<ĐỊA-CHỈ>` trong bảng): địa chỉ HTTPS bạn đã host. Phải là HTTPS thì cảm biến và GPS mới hoạt động.

**Chạy thử trên máy tính (không cần host)**
```
cd /home/thanhnguyen/Documents/Ast
python3 -m http.server 8000
```
rồi mở `http://localhost:8000` (localhost vẫn được coi là an toàn). Chạy bộ test tự động: `node --test` (kỳ vọng: 76 đạt, 0 lỗi).

**Dữ liệu mẫu: các URL cố định (chạy trên máy tính)**
Thêm vào sau `<ĐỊA-CHỈ>` để cố định vị trí, giờ và hướng nhìn: `?lat=..&lon=..&t=..(giờ UTC)&az=..&alt=..&fov=..`

| Tên | Phần thêm vào URL | Kỳ vọng |
|---|---|---|
| U1 Orion mọc | `?lat=21.03&lon=105.85&t=2026-11-26T14:00:00Z&az=100&alt=30&fov=70` | Đai Orion ở khoảng giữa màn hình, Betelgeuse bên trái, Rigel bên phải, Sirius sát chân trời phía dưới |
| U2 Trăng lưỡi liềm | `?lat=21.03&lon=105.85&t=2026-12-13T12:00:00Z&az=238&alt=22&fov=25` | Mặt Trăng ở tâm, nhãn "Moon 17%", phần sáng mảnh ở dưới-phải |
| U3 Trăng khuyết lồi | `?lat=21.03&lon=105.85&t=2026-11-28T15:00:00Z&az=71&alt=10&fov=25` | Nhãn "Moon 78%", phần sáng ở dưới, mảng tối ở trên |
| U4 Mộc tinh và Hỏa tinh | `?lat=21.03&lon=105.85&t=2026-11-25T21:00:00Z&az=104&alt=62&fov=30` | Hai chấm hổ phách gần nhau (khoảng 3°), nhãn Jupiter và Mars, trong chòm Leo |
| U5 Mặt Trời ban ngày | `?lat=21.03&lon=105.85&t=2026-11-26T05:00:00Z&az=180&alt=45&fov=60` | Chấm hổ phách lớn có quầng, nhãn Sun, độ cao khoảng 48° |
| U6 Polaris ở London | `?lat=51.5&lon=-0.12&t=2026-11-26T14:00:00Z&az=0&alt=51.5&fov=20` | Polaris (sáng hơn các sao quanh) ngay cạnh tâm |

> **Lưu ý:** trên điện thoại có cảm biến, app bắt đầu ở chế độ cảm biến và ghi đè hướng nhìn `az/alt` trong URL. Vì vậy các test dùng URL (TC-10 đến TC-13, TC-19) nên chạy trên **máy tính**.

## Bảng test case

### A. Luồng chính: bản đồ sao theo cảm biến

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-01 | Mở app lần đầu | Mở `<ĐỊA-CHỈ>` trên điện thoại | Nền tối, hiện sao, thanh trên cùng có hai nút liền kề (tọa độ và giờ), bốn nút nhỏ ở các góc trên (hai cột), bốn nút ở dưới | |
| TC-02 | Lấy vị trí GPS | Lần đầu mở, bấm Cho phép khi Chrome hỏi vị trí | Thông báo "Vị trí GPS: …", tọa độ trên cùng khớp nơi bạn đứng (sai vài km là bình thường) | |
| TC-03 | Bản đồ đi theo điện thoại | Chế độ Cảm biến đang sáng. Giơ điện thoại, mặt sau hướng lên trời, xoay và ngẩng chậm | Bản đồ xoay theo mượt, không giật mạnh. Có vòng tròn ngắm ở giữa. Quay về hướng Bắc thì chữ N ở gần giữa, Đông ở bên phải | |
| TC-04 | Hướng đúng với bầu trời thật | Tìm một vật thể dễ thấy (Mặt Trăng, sao Kim, Orion, Bắc Đẩu). Hướng điện thoại vào nó | Vật thể đó nằm gần tâm ngắm (lệch dưới khoảng 10° là chấp nhận được khi chưa căn chỉnh) | |
| TC-05 | Căn chỉnh theo một vật thể sáng (nút "Căn Polaris" cũ đã đổi) | Ngoài trời, bấm "Căn chỉnh", chọn một vật thể đang thấy (Mặt Trăng, hành tinh, sao sáng; chi tiết ở `tonight-planner-testcases.md`), xoay điện thoại theo mũi tên cho mặt sau hướng vào nó, bấm "Căn" trên khung dưới | Thông báo "Đã căn theo …: lệch …°", ô "Lệch" đổi số, bản đồ dịch để vật thể về tâm. Sau đó các sao khác khớp hơn | |
| TC-06 | Nhập tay độ lệch | Gõ số (vd 5) vào ô "Lệch" rồi bấm ra ngoài | Bản đồ xoay quanh trục thẳng đứng đúng khoảng đó, giá trị được nhớ khi mở lại | |
| TC-07 | Chuyển sang kéo tay | Bấm nút "Cảm biến" để tắt. Kéo một ngón, pinch hai ngón | Nút hết sáng, mất vòng ngắm, kéo xoay được, pinch zoom được. Hướng nhìn tiếp tục từ chỗ vừa quay, không nhảy | |
| TC-08 | Bật lại cảm biến | Bấm "Cảm biến" lần nữa | Bản đồ lại theo điện thoại. Kéo ngón tay không còn đổi hướng | |
| TC-09 | Cập nhật theo thời gian | Để app mở yên 10 phút với chế độ kéo tay | Sao dịch dần về phía Tây (khoảng 2,5° trong 10 phút). Giờ trên cùng tự cập nhật | |

### B. Nhãn, chòm sao, Mặt Trời, Mặt Trăng, hành tinh

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-10 | Chòm sao và tên quốc tế | Mở U1 trên máy tính | Thấy đường nối chòm sao. Nhãn chòm sao viết hoa bằng tên IAU (ORION, TAURUS, GEMINI, CANIS MINOR, LEPUS…), không có "Bull", "Twins". Tên sao: Betelgeuse, Rigel, Bellatrix, Aldebaran, Sirius | |
| TC-11 | Bật/tắt nhãn | Bấm "Lớp", tắt công tắc "Tên sao, chòm sao, hành tinh", đóng hộp thoại (nút "Nhãn" cũ đã được thay bằng nút "Lớp") | Chữ biến mất (cả tên sao, chòm sao, hành tinh), đường nối chòm sao và các chấm vẫn còn. Bấm lại thì chữ hiện. Tải lại trang vẫn nhớ trạng thái | |
| TC-12 | Nhãn theo mức zoom | Ở U1 zoom ra hết cỡ rồi zoom vào hết cỡ | Zoom ra: chỉ tên các sao sáng nhất. Zoom vào: nhiều tên sao mờ hơn. Nhãn không chồng đè lên nhau | |
| TC-13 | Pha Mặt Trăng | Mở U2 rồi U3 | U2: lưỡi liềm mảnh, nhãn "Moon 17%". U3: gần tròn, nhãn "Moon 78%". Phần sáng quay về phía Mặt Trời (dưới đường chân trời). So thêm với lịch âm hoặc app khác: phần trăm chiếu sáng lệch dưới khoảng 2% | |
| TC-14 | Hành tinh | Mở U4 | Mộc tinh và Hỏa tinh là chấm màu hổ phách, khác màu sao, có nhãn. Mộc tinh to và sáng hơn Hỏa tinh | |
| TC-15 | Hành tinh với app khác | Ngoài trời, đối chiếu vị trí các hành tinh với Stellarium cho cùng giờ | Cùng vị trí trong sai số dưới khoảng 1° (khoảng 2 lần đường kính Mặt Trăng) | |
| TC-16 | Mặt Trời | Mở U5 | Chấm hổ phách lớn có quầng, nhãn "Sun". Khi Mặt Trời dưới đường chân trời thì mờ đi | |
| TC-17 | Vật thể dưới chân trời | Ở U1 nhìn xuống dưới đường chân trời | Sao, đường nối, hành tinh dưới chân trời mờ hơn. Nhãn không hiện cho vật thể dưới chân trời | |

### C. Vị trí và thời gian

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-18 | Nhập tay vị trí | Chạm dòng tọa độ trên cùng. Nhập vĩ độ 10.8, kinh độ 106.7, bấm Lưu | Hộp thoại đóng, thanh trên đổi thành "10.80°N 106.70°E", bầu trời đổi theo | |
| TC-19 | Bán cầu Nam | Nhập vĩ độ -33.87, kinh độ 151.21 | Hiển thị "33.87°S 151.21°E". Mở "Căn chỉnh" thì Polaris không còn trong danh sách gợi ý (nó dưới đường chân trời ở bán cầu Nam). Mở U6 trên máy tính để kiểm tra Polaris ở London | |
| TC-20 | Nhập sai | Thử lần lượt: vĩ độ 91, kinh độ -181, để trống, gõ chữ | Không lưu được, vị trí cũ giữ nguyên, có báo lỗi của trình duyệt hoặc của app, không treo | |
| TC-21 | Từ chối quyền vị trí | Vào Cài đặt trang web, chặn Vị trí, xóa dữ liệu trang rồi mở lại | Thông báo bị từ chối, đang dùng Hà Nội, hướng dẫn chạm vào tọa độ để nhập tay. Dùng nhập tay vẫn bình thường | |
| TC-22 | Vị trí nhập tay được giữ | Nhập tay một vị trí, đóng hẳn app, mở lại (GPS vẫn được phép) | Vẫn là vị trí đã nhập tay, không bị GPS ghi đè | |
| TC-23 | Nút "Dùng GPS" | Mở hộp thoại, bấm "Dùng GPS" | Chuyển sang vị trí GPS, hộp thoại đóng. Nếu GPS lỗi thì hộp thoại ở lại và báo "Hãy nhập tay" | |
| TC-24 | Tọa độ cực | Thử (90, 0), (-90, 0), (0, 180), (0, -180) | Không treo, sao vẫn hiện, tọa độ hiển thị đúng | |
| TC-25 | Tọa độ rất dài | Nhập vĩ độ 21.0345678901234 | Chấp nhận. Thanh trên chỉ hiện 2 chữ số thập phân, bố cục không vỡ | |

### D. Chế độ đỏ, offline, cài đặt

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-26 | Chế độ đỏ | Bấm nút hình mặt trăng ở góc phải | Toàn bộ giao diện chỉ còn đỏ trên nền đen (sao, nhãn, nút, hộp thoại, vòng focus). Không có xanh, trắng chói. Thanh trình duyệt cũng tối | |
| TC-27 | Nhớ chế độ đỏ | Bật chế độ đỏ, đóng rồi mở lại app | Mở ra đã đỏ ngay, không lóe màu sáng | |
| TC-28 | Giữ màn hình sáng | Mở app, để yên không chạm lâu hơn thời gian tắt màn hình của máy | Màn hình không tự tắt | |
| TC-29 | Chạy offline | Mở app một lần khi có mạng. Bật chế độ máy bay. Đóng hẳn rồi mở lại app | App chạy đủ: bản đồ, nhãn, chế độ đỏ, cảm biến. GPS có thể không lấy được (dùng vị trí đã lưu) | |
| TC-30 | Lần đầu mà chưa có mạng | Xóa dữ liệu trang, bật máy bay, mở địa chỉ app | Không mở được (Chrome báo không có kết nối). Đây là giới hạn đã biết: cần mở online ít nhất một lần | |
| TC-31 | Cài vào màn hình chính | Menu Chrome, "Cài đặt ứng dụng" hoặc "Thêm vào màn hình chính" | Có biểu tượng Orion với sao hổ phách. Mở lên chạy toàn màn hình, không có thanh địa chỉ | |
| TC-32 | Khóa dọc | Với app đã cài, xoay điện thoại ngang, bật xoay tự động | Màn hình giữ dọc | |
| TC-33 | Hộp thoại giới thiệu | Bấm nút "i" góc trên bên trái | Thấy nguồn: HYG (CC BY-SA 4.0), d3-celestial (BSD-3), công thức Schlyter. Có nút Đóng | |
| TC-34 | Cập nhật bản mới | Khi có bản mới được host, mở app khi có mạng | App tải bản mới (có thể cần mở lại lần hai) | |

### E. Lỗi, trống, điều kiện đặc biệt

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-35 | Cảm biến bị chặn | Cài đặt trang web, chặn "Cảm biến chuyển động", mở lại | Sau khoảng 3 giây có thông báo không nhận được dữ liệu, nút "Cảm biến" tắt, kéo tay vẫn dùng được | |
| TC-36 | Máy không có cảm biến | Mở trên máy tính | Cùng thông báo trên sau khoảng 3 giây, chuyển sang kéo bằng chuột. Lăn chuột để zoom | |
| TC-37 | Căn chỉnh khi cảm biến tắt | Tắt "Cảm biến", bấm "Căn chỉnh" | Hộp thoại không có danh sách, chỉ ghi "Bật chế độ cảm biến trước khi căn chỉnh" | |
| TC-38 | Căn chỉnh khi hướng quá cao | Bật cảm biến, chọn một vật thể từ "Căn chỉnh", hướng điện thoại gần thẳng lên trời (trên 70°), bấm "Căn" | Thông báo "Quá cao để căn (trên 70°)…", độ lệch không đổi | |
| TC-39 | Độ lệch cực đoan | Gõ vào "Lệch": 180, -180, 720, rồi chữ "abc" | Không treo. Số lớn chỉ xoay bản đồ. Chữ thì coi là 0 | |
| TC-40 | Ngẩng thẳng lên, hướng xuống đất | Bật cảm biến, hướng điện thoại thẳng lên thiên đỉnh, rồi thẳng xuống đất | Bản đồ vẫn vẽ, không giật loạn, không lỗi. Hướng xuống đất thấy phần dưới đường chân trời mờ | |
| TC-41 | Giới hạn zoom | Pinch ra và vào hết cỡ | Dừng ở khoảng 10° (rất gần) và 120° (rất xa), không đảo ngược | |
| TC-42 | Vùng ít sao | Zoom vào hết cỡ ở một vùng trời trống | Chỉ vài chấm sao, không lỗi, không màn hình trắng | |
| TC-43 | Mạng chậm (trạng thái tải) | Giới hạn mạng chậm trong Chrome rồi mở lần đầu | Trong lúc tải màn hình tối trống, sau đó hiện bản đồ. (Chưa có chỉ báo "đang tải", đã ghi ở mục lưu ý) | |

### F. Giao diện

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-44 | Màn hình nhỏ (rộng khoảng 360px) | Mở trên điện thoại nhỏ hoặc thu nhỏ cửa sổ Chrome xuống 360px | Các nút ở dưới xuống hai hàng, không bị cắt hay tràn ra ngoài | |
| TC-45 | Màn hình lớn | Mở trên máy tính bảng hoặc cửa sổ trình duyệt lớn | Bố cục không vỡ, nút vẫn gọn ở giữa dưới, hộp thoại không quá rộng | |
| TC-46 | Xoay ngang trong tab trình duyệt | Mở trong Chrome (chưa cài), bật xoay tự động, xoay ngang, bật cảm biến | Bản đồ vẫn khớp với hướng điện thoại (phần này chưa được thử trên máy thật, nếu lệch hãy ghi lại) | |
| TC-47 | Bàn phím | Trên máy tính: Tab qua các nút, Enter hoặc Space để bấm, Esc để đóng hộp thoại | Mọi nút tới được bằng Tab, có vòng focus màu nhấn (hổ phách, hoặc đỏ ở chế độ đỏ), Esc đóng hộp thoại | |
| TC-48 | Độ tương phản | Ban đêm, độ sáng màn hình thấp | Chữ nhãn, nút, thông báo đọc được rõ ở cả hai chế độ. (Đo tự động: mọi cặp màu chữ/nền ≥ 4,5:1) | |
| TC-49 | Dữ liệu rất dài hoặc rất ngắn | Xem nhãn dài ("Rigil Kentaurus", "Serpens Caput"), nhập vĩ độ "0", kinh độ "0" | Nhãn không đè lên nhau, không tràn khỏi màn hình (có thể bị cắt ở mép), thanh trên vẫn gọn | |
| TC-50 | Khớp `docs/ui-style.md` | Đối chiếu bằng mắt | Nền tối `#05070D`, không có gradient tím-xanh, không emoji dùng làm biểu tượng, nút ≥ 48px, chữ ≥ 12px, nút nền mờ 40% không đổ bóng, chế độ đỏ chỉ có dải đỏ | |

### G. Đối chiếu từng mục tiêu trong plan

| Mục tiêu / yêu cầu | Test case |
|---|---|
| Bản đồ sao theo cảm biến | TC-03, TC-04, TC-05, TC-07, TC-08, TC-40 |
| Dùng cá nhân, mắt thường | TC-01 đến TC-04, TC-15 |
| Tên quốc tế | TC-10 |
| Chế độ đỏ | TC-26, TC-27 |
| Offline | TC-29, TC-30 |
| Mặt Trời, Mặt Trăng, hành tinh, pha | TC-13 đến TC-17 |
| Vị trí GPS, nhập tay, lưu | TC-02, TC-18 đến TC-25 |
| Độ lệch từ trường thủ công | TC-05, TC-06, TC-39 |
| Webapp cài được, HTTPS | TC-01, TC-31, TC-32 |
| Giữ màn hình sáng | TC-28 |
| Nguồn dữ liệu, giấy phép | TC-33 |

## Hướng dẫn thử (dành cho người không viết code)

1. **Chuẩn bị.** Mở Chrome trên điện thoại, vào địa chỉ app. Khi Chrome hỏi quyền Vị trí thì bấm Cho phép. Mở thêm Stellarium (hoặc Google Sky Map) để có chỗ so sánh.
2. **Cầm điện thoại đúng cách.** Giơ điện thoại lên như đang chụp ảnh bầu trời: mặt sau hướng về phía bạn muốn nhìn. Vòng tròn hổ phách ở giữa màn hình là hướng mặt sau điện thoại đang chỉ.
3. **Hiệu chuẩn la bàn trước khi thử hướng.** Cầm điện thoại, vẽ chữ số 8 trong không khí vài lần, tránh xa vật kim loại, xe cộ, loa. Cảm biến la bàn rất dễ bị nhiễu.
4. **Căn chỉnh.** Tìm sao Bắc Đẩu (Polaris, ở hướng Bắc, độ cao bằng vĩ độ nơi bạn đứng, khoảng 21° ở Hà Nội). Hoặc dễ hơn: bấm "Căn chỉnh", chọn Mặt Trăng hay một hành tinh sáng đang thấy, hướng mặt sau điện thoại vào nó, bấm "Căn" trên khung dưới.
5. **Các test dùng địa chỉ có đuôi `?lat=...`** (U1 đến U6): làm trên **máy tính**. Mở địa chỉ app, gõ thêm phần đuôi vào thanh địa chỉ, nhấn Enter. Nhớ: giờ trong đuôi (`t=`) là giờ UTC, chậm hơn giờ Việt Nam 7 tiếng.
6. **Ghi kết quả.** Điền **Pass** nếu đúng như cột "Kết quả mong đợi". Điền **Fail** nếu sai, và ghi kèm: làm bước nào, thấy gì, điện thoại gì, chụp màn hình nếu được.
7. **Nếu bản đồ lệch so với bầu trời thật:** đó có thể là giới hạn của la bàn điện thoại (lệch vài đến chục độ). Thử hiệu chuẩn lại và căn chỉnh theo Polaris trước khi kết luận là lỗi (TC-04, TC-05).
8. **Thử chế độ đỏ ngoài trời tối** (TC-26): đây là tính năng quan trọng để mắt không bị chói.

## Lưu ý và giới hạn đã biết

- Chưa có bù tiến động: tọa độ sao theo J2000, lệch khoảng 0,36° so với năm 2026 (mắt thường không thấy). Hành tinh và Mặt Trăng tính cho đúng ngày nên khoảng cách tương đối giữa chúng và sao có thể sai khoảng 0,4°.
- Cần mở online ít nhất một lần thì mới chạy offline được (TC-30).
- Không có khúc xạ khí quyển (chỉ ảnh hưởng vật thể sát chân trời).
- Chưa có chỉ báo "đang tải" (TC-43).
