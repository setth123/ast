# UI Style - Sky Map

Dự án mới, chưa có design system; file này định nghĩa tối thiểu cho tác vụ hiện tại.

## Domain và người dùng
- Một người dùng (chủ dự án), quan sát bằng mắt thường, ngoài trời ban đêm, một
  tay cầm điện thoại giơ lên trời, thỉnh thoảng dùng.
- Mắt đã thích nghi bóng tối: ánh sáng màn hình là kẻ thù.

## Ưu tiên
1. Độ chính xác và dễ đọc trong bóng tối.
2. Giữ khả năng thích nghi bóng tối (không chói).
3. Mật độ thông tin vừa phải: bầu trời là nhân vật chính, UI chỉ là lớp mỏng.

## Tính cách giao diện
Tĩnh, giống bảng đồ hàng hải/đài thiên văn: tối, ít viền, chữ nhỏ gọn nhưng rõ.
Không trang trí, không hoạt ảnh thừa.

## Màu (định nghĩa bằng CSS variables trong một file CSS, không hard-code)
Chế độ thường (đêm):
- Nền trời: `#05070D` (gần đen, hơi xanh)
- Sao: trắng ấm `#F2EEE6`, sao sáng pha vàng/xanh nhạt theo chỉ số màu nếu có
- Đường chòm sao: `#3A5A7A` mờ, nét mảnh
- Nhãn: `#9FB3C8`
- Điểm nhấn (nút đang bật, hướng Bắc): `#E8B04A` (hổ phách)

Chế độ đỏ (bảo vệ mắt): chỉ dùng dải đỏ trên nền đen, không có xanh/lục.
- Nền `#000000`, sao `#FF4A3D`, đường `#6B1A14`, nhãn `#D84A3E`,
  nhấn `#FF6A5A`.
  (Nhãn đổi từ `#B8352B` sang `#D84A3E` ở Step 8: màu cũ chỉ đạt tương phản 3,58:1,
  dưới mức 4,5:1 yêu cầu bên dưới.)

## Font và cỡ chữ
Font hệ thống (`system-ui`, không nhúng font). Nhãn sao 12px, nhãn chòm sao 13px
chữ hoa nhỏ giãn chữ nhẹ, thông tin giờ/địa điểm 12px. Tối thiểu 12px.

## Khoảng cách và bố cục
- Toàn màn hình là `SkyView`; UI chỉ gồm một thanh mỏng ở trên (địa điểm và giờ, hai nút liền kề) và
  cụm nút nhỏ ở dưới (cảm biến/kéo tay, căn chỉnh, nhãn on/off, độ lệch).
- Nút nhỏ ở góc trên: cột trái có giới thiệu/nguồn dữ liệu và tìm thiên thể (xếp dọc), cột phải
  có chế độ đỏ và "Tối nay" (xếp dọc, hai cột cao bằng nhau). Dòng thông báo trạng thái nằm giữa hai cột (không đè lên nút).
- Lề 16px, vùng chạm tối thiểu 48px. Chừa vùng an toàn (`env(safe-area-inset-*)`).
- Thanh/nút nền trong suốt hoặc `#000000` ở độ mờ 40%, không đổ bóng.

## Component
- Nút: biểu tượng SVG inline (không emoji), có `aria-label`.
- Chỉ báo hướng: mũi tên/chữ N nhỏ cạnh la bàn, màu nhấn.
- Dialog chỉ dùng khi cần nhập liệu hoặc đọc dài: nhập tay tọa độ, tìm thiên thể, giới thiệu.
  Thanh trạng thái trình duyệt: dùng `theme-color` tối và `display: standalone` trong manifest.
- Thanh cuộn, nút xóa của ô tìm kiếm, mũi tên của ô số: đều không dùng bản gốc của trình duyệt
  (màu trắng, chói ở chế độ đỏ); tô bằng biến màu hoặc ẩn đi.

## Giờ và dịch thời gian
- **Thanh trên** gồm hai nút liền kề: [tọa độ] và [giờ]. Chiều rộng tối đa là `100vw − 136px` để luôn nằm
  giữa hai cột nút góc; hết chỗ thì tọa độ tự rút gọn bằng dấu "…", nút giờ không bao giờ bị cắt.
- **Khi đang xem giờ khác bây giờ:** nút giờ đổi sang màu nhấn có viền màu nhấn, dòng trên là giờ kèm
  ngày (dd/mm), dòng dưới là độ lệch ("+3 giờ", "+1 ngày 3 giờ", "−2 ngày"). Dùng dấu trừ thật (−).
- **Bảng dịch giờ:** chạm nút giờ để mở/đóng, nằm trong khung dưới cùng, giữa chip đích và thanh nút. Viền
  mảnh, nền đen mờ 40%. Dòng trạng thái 12px ("Đang xem giờ hiện tại" hoặc "Đang xem: … (+3 giờ so với bây
  giờ)"), thanh trượt ±24 giờ bước 5 phút cao 48px (thanh vẽ bằng biến màu: rãnh `--constellation-line`, núm
  `--accent`, vì thanh gốc của trình duyệt màu xám sáng, chói ở chế độ đỏ), hàng 4 nút cao 48px chữ 12px:
  "−1 ngày", "+1 ngày", "+1 tuần", "Về hiện tại". Tổng độ lệch giới hạn khoảng ±1 năm.
- Khi đang xem giờ khác, nút "Căn" bị từ chối (báo "Về giờ hiện tại trước khi căn chỉnh").

