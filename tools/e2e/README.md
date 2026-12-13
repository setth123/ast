# Kiểm tra bằng Chrome thật (headless)

Các script này mở app trong Chrome không giao diện, giả lập cảm biến, chạm, kéo, dịch giờ, chặn yêu cầu mạng, rồi đối chiếu những gì hiện trên màn hình với kết quả tính độc lập từ mã nguồn thiên văn. Chúng bổ sung cho `node --test` (kiểm tra logic thuần).

Không cần cài gì thêm: chỉ cần Node 22 trở lên và Chrome. Mặc định dùng lệnh `google-chrome`; dùng trình duyệt khác bằng biến môi trường `CHROME=chromium`.

## Chạy

```
node tools/e2e/run-all.mjs              # mọi bộ, ở 390px rồi 360px
node tools/e2e/run-all.mjs cards net    # chỉ vài bộ
W=360 node tools/e2e/events.mjs         # một bộ, một chiều rộng (mặc định 390)
```

Mỗi bộ in từng dòng PASS/FAIL kèm số liệu thật; cuối cùng ghi `ALL CHECKS PASSED` hoặc `FAILURES: n` và trả mã thoát khác 0 nếu có lỗi. Ảnh chụp màn hình được ghi vào thư mục tạm của hệ thống (`skymap-e2e/`) để xem lại.

## Các bộ

| Bộ | Kiểm tra |
|---|---|
| `regress` | Tìm kiếm, chip đích, "Tối nay", dịch giờ, căn chỉnh la bàn (giả lập la bàn lệch −20°), hộp thoại vị trí, bố cục không chồng nhau, chế độ đỏ, offline |
| `cards` | Chạm chọn đúng pixel đã tính, chạm chỗ trống, kéo, pinch, nhấn giữ; thẻ sao, Mặt Trăng, Messier; chế độ đỏ; offline |
| `milkyway` | Dải Ngân Hà nằm đúng mặt phẳng thiên hà (tọa độ thiên hà độc lập), công tắc, nhớ lựa chọn, thời gian vẽ, chế độ đỏ, offline, thiếu `DecompressionStream` |
| `events` | Điểm phóng mưa sao băng, "Tối nay", hộp thoại sự kiện, nhảy tới đỉnh mưa, thẻ, chế độ đỏ, offline |
| `weather` | Dự báo mây trong "Tối nay": mặc định tắt và im lặng, một yêu cầu với tọa độ làm tròn, mọi kiểu lỗi, chế độ đỏ, offline |
| `satellites` | ISS, Tiangong, Hubble trên bản đồ: yêu cầu quỹ đạo, dấu thoi đúng điểm ảnh và chuyển động, đường đi, chip, tuổi quỹ đạo, công tắc, tần suất tải, lỗi, vẽ lại mỗi giây, offline |
| `bortle` | Mục "Bầu trời" trong "Tối nay" cho Hà Nội, Fansipan và Nam Cực đúng với `data/bortle.bin`, vị trí trong hộp thoại, không yêu cầu ra ngoài, chế độ đỏ, offline. Cần `data/bortle.bin` (không nằm trong repo) |
| `net` | Lớp mạng trong trình duyệt thật: yêu cầu ra ngoài không mang cookie hay referrer, service worker không lưu gì của trang khác, lỗi, hết giờ và giới hạn tần suất |

## Cách hoạt động và lưu ý

- `lib.mjs`: máy chủ tĩnh (cổng ngẫu nhiên), Chrome với hồ sơ tạm, ứng dụng khách giao thức DevTools (CDP). Dọn sạch Chrome và hồ sơ tạm kể cả khi bộ test lỗi.
- "Offline" nghĩa là tắt hẳn máy chủ rồi tải lại: chỉ bộ nhớ đệm của service worker còn trả lời.
- **Không bộ nào chạm mạng thật.** Mọi yêu cầu tới trang khác (dự báo thời tiết, quỹ đạo vệ tinh) mặc định bị từ chối; bộ nào cần thì trả lời giả bằng `t.intercept` (CDP), nên kết quả xác định và không làm phiền CelesTrak (họ chặn nếu tải quá thường). `t.blocked` liệt kê mọi yêu cầu ra ngoài mà app đã thử.
- Chế độ đỏ kiểm tra bằng cách đếm điểm ảnh có xanh lục hoặc xanh lam vượt 45% kênh đỏ (bảng màu đỏ của app luôn dưới ngưỡng đó); đọc ảnh ngay trong trang nên không cần thư viện ngoài.
- Các kết quả phụ thuộc giờ máy (giờ 12 hay 24 giờ, múi giờ): so sánh dùng cùng cách định dạng giờ với app nên không bị ảnh hưởng, nhưng ngày của một sự kiện gần nửa đêm có thể khác nếu máy không ở múi giờ Việt Nam.
