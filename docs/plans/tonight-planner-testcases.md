# Test case: Tối nay có gì, giờ mọc/lặn, thanh trượt thời gian, căn chỉnh theo vật thể sáng

Bạn tự thử và điền Pass/Fail vào cột cuối. Phần "Hướng dẫn thử" ở cuối dành cho người không viết code.
Các test case của tính năng khác nằm ở `sky-map-testcases.md` (bản đồ, cảm biến, vị trí, chế độ đỏ, offline) và `search-object-testcases.md` (tìm kiếm).

## Setup

**Thiết bị**
- Điện thoại Android, Chrome (bản mới), địa chỉ app HTTPS bạn đã host (viết tắt `<ĐỊA-CHỈ>`). Cảm biến và vị trí được phép.
- Một máy tính có Chrome cho các test dùng địa chỉ có đuôi `?...`. Các test **căn chỉnh** cần cảm biến nên làm trên **điện thoại**.

**Chạy thử trên máy tính (không cần host)**
```
cd /home/thanhnguyen/Documents/Ast
python3 -m http.server 8000
```
rồi mở `http://localhost:8000`. Bộ test tự động: `node --test` (kỳ vọng: 210 đạt, 0 lỗi).

**Địa chỉ mẫu cố định giờ và vị trí** (thêm vào sau `<ĐỊA-CHỈ>`; `t=` là giờ UTC, chậm hơn giờ Việt Nam 7 tiếng):

| Tên | Đuôi địa chỉ | Dùng để thử |
|---|---|---|
| U1 | `?lat=21.03&lon=105.85&t=2026-11-26T14:00:00Z&az=180&alt=35&fov=70` | Hà Nội, 21:00 ngày 26/11/2026: hầu hết các test |
| U6 | `?lat=21.03&lon=105.85&t=2026-11-26T05:00:00Z&az=180&alt=35&fov=70` | Hà Nội, 12:00 trưa cùng ngày |
| U7 | `?lat=21.03&lon=105.85&t=2026-11-24T14:00:00Z&az=180&alt=35&fov=70` | Đêm trăng tròn |
| U8 | `?lat=21.03&lon=105.85&t=2026-12-09T14:00:00Z&az=180&alt=35&fov=70` | Đêm trăng non |
| U2 | `?lat=69.65&lon=18.96&t=2027-06-21T12:00:00Z&az=180&alt=35&fov=70` | Tromsø (69,65°B) giữa hè: Mặt Trời không lặn |
| U3 | `?lat=69.65&lon=18.96&t=2026-12-21T12:00:00Z&az=180&alt=35&fov=70` | Tromsø giữa đông: đêm địa cực |
| U4 | `?lat=69.65&lon=18.96&t=2027-05-10T12:00:00Z&az=180&alt=35&fov=70` | Tromsø đầu tháng 5: đêm trắng |
| U5 | `?lat=51.5&lon=-0.12&t=2027-06-21T12:00:00Z&az=180&alt=35&fov=70` | London giữa hè: không có đêm thiên văn |

**Giá trị tham chiếu ở U1** (giờ theo múi giờ Việt Nam; máy bạn có thể hiện kiểu 12 giờ "05:13 PM"):
- **Tối nay:** tiêu đề "Đêm 26/11"; "Mặt Trời lặn lúc 17:13, mọc lúc 06:14."; "Trời tối hẳn: 18:31 đến 04:56"; Mặt Trăng "Trăng khuyết cuối tháng, sáng 94%", "mọc 18:51", "Khoảng không Trăng: 18:31 đến 18:51".
- **Hành tinh** (thứ tự): Venus (độ sáng −4,7, đẹp nhất 05:50, cao 32°, hướng 116°, mọc 03:22), Jupiter (−1,9; cao 82°; mọc 23:07), Mercury (−0,7; cao 12°; mọc 04:51), Mars (0,6; cao 82°; mọc 23:23), Saturn (0,6; đẹp nhất 20:08, cao 70°; lặn 02:11). Cả 5 đều "nhìn được".
- **Dòng mọc/lặn trên chip** (24 giờ tới, giờ 24h): Sirius "cao nhất 02:18 mai (52°) · lặn 07:53 mai · mọc 20:39 mai"; Venus "mọc 03:22 mai · cao nhất 09:10 mai (60°) · lặn 14:57 mai"; Polaris "luôn trên đường chân trời trong 24 giờ tới · cao nhất 22:06 (22°)".
- **Mặt Trăng** (chip): "cao 25° · hướng 69°". Dịch +3 giờ: "cao 64° · hướng 71°". +1 ngày 3 giờ: "cao 50° · hướng 76°". +8 ngày 3 giờ: "dưới đường chân trời (−39°)". −2 ngày: "cao 53° · hướng 75°".
- **Gợi ý căn chỉnh** (điện thoại, cảm biến bật): Moon (cao 25°, hướng 69°), Capella (37°, 48°), Rigel (27°, 111°), Achernar (12°, 178°), Betelgeuse (24°, 91°), Saturn (66°, 214°), Altair (9°, 276°), Polaris (22°, 0°).

