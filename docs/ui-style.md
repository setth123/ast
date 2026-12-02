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
  cụm nút nhỏ ở dưới (cảm biến/kéo tay, căn chỉnh, lớp, độ lệch).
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

## Lớp hiển thị và rung
- **Nút "Lớp"** (thanh nút dưới, thay nút "Nhãn" cũ): biểu tượng SVG ba lớp xếp chồng, chữ "Lớp" 12px; mở hộp
  thoại công tắc.
- **Hàng công tắc:** cao tối thiểu 48px, đường kẻ dưới mảnh màu đường chòm sao; tên 14px màu sao bên trái (kèm dòng
  ghi chú 12px màu nhãn khi cần), công tắc bên phải: rãnh 40×22 viền màu đường chòm sao và núm tròn cùng màu khi tắt,
  viền và núm màu nhấn (núm dịch sang phải) khi bật; vẽ bằng biến màu vì ô chọn gốc của trình duyệt màu trắng.
  Dùng `role="switch"` và `aria-checked`. Công tắc không dùng được (vd trình duyệt không hỗ trợ rung) mờ đi và ghi
  lý do.
- **Các công tắc:** "Tên sao, chòm sao, hành tinh" (khóa lưu cũ `labels`, nên lựa chọn của người dùng được giữ),
  "Đường nối chòm sao" (`lines`), "Dải Ngân Hà" (`milkyway`), "Rung khi ngắm trúng" (`haptics`). Mặc định đều bật.
- **Dải Ngân Hà:** vẽ dưới đường nối và sao, bằng màu nhãn (`--label`, nên chế độ đỏ tự thành đỏ) với độ trong suốt tối
  đa 0,3 ở lõi, giảm dần ra mép; phần dưới đường chân trời nhân 0,35 như sao. Ghi chú trong hộp thoại: "Chỉ thấy được
  bằng mắt ở nơi tối, xa đèn thành phố." Trình duyệt thiếu `DecompressionStream` hoặc tải lỗi: công tắc mờ đi, ghi lý do.
- **Rung:** một nhịp 40 ms khi tâm ngắm đi vào trong 1,5° quanh đích; chỉ rung lại sau khi đã lệch quá 4° (trễ để
  la bàn rung nhẹ không làm điện thoại rung liên tục). Không rung khi vừa chọn đích mà điện thoại đã hướng đúng, khi
  đang xem giờ khác, khi đích dưới đường chân trời, hoặc không có đích.

## Chạm chọn và thẻ thông tin
- **Chạm một sao hoặc hành tinh** trên bản đồ: chọn làm đích (vòng khoanh, chip) mà **không xoay bản đồ**. Chạm chỗ
  trống không làm gì (đích cũ giữ nguyên). Kéo, pinch, nhấn giữ lâu hơn 0,5 giây không chọn. Vật thể Messier không
  vẽ trên bản đồ nên chỉ chọn bằng tìm kiếm.
- **Vùng chạm theo độ sáng:** bán kính 30px cho sao sáng (độ sáng 0 trở lên), giảm dần tới 12px cho sao mờ
  (4,5 trở xuống), vì bầu trời đông (khoảng một sao mỗi 22px khi nhìn 70°) mà đầu ngón tay rộng. Hai vật cách
  nhau trong 8px thì chọn vật sáng hơn.
- **Nút ⓘ trên chip:** 48px, cùng kiểu nút xóa (viền không, màu nhấn), biểu tượng chữ i trong vòng tròn, nằm trước
  nút "Căn". Ẩn khi đích là chòm sao (không có thẻ).
- **Thẻ thông tin** (hộp thoại): tên 14px màu nhấn; dòng loại 12px chữ hoa, giãn chữ 1px, màu nhãn; các hàng hai cột
  (nhãn 12px màu nhãn, giá trị 14px màu sao, được xuống dòng); ghi chú 12px màu nhãn; nút Đóng 48px. Danh sách hàng
  cuộn được khi màn hình thấp, thanh cuộn theo bảng màu.
- **Nội dung:** sao (ký hiệu Bayer/Flamsteed, chòm sao, độ sáng, khoảng cách năm ánh sáng hoặc "chưa rõ", loại sao,
  độ trưng, ghi chú "ánh sáng bạn đang thấy đã rời sao này cách đây..."); Mặt Trăng (pha, khoảng cách km, góc cách
  Mặt Trời); Mặt Trời (khoảng cách, cảnh báo không nhìn trực tiếp); hành tinh (khoảng cách, thời gian ánh sáng,
  độ sáng, góc cách Mặt Trời, phần được chiếu sáng); Messier (mã, độ sáng, kích thước, có cần dụng cụ không).

## Mưa sao băng và sự kiện sắp tới
- **Điểm phóng trên bản đồ:** ký hiệu 6 nhánh (3 đường thẳng cắt nhau tại tâm) bán kính 9px, nét 1,5px, màu nhấn, kèm
  tên 12px bên phải; chỉ vẽ cho mưa **đang hoạt động** tại thời điểm đang xem (theo khoảng hoạt động của IMO); mờ còn
  0,35 khi dưới đường chân trời như sao. Không hoạt ảnh. Khi điểm phóng là đích, vòng khoanh và tên của đích thay phần
  tên thường.
- **Điểm phóng là một loại đích:** tìm được bằng ô tìm kiếm (tên hoặc mã IMO như "GEM"), có vòng khoanh, mũi tên dẫn,
  dòng giờ mọc/lặn và thẻ ⓘ. Không có nút "Căn" (không có vật nào để chĩa điện thoại vào).
- **Hộp thoại "Tối nay":** thêm mục "Mưa sao băng đang hoạt động" dưới danh sách hành tinh (sắp theo ZHR giảm dần);
  mỗi hàng cao tối thiểu 48px, cùng kiểu hàng hành tinh: tên 14px, dòng phụ 12px "ZHR · đỉnh dd/mm · Trăng sáng x%,
  nhận xét". Chạm hàng: chọn điểm phóng làm đích. Cuối hộp thoại là hàng hai nút 48px: "Sự kiện sắp tới…" và "Đóng".
- **Hộp thoại "Sự kiện sắp tới":** danh sách 12 tháng kể từ bây giờ (giờ thật, không phải giờ đang xem), cuộn được,
  thanh cuộn theo bảng màu; tiêu đề tháng 12px chữ hoa giãn chữ 1px màu nhãn; mỗi sự kiện một hàng cao tối thiểu 48px
  (tên 14px, dòng phụ 12px gồm ngày giờ và mô tả). Chạm một sự kiện: dịch thời gian tới lúc đó (mở bảng thời gian,
  nút "Về hiện tại" quay lại); với đỉnh mưa sao băng thì chọn thêm điểm phóng làm đích. Mưa sao băng ghi ngày, không
  ghi giờ, kèm "(có thể lệch khoảng 1 ngày)".
- **Thẻ điểm phóng:** hoạt động, đỉnh, số sao băng mỗi giờ (ZHR), tốc độ, vị trí điểm phóng (RA/Dec), Trăng lúc đỉnh;
  ghi chú giải thích ZHR.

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
