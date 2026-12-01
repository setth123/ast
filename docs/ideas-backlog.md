# Danh sách ý tưởng bổ sung cho Sky Map

Cập nhật lần cuối: sau buổi brainstorm "feature thú vị". Mỗi ý tưởng khi bắt đầu làm sẽ có plan riêng trong `docs/plans/` (quy trình trong CLAUDE.md: plan, duyệt, từng bước, test case).

## Đã duyệt (làm theo thứ tự)

| # | Ý tưởng | Trạng thái | Ghi chú |
|---|---|---|---|
| 1 | "Tối nay có gì?" (tóm tắt đêm: hoàng hôn, khoảng trời tối, Mặt Trăng, hành tinh) | **Đã làm** (`docs/plans/tonight-planner.md`) | Không cần dữ liệu mới |
| 2 | Giờ mọc, lặn, lên cao nhất của thiên thể đã chọn | **Đã làm** | Dùng chung bộ tính mọc/lặn với #1 |
| 3 | Thanh trượt thời gian (xem bầu trời giờ khác, ngày khác) | **Đã làm** | ±24 giờ, nhảy ngày/tuần, giới hạn khoảng ±1 năm |
| 4 | Căn chỉnh hướng theo Mặt Trăng, hành tinh hoặc sao sáng | **Đã làm** | Thay nút "Căn Polaris"; có kiểm tra độ cao điện thoại so với vật thể |
| 5 | Mưa sao băng và sự kiện thiên văn (lịch, điểm phóng trên bản đồ) | Đã duyệt, làm sau nhóm 1–4 | Bảng dữ liệu nhỏ, tự biên soạn, chạy offline |
| 7 | Thẻ thông tin sao (khoảng cách năm ánh sáng, loại sao...) | Đã duyệt, làm sau nhóm 1–4 | Dữ liệu có sẵn trong HYG, xuất thêm vài cột |
| 8 | Dải Ngân Hà trên bản đồ | Đã duyệt, làm sau nhóm 1–4 | Đường viền Ngân Hà của d3-celestial (cùng kho BSD) |
| 10 | Rung điện thoại khi ngắm trúng thiên thể | Đã duyệt, làm sau nhóm 1–4 | Vibration API, rất nhỏ |

## Ý tưởng khó, để lại xem xét sau

| # | Ý tưởng | Vì sao khó | Cần gì |
|---|---|---|---|
| 11 | Trạm ISS và vệ tinh sáng ("ISS bay qua lúc 19:42", vẽ quỹ đạo) | Phải tự viết thuật toán SGP4 (khoảng vài trăm dòng, cần kiểm chứng kỹ) và dữ liệu quỹ đạo (TLE) cũ đi rất nhanh, nên sai dần nếu không cập nhật | **Cần mạng định kỳ** để tải TLE (CelesTrak). Không thuần offline |
| 12 | Dự báo mây và độ đẹp của đêm | Phụ thuộc dịch vụ thời tiết bên ngoài (Open-Meteo): giới hạn, thay đổi API, lỗi mạng; cần công thức "điểm đêm" hợp lý | **Cần mạng**, không chạy offline |
| 13 | Xuất ảnh bản đồ để chia sẻ | Công sức nhỏ, nhưng nằm trong nhóm "chưa cần": canvas, chế độ đỏ, giấy phép dữ liệu (CC BY-SA yêu cầu ghi nguồn trong ảnh) | Quyết định về ghi nguồn trong ảnh xuất |

## Đã nêu nhưng chưa chọn

| # | Ý tưởng | Ghi chú |
|---|---|---|
| 6 | Sổ quan sát và checklist ("đã thấy 12/27 Messier mắt thường") | Công sức nhỏ đến vừa, không cần dữ liệu mới |
| 9 | Chòm sao và tên dân gian Việt Nam (Sao Mai, Sao Hôm, Cày...) | Dữ liệu phải tự biên soạn và kiểm chứng nguồn |

## Không khuyên làm

- **AR có hình camera nền:** hình camera sáng phá khả năng thích nghi bóng tối (mục đích của chế độ đỏ), và camera điện thoại ban đêm không thấy sao mờ.

## Ý nhỏ nảy sinh khi làm nhóm 1–4 (chưa làm, chờ bạn quyết)

- Chip chỉ nên ghi "cao nhất" khi nó xảy ra ban đêm (hiện ghi cả ban ngày, đúng nhưng ít hữu ích).
- Gợi ý căn chỉnh nên ưu tiên vật thể cao hơn (hiện cho từ 8°, như Achernar 12°, Altair 9°).
- Giờ mọc/lặn theo múi giờ của vị trí đã nhập thay vì múi giờ của máy.

## Việc nhỏ còn nợ (đã ghi ở các Result Summary)

- Bù tiến động (đang lệch khoảng 0,36°; bạn đã quyết định chưa làm).
- Serpens Caput/Cauda dùng chung đường nối nên vẽ trùng.
- Lưu các script kiểm tra Chrome headless vào repo (hiện nằm ở thư mục tạm, bị dọn giữa các phiên).
- Thử toàn bộ app trên điện thoại thật.