## Bảng test case

### A. "Tối nay có gì?"

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-01 | Nút "Tối nay" | Mở app, nhìn góc trên bên phải | Có nút biểu tượng mặt trời lặn ngay dưới nút mặt trăng (chế độ đỏ), cao bằng cột nút bên trái | |
| TC-02 | Mở hộp thoại | Bấm nút "Tối nay" | Hộp thoại hiện ngay với dòng "Đang tính…", rồi nội dung hiện (trên điện thoại trong khoảng 1 giây), không đứng hình | |
| TC-03 | Phần đầu đêm U1 | Mở U1 trên máy tính, bấm "Tối nay" | Tiêu đề "Đêm 26/11", "Mặt Trời lặn lúc 17:13, mọc lúc 06:14.", nhóm ĐỘ TỐI "Trời tối hẳn: 18:31 đến 04:56" | |
| TC-04 | Mặt Trăng U1 | Như TC-03, xem nhóm MẶT TRĂNG | "Trăng khuyết cuối tháng, sáng 94%", "mọc 18:51", "Khoảng không Trăng: 18:31 đến 18:51" | |
| TC-05 | Hành tinh U1 | Như TC-03, xem nhóm HÀNH TINH | Thứ tự Venus, Jupiter, Mercury, Mars, Saturn; mỗi hàng ghi độ sáng, lúc đẹp nhất, độ cao, hướng, giờ mọc hoặc lặn (đúng theo mục tham chiếu) | |
| TC-06 | Chạm hành tinh | Chạm hàng "Venus" | Hộp thoại đóng, Venus thành đích (chip "Venus · dưới đường chân trời (−78°)" kèm dòng mọc/lặn), bản đồ xoay xuống tới Venus | |
| TC-07 | Đối chiếu thực tế | Ngoài trời, vài ngày khác nhau: so giờ Mặt Trời lặn và "trời tối hẳn" với Stellarium hoặc lịch thiên văn | Lệch không quá khoảng 2–3 phút (app dùng chuẩn có khúc xạ khí quyển) | |
| TC-08 | Pha Mặt Trăng thật | Đối chiếu tên pha và phần trăm với lịch âm hoặc app khác | Cùng pha; phần trăm lệch dưới 2 điểm | |
| TC-09 | Đêm trăng tròn | Mở U7, bấm "Tối nay" | "Trăng tròn, sáng 100%", "đã lên lúc Mặt Trời lặn…", và "Trăng sáng suốt lúc trời tối, sao mờ sẽ khó thấy." | |
| TC-10 | Đêm trăng non | Mở U8, bấm "Tối nay" | "Trăng non, sáng 1%", "đã lên lúc Mặt Trời lặn · lặn 17:19", "Khoảng không Trăng: 18:34 đến 05:03". Không có chữ "đã lên khi trời tối" | |
| TC-11 | Hỏi ban ngày | Mở U6 (trưa), bấm "Tối nay" | Mô tả **đêm sắp tới**, giống hệt U1 (cùng tiêu đề "Đêm 26/11" và các số liệu) | |
| TC-12 | Hỏi sau nửa đêm | Mở U1, mở bảng giờ, kéo thanh trượt +5 giờ (02:00 ngày 27/11), bấm "Tối nay" | Vẫn là đêm 26/11 đang diễn ra (cùng nội dung như U1), không nhảy sang đêm sau | |
| TC-13 | Đổi đêm bằng thanh trượt | Mở U1, bảng giờ, bấm "+1 ngày" hai lần, bấm "Tối nay" | Tiêu đề "Đêm 28/11", các giờ khác với đêm 26/11 | |
| TC-14 | Đổi vị trí | Nhập tay Sydney (−33.87, 151.21), bấm "Tối nay" | Nội dung đổi theo vị trí: giờ lặn/mọc khác, hành tinh khác (Mercury "chỉ lên cao tối đa …°, khó thấy"). Giờ vẫn là giờ máy | |
| TC-15 | Giữa hè Bắc Cực | Mở U2, bấm "Tối nay" | Chỉ một câu: "Mặt Trời không lặn trong ngày này ở vị trí này, nên không có đêm để quan sát…", không có nhóm nào khác | |
| TC-16 | Đêm địa cực | Mở U3, bấm "Tối nay" | Tiêu đề "24 giờ từ 21/12", câu "Đêm địa cực: Mặt Trời không mọc…", vẫn có độ tối, Mặt Trăng và hành tinh (Venus "chỉ lên cao tối đa 7°…", Mercury "dưới đường chân trời cả đêm") | |
| TC-17 | Đêm trắng | Mở U4, bấm "Tối nay" | "Đêm trắng: trời không tối quá mức hoàng hôn dân sự.", không có dòng "Khoảng không Trăng", mọi hành tinh "không thấy (đêm không đủ tối)" | |
| TC-18 | Không có đêm thiên văn | Mở U5, bấm "Tối nay" | "Không có đêm thiên văn (trời không tối quá −18°). Tối nhất, ở mức hoàng hôn hàng hải: … đến …" | |
| TC-19 | Đóng và cuộn | Trong hộp thoại: cuộn danh sách; bấm "Đóng"; mở lại rồi bấm Esc | Cuộn mượt, chữ không bị cắt; đóng bằng nút và Esc đều được; có ghi chú cuối "Giờ theo đồng hồ máy…" | |
| TC-20 | Chế độ đỏ | Bật chế độ đỏ, mở "Tối nay", cuộn xuống cuối | Toàn bộ chỉ có màu đỏ trên nền đen (chữ, tiêu đề nhóm, hàng hành tinh, thanh cuộn, vòng tiêu điểm); không trắng/xanh | |
| TC-21 | Offline | Mở app một lần có mạng, bật chế độ máy bay, mở lại, bấm "Tối nay" | Vẫn tính và hiện đủ nội dung | |
| TC-22 | Màn hình nhỏ và lớn | Thử ở rộng 360px và cửa sổ lớn | Hộp thoại nằm trọn trong màn hình, không tràn; danh sách cuộn khi dài | |