## Tìm thiên thể
- **Nút:** kính lúp 48×48, cột trái dưới nút "i", cùng kiểu nút góc.
- **Hộp thoại:** ô gõ cao 48px chữ 16px (để Chrome không tự phóng to trang). Danh sách kết quả tối đa
  8 mục, mỗi hàng cao tối thiểu 48px: tên 14px màu sao, dòng phụ 12px màu nhãn (loại, độ sáng, trạng
  thái "trên trời, cao 40°" hoặc "dưới đường chân trời"; thêm "cần ống nhòm hoặc kính" khi độ sáng
  lớn hơn 6). Gõ Enter chọn kết quả đầu; Esc đóng.
- **Chip đích:** nằm ngay trên thanh nút dưới, viền và chữ màu nhấn, nền đen mờ 40%, nút xóa 48px.
  Chữ dài tự xuống dòng, không cắt (tránh mất phần "dưới đường chân trời").
- **Vòng khoanh:** nét 1,5px màu nhấn, bán kính 14px (đĩa hành tinh/Mặt Trời/Mặt Trăng: bán kính đĩa
  cộng 8px), tên đích màu nhấn đậm 12px bên phải vòng; hết chỗ thì sang trái; vẫn hết chỗ thì nằm
  giữa ngay dưới vòng. Tên có nền tối 70% để đọc được trên sao. Không hoạt ảnh.
- **Mũi tên:** tam giác màu nhấn ở mép vùng an toàn, kèm số độ còn phải xoay (12px). Vùng an toàn
  được đo từ vị trí thật của các nút (cột nút trên-trái, thanh dưới kể cả chip) cộng 18px, để mũi
  tên không bao giờ nằm dưới nút hay chip.
- Mọi màu lấy từ biến màu sẵn có; không có màu mới.

## Tối nay có gì và dòng mọc/lặn
- **Nút "Tối nay":** 48×48, cột phải dưới nút chế độ đỏ, biểu tượng SVG mặt trời lặn (nửa đĩa trên đường
  ngang; không dùng hình mặt trăng vì đã dành cho chế độ đỏ).
- **Hộp thoại:** hiện ngay với dòng "Đang tính…", nội dung điền sau khoảng 30 ms để hộp thoại không bị đứng
  trên điện thoại chậm. Tiêu đề màu nhấn 14px ("Đêm 26/11", hoặc "24 giờ từ 21/12" ở đêm địa cực). Câu mở
  đầu và các dòng 14px màu sao. Tiêu đề nhóm ("ĐỘ TỐI", "MẶT TRĂNG", "HÀNH TINH") 12px đậm, chữ hoa, giãn
  chữ, màu nhãn. Vùng nội dung cao tối đa `min(60vh, 440px)`, cuộn được, thanh cuộn theo bảng màu.
- **Hàng hành tinh:** cao tối thiểu 48px, tên 14px và dòng phụ 12px (độ sáng, lúc đẹp nhất, độ cao, hướng,
  giờ mọc/lặn) giống kết quả tìm kiếm; hành tinh không thấy được hiển thị tên màu nhãn thay vì màu sao.
  Chạm vào hàng để chọn làm đích.
- **Ghi chú cuối** 12px: "Giờ theo đồng hồ máy" (giờ hiển thị theo múi giờ và định dạng của máy).
- **Chip đích:** dòng thứ hai 12px màu nhãn "mọc … · cao nhất … (…°) · lặn …", ghi chú ngày ("mai", "hôm
  qua", dd/mm) viết sau giờ không có ngoặc; "luôn trên đường chân trời trong 24 giờ tới" hoặc "không mọc
  trong 24 giờ tới" cho trường hợp đặc biệt. Chữ dài tự xuống dòng.

## Căn chỉnh la bàn
- **Nút "Căn chỉnh"** (thanh nút dưới) mở hộp thoại gợi ý: đoạn hướng dẫn 12px màu nhãn, rồi danh sách tối đa
  8 vật thể sáng đang ở độ cao 8°–70°, hàng cao tối thiểu 48px như kết quả tìm kiếm (tên 14px, dòng phụ 12px:
  loại, độ sáng, độ cao, hướng). Thứ tự: Mặt Trăng, rồi theo độ sáng; sao Bắc Đẩu luôn có chỗ khi đang trong
  khoảng độ cao; **không bao giờ gợi ý Mặt Trời**; ban ngày chỉ gợi ý Mặt Trăng.
- Khi không dùng được (cảm biến tắt, đang xem giờ khác, không có vật thể phù hợp), hộp thoại không có danh sách,
  chỉ có một câu giải thích 12px màu nhãn.
- **Chọn một vật thể** là đặt nó làm đích (mũi tên dẫn như khi tìm kiếm). **Nút "Căn"** nằm trên chip, cùng kiểu
  nút xóa (cao 48px, chữ 12px đậm màu nhấn, ngăn cách bằng một đường dọc mảnh), chỉ hiện khi: đang ở chế độ
  cảm biến, đang xem giờ hiện tại, đích cao từ 3° đến 70°.
- Bấm "Căn" bị từ chối kèm thông báo rõ ràng khi độ cao điện thoại lệch quá 15° so với vật thể (chưa ngắm đúng),
  khi điện thoại hướng cao hơn 70°, hoặc khi chưa có dữ liệu cảm biến.
- **Vòng tiêu điểm** `:focus-visible` (màu nhấn, 2px) áp dụng cho mọi phần tử, kể cả danh sách cuộn được; vòng
  mặc định của trình duyệt màu trắng, chói ở chế độ đỏ.

## Tránh
Gradient tím-xanh, thẻ bo tròn có bóng, emoji làm icon, ánh sáng trắng chói,
chữ dưới 12sp, màu xanh/lục ở chế độ đỏ.

## Kiểm tra
Độ tương phản chữ/nền tối thiểu 4.5:1 ở cả hai chế độ (trừ sao, vốn là chấm sáng).
