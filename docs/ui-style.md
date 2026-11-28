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
- Toàn màn hình là `SkyView`; UI chỉ gồm một thanh mỏng ở trên (giờ, địa điểm) và
  cụm nút nhỏ ở dưới (cảm biến/kéo tay, căn Polaris, nhãn on/off, độ lệch).
- Hai nút nhỏ ở góc trên: giới thiệu/nguồn dữ liệu (trái), chế độ đỏ (phải).
- Lề 16px, vùng chạm tối thiểu 48px. Chừa vùng an toàn (`env(safe-area-inset-*)`).
- Thanh/nút nền trong suốt hoặc `#000000` ở độ mờ 40%, không đổ bóng.

## Component
- Nút: biểu tượng SVG inline (không emoji), có `aria-label`.
- Chỉ báo hướng: mũi tên/chữ N nhỏ cạnh la bàn, màu nhấn.
- Không dialog trừ khi cần nhập tay tọa độ/độ lệch từ trường. Thanh trạng thái
  trình duyệt: dùng `theme-color` tối và `display: standalone` trong manifest.

## Tránh
Gradient tím-xanh, thẻ bo tròn có bóng, emoji làm icon, ánh sáng trắng chói,
chữ dưới 12sp, màu xanh/lục ở chế độ đỏ.

## Kiểm tra
Độ tương phản chữ/nền tối thiểu 4.5:1 ở cả hai chế độ (trừ sao, vốn là chấm sáng).