### B. Giờ mọc, lặn, lên cao nhất trên chip

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-23 | Sao | U1: tìm "sirius", chọn | Chip có dòng thứ hai, thứ tự theo thời gian: "cao nhất 02:18 mai (52°) · lặn 07:53 mai · mọc 20:39 mai" | |
| TC-24 | Hành tinh | U1: chọn Venus | "mọc 03:22 mai · cao nhất 09:10 mai (60°) · lặn 14:57 mai" | |
| TC-25 | Mặt Trăng | U1: tìm "moon", chọn | Chip có dòng mọc/cao nhất/lặn của Mặt Trăng trong 24 giờ tới | |
| TC-26 | Luôn trên chân trời | U1: chọn "polaris" | "luôn trên đường chân trời trong 24 giờ tới · cao nhất 22:06 (22°)" | |
| TC-27 | Không bao giờ mọc | Mở U3 (Tromsø), tìm "acrux", chọn | "không mọc trong 24 giờ tới" | |
| TC-28 | Ghi chú ngày theo giờ đang xem | U1: kéo +2 ngày, chọn Jupiter | Các giờ có ghi chú tương đối so với giờ đang xem: "mọc 22:59 · cao nhất 05:22 mai (82°) · lặn 11:44 mai" | |
| TC-29 | Chip cập nhật | Chọn một đích, rồi đổi vị trí hoặc kéo thanh trượt | Cả dòng độ cao/hướng và dòng mọc/lặn đổi theo | |
| TC-30 | Mọi loại đích | Chọn một chòm sao ("orion") và một Messier ("m42") | Cả hai đều có dòng mọc/lặn hợp lý | |
| TC-31 | Định dạng giờ theo máy | Đổi máy sang định dạng 12 giờ/24 giờ | Chip, hộp thoại, nút giờ đều theo định dạng của máy | |

### C. Thanh trượt thời gian

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-32 | Thanh trên | Mở app | Hai nút liền kề: [tọa độ] và [giờ]; chạm tọa độ mở hộp thoại vị trí như cũ | |
| TC-33 | Mở/đóng bảng giờ | Chạm nút giờ, rồi chạm lần nữa | Bảng hiện trên thanh nút dưới (dòng "Đang xem giờ hiện tại", thanh trượt, 4 nút); chạm lần nữa thì ẩn | |
| TC-34 | Thanh trượt +3 giờ | U1: kéo thanh trượt tới "+3 giờ" (chọn Mặt Trăng làm đích) | Nút giờ đổi màu nhấn, viền nhấn, dòng thứ hai "+3 giờ", giờ hiện "00:00 27/11"; nhãn "Đang xem: … (+3 giờ so với bây giờ)"; chip Mặt Trăng "cao 64° · hướng 71°" | |
| TC-35 | +1 ngày | Từ TC-34 bấm "+1 ngày" | Độ lệch "+1 ngày 3 giờ"; chip "cao 50° · hướng 76°" | |
| TC-36 | +1 tuần | Từ TC-35 bấm "+1 tuần" | "+8 ngày 3 giờ"; chip "dưới đường chân trời (−39°)" | |
| TC-37 | Số âm | Bấm "−1 ngày" nhiều lần và kéo thanh trượt về −24 giờ | Độ lệch dùng dấu trừ thật, vd "−2 ngày"; chip (Mặt Trăng): "cao 53° · hướng 75°" | |
| TC-38 | Về hiện tại | Bấm "Về hiện tại" | Thanh trượt về giữa, nút giờ hết màu nhấn, nhãn "Đang xem giờ hiện tại", chip Mặt Trăng "cao 25° · hướng 69°", bầu trời đúng như lúc đầu. Bấm "+1 ngày" ngay sau đó cho đúng "+1 ngày" (không nhớ độ lệch cũ) | |
| TC-39 | Bầu trời đổi thật | Kéo thanh trượt +6 giờ | Sao dịch rõ về phía Tây (khoảng 90° sau 6 giờ), chòm sao mới lên | |
| TC-40 | Kéo nhanh | Kéo thanh trượt nhanh qua lại liên tục bằng ngón tay | Bản đồ theo mượt, không giật hay đứng hình; dừng ở đâu thì đúng giờ đó | |
| TC-41 | Giới hạn | Bấm "+1 tuần" thật nhiều lần (60+ lần), rồi kéo thanh trượt tới +24 giờ | Dừng ở "+366 ngày", không báo NaN hay lỗi; bấm tiếp không vượt | |
| TC-42 | Chip theo giờ đang xem | Chọn một đích rồi kéo thanh trượt | Chip đổi độ cao/hướng theo giờ đang xem (xem số mẫu TC-34 đến TC-37) | |
| TC-43 | Mở bằng địa chỉ có `t=` | Mở U1, kéo +3 giờ | Độ lệch tính từ giờ cố định đó (nút giờ hiện 00:00 27/11) | |
| TC-44 | Màn hẹp: thanh trên | Ở 360px, kéo thanh trượt để nút giờ đổi màu | Thanh trên không chồng nút "i" và nút chế độ đỏ; tọa độ có thể rút gọn bằng "…", nút giờ nguyên vẹn | |
| TC-45 | Màn hẹp: khung dưới | Ở 360px, chọn đích tên dài (M13), mở bảng giờ, xem cả thanh nút | Chip, bảng giờ, thanh nút (hai hàng) không chồng nhau và không tràn; khung dưới chiếm khoảng 40% chiều cao (chấp nhận được hay quá chật?) | |
| TC-46 | Chế độ đỏ | Bật chế độ đỏ, mở bảng giờ, kéo thanh trượt | Rãnh và núm thanh trượt, viền, nút giờ đều đỏ, không xám sáng | |
| TC-47 | Offline | Bật chế độ máy bay, mở bảng giờ | Vẫn dùng được | |

### D. Căn chỉnh theo vật thể sáng (làm trên điện thoại, ngoài trời hoặc với địa chỉ U1)

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-48 | Tên nút | Nhìn thanh nút dưới | Nút có chữ "Căn chỉnh" (không còn "Căn Polaris") | |
| TC-49 | Danh sách gợi ý | Bật "Cảm biến", bấm "Căn chỉnh" (với U1) | Hộp thoại có đoạn hướng dẫn và danh sách đúng như mục tham chiếu: Moon đầu tiên, sau đó Capella, Rigel, Achernar, Betelgeuse, Saturn, Altair, Polaris. Mỗi hàng ghi loại, độ sáng, độ cao, hướng | |
| TC-50 | Không có Mặt Trời | Mở danh sách ở nhiều giờ khác nhau | Không bao giờ có "Sun" trong danh sách | |
| TC-51 | Ban ngày | Mở U6 (trưa) rồi "Căn chỉnh" | Không có hàng nào; thông báo "Chưa có vật thể sáng nào ở độ cao phù hợp…" (khi Mặt Trăng đang trên trời ban ngày thì chỉ có Mặt Trăng) | |
| TC-52 | Polaris luôn có chỗ | Ở Hà Nội ban đêm mở danh sách | Polaris có mặt ở cuối danh sách (dù là sao dim nhất) khi nó cao từ 8° đến 70° | |
| TC-53 | Chọn một vật thể | Chạm "Moon" | Hộp thoại đóng, chip hiện (Moon · cao … · hướng …) kèm nút "Căn" và nút ✕; có mũi tên chỉ hướng; thông báo "Hướng mặt sau điện thoại vào Moon…" | |
| TC-54 | Khi nào hiện nút "Căn" | Thử: cảm biến tắt; đang xem giờ khác; đích dưới chân trời (vd Procyon ở U1); đích quá cao (trên 70°) | Trong cả bốn trường hợp chip **không** có nút "Căn". Ở trạng thái bình thường (cảm biến bật, giờ hiện tại, đích cao 3°–70°) thì có | |
| TC-55 | Căn thật với Mặt Trăng | Ngoài trời, hiệu chuẩn la bàn, hướng mặt sau điện thoại vào Mặt Trăng thật, bấm "Căn" | Thông báo "Đã căn theo Moon: lệch …°", ô "Lệch" đổi, vòng ngắm trùng vòng khoanh quanh Mặt Trăng | |
| TC-56 | Nhất quán giữa hai vật thể | Sau TC-55, chọn một vật thể ở hướng rất khác (vd một sao sáng), hướng điện thoại vào nó thật, bấm "Căn" | Độ lệch mới gần bằng độ lệch cũ (khác nhau dưới khoảng 3°) nếu la bàn lệch đều; nếu khác nhiều, có nhiễu từ nơi bạn đứng | |
| TC-57 | Độ cao chưa khớp | Chọn Mặt Trăng, nhưng nghiêng điện thoại ở độ cao khác hẳn (chênh hơn 15°), bấm "Căn" | Thông báo "Độ cao chưa khớp: điện thoại ở …°, vật thể ở …°. Nâng hoặc hạ điện thoại tới vật thể rồi bấm "Căn"", độ lệch không đổi | |
| TC-58 | Điện thoại hướng quá cao | Hướng điện thoại gần thẳng lên trời (trên 70°), bấm "Căn" | Thông báo "Quá cao để căn (trên 70°)…", độ lệch không đổi | |
| TC-59 | Cảm biến tắt | Tắt "Cảm biến", bấm "Căn chỉnh" | Hộp thoại không có danh sách, chỉ có "Bật chế độ cảm biến trước khi căn chỉnh." | |
| TC-60 | Đang xem giờ khác | Mở bảng giờ, kéo +1 giờ, bấm "Căn chỉnh" | Hộp thoại ghi "Về giờ hiện tại trước khi căn chỉnh…", không danh sách; chip không có nút "Căn". Về hiện tại thì mọi thứ trở lại | |
| TC-61 | Vừa bật cảm biến | Bật "Cảm biến", ngay lập tức chọn đích rồi bấm "Căn" khi chưa có dữ liệu | Nếu chưa có dữ liệu cảm biến: thông báo "Chưa có dữ liệu cảm biến…", không lỗi | |
| TC-62 | Nhập tay vẫn dùng được | Gõ số vào ô "Lệch" sau khi căn | Bản đồ xoay theo; giá trị được nhớ khi mở lại | |
| TC-63 | Chế độ đỏ | Bật chế độ đỏ, mở "Căn chỉnh", chọn một vật thể | Hộp thoại, danh sách, vòng tiêu điểm, chip có nút "Căn" đều chỉ có màu đỏ | |
| TC-64 | Chip ba nút | Ở 360px chọn đích tên dài rồi để hiện nút "Căn" và ✕ | Chip nằm trong màn hình, chữ xuống dòng, không chồng lên nút nào | |
| TC-65 | Offline | Bật chế độ máy bay, mở "Căn chỉnh" | Danh sách vẫn hiện | |

### E. Dữ liệu biên, lỗi, giao diện chung

| ID | Mục tiêu | Các bước | Kết quả mong đợi | Pass/Fail |
|---|---|---|---|---|
| TC-66 | Bàn phím | Trên máy tính: Tab tới nút giờ, Enter mở bảng; dùng phím mũi tên trên thanh trượt; Tab tới "Về hiện tại"; mở hộp thoại bằng Enter và đóng bằng Esc | Mọi bước làm được bằng bàn phím; vòng tiêu điểm màu nhấn (hổ phách, hoặc đỏ ở chế độ đỏ), không có vòng trắng | |
| TC-67 | Mở/đóng nhiều lần | Mở và đóng "Tối nay", "Căn chỉnh", bảng giờ mỗi cái 10 lần | Không lỗi, nội dung không bị lặp hay dồn | |
| TC-68 | Vị trí cực | Nhập vĩ độ 90, kinh độ 0 (Bắc Cực), bấm "Tối nay"; rồi vĩ độ −90 | Không treo; hiện thông báo hợp lý (đêm địa cực hoặc ngày địa cực) | |
| TC-69 | Đổi vị trí khi chip đang mở | Chọn một đích, đổi vị trí | Chip, vòng khoanh, dòng mọc/lặn đổi theo vị trí mới | |
| TC-70 | Đổi giờ của máy | Đổi múi giờ hoặc giờ hệ thống của điện thoại, mở lại app | Mọi giờ (nút giờ, "Tối nay", chip) theo giờ máy mới | |
| TC-71 | Tên dài | Chọn "M13 Great Hercules Cluster" ở 360px | Chip có hai đến ba dòng, không cắt phần "dưới đường chân trời (−…°)"; dòng mọc/lặn xuống dòng | |
| TC-72 | Hiệu năng | Trên điện thoại cũ: mở "Tối nay", kéo thanh trượt liên tục | Hộp thoại mở không treo (có dòng "Đang tính…"); kéo mượt | |
| TC-73 | Vùng chạm, cỡ chữ | Quan sát bằng mắt | Mọi nút mới cao ít nhất 48px; chữ không nhỏ hơn 12px; không dùng emoji làm biểu tượng | |
| TC-74 | Tương phản | Ban đêm, độ sáng màn hình thấp | Chữ đọc rõ ở cả hai chế độ (đo tự động: mọi cặp màu chữ/nền ≥ 4,5:1) | |
| TC-75 | Khớp `docs/ui-style.md` | Đối chiếu bằng mắt các mục "Giờ và dịch thời gian", "Tối nay có gì và dòng mọc/lặn", "Căn chỉnh la bàn" | Khớp: không màu mới, nền mờ 40%, không đổ bóng, không hoạt ảnh | |

### F. Đối chiếu từng mục tiêu

| Mục tiêu / yêu cầu | Test case |
|---|---|
| 1. "Tối nay có gì?" | TC-01 đến TC-22 |
| 2. Giờ mọc, lặn, lên cao nhất | TC-23 đến TC-31 |
| 3. Thanh trượt thời gian (±24 giờ, nhảy ngày/tuần, về hiện tại, chỉ báo màu nhấn) | TC-32 đến TC-47 |
| 4. Căn chỉnh theo vật thể sáng (gợi ý + mũi tên + nút "Căn") | TC-48 đến TC-65 |
| "Tối nay" theo giờ đang xem | TC-12, TC-13 |
| Vĩ độ cao (đêm trắng, đêm địa cực, ngày địa cực) | TC-15 đến TC-18, TC-27, TC-68 |
| Không bao giờ hướng vào Mặt Trời | TC-50, TC-51 |
| Chạy offline | TC-21, TC-47, TC-65 |
| Chế độ đỏ | TC-20, TC-46, TC-63 |
| Màn hình nhỏ, bàn phím, tương phản, ui-style | TC-22, TC-44, TC-45, TC-64, TC-66, TC-71 đến TC-75 |
| Dữ liệu biên và lỗi | TC-41, TC-54, TC-57 đến TC-61, TC-68 |

## Hướng dẫn thử (dành cho người không viết code)

1. **Thử cơ bản trên điện thoại:** mở app, bấm nút mặt trời lặn ở góc trên bên phải để xem "Tối nay"; chạm vào giờ ở thanh trên để mở bảng và kéo thử thanh trượt; chọn một thiên thể bằng ô tìm kiếm để xem dòng giờ mọc/lặn.
2. **Các test dùng địa chỉ có đuôi `?lat=...` (U1 đến U8):** làm trên **máy tính**. Mở địa chỉ app, gõ thêm phần đuôi vào thanh địa chỉ, nhấn Enter, chờ khoảng 4 giây. Giờ trong đuôi (`t=`) là giờ UTC; với đuôi này giờ bị cố định nên các số "cao …°, hướng …°" khớp bảng tham chiếu. **Các giờ trong hộp thoại là giờ của máy bạn**, nên nếu máy không ở múi giờ Việt Nam thì giờ sẽ khác bảng tham chiếu (phần mô tả và thứ tự vẫn đúng).
3. **Test căn chỉnh (TC-48 đến TC-65) cần điện thoại thật có cảm biến.** Bật "Cảm biến", vẽ số 8 trong không khí để hiệu chuẩn la bàn, tránh xa kim loại và loa. Test quan trọng nhất là **TC-55 và TC-56**: căn theo Mặt Trăng (hoặc hành tinh sáng) rồi thử lại với một vật thể khác hướng.
4. **Ghi kết quả:** điền **Pass** nếu đúng "Kết quả mong đợi", **Fail** nếu sai, kèm: làm bước nào, thấy gì, điện thoại gì, ảnh chụp màn hình nếu được.
5. **Vài điều bình thường, đừng báo là lỗi:** dòng "cao nhất" của một thiên thể có thể rơi vào ban ngày (đúng thực tế nhưng không hữu ích khi quan sát); Mercury hay "không thấy" vì quá gần Mặt Trời; khoảng không Trăng có thể chỉ 20 phút; hộp thoại "Căn chỉnh" có thể gợi ý cả vật thể thấp (8°–12°) vì quy tắc là từ 8°.

## Lưu ý và giới hạn đã biết

- **Giờ theo múi giờ của máy**, không theo múi giờ của vị trí đã nhập (nhập tay Sydney mà máy ở Việt Nam thì vẫn hiện giờ Việt Nam).
- **Giờ mọc/lặn theo chuẩn thiên văn có khúc xạ** (Mặt Trời/Mặt Trăng: mép trên chạm chân trời; sao/hành tinh: −0,57°), nên vật thể "mọc" khoảng 2 phút trước khi vượt đường chân trời vẽ trên bản đồ.
- Độ chính xác đã đối chiếu với JPL Horizons: giờ mọc/lặn của Mặt Trời và hành tinh lệch tối đa vài giây, Mặt Trăng tối đa khoảng 17 giây. Độ sáng Thủy tinh khi sát Mặt Trời có thể lệch khoảng 0,9 cấp (hành tinh đó khi ấy không nhìn được).
- Thanh trượt giới hạn khoảng ±1 năm.
- Căn chỉnh chỉ chỉnh **phương vị** (la bàn); độ cao (từ gia tốc kế) không cần chỉnh. Ngưỡng 15° giữa độ cao điện thoại và vật thể là con số chọn theo tính chất cảm biến, chưa thử trên máy thật.
