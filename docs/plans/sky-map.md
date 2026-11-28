# Plan: Bản đồ sao theo cảm biến (Sky Map) - Webapp/PWA

## Summary
Webapp (PWA) dùng cá nhân trên điện thoại Android: giơ điện thoại lên trời, app
vẽ sao, chòm sao, Mặt Trời/Mặt Trăng/hành tinh đúng hướng dựa trên cảm biến,
vị trí và thời gian hiện tại. Quan sát bằng mắt thường, chạy được offline.

## Requirements / Constraints / Dependencies / Goals / Outputs
(Từ input của bạn)
- Người dùng: chính bạn, quan sát bằng mắt thường, điện thoại Android sẵn sàng.
- Mục tiêu: dùng cá nhân.
- Hình thức: webapp chạy trên điện thoại (thay cho app Android native).
- Trọng tâm: bản đồ sao theo cảm biến. Ngoài phạm vi: thời tiết, ISS, nhật ký
  quan sát, cộng đồng, tài khoản.
- Tên sao/chòm sao: tên quốc tế (Sirius, Orion).
- Có chế độ đỏ, chạy offline. Có Mặt Trời/Mặt Trăng/hành tinh (bước 9).
- Output: một thư mục file tĩnh (HTML/JS/CSS) host được trên HTTPS, cài được vào
  màn hình chính như app.

## Assumptions (hãy xác nhận hoặc sửa)
1. JavaScript thuần (ES modules), không framework, không bundler, không build
   step. Vẽ bằng Canvas 2D.
2. Trình duyệt mục tiêu: Chrome trên Android. (Bạn chưa xác nhận, tôi giả định.)
3. Hướng điện thoại: `AbsoluteOrientationSensor` (Generic Sensor API), dự phòng
   `deviceorientationabsolute`. Cả hai cho hướng so với Bắc từ trường.
4. Độ lệch từ trường (Bắc từ so với Bắc thật): không có API sẵn trên web. Đề
   xuất làm đơn giản: ô chỉnh tay "độ lệch" (mặc định 0 độ, ở Việt Nam chỉ vài
   độ), cộng thêm nút "căn chỉnh theo Mặt Trời/Polaris" để bù sai lệch. Không
   cài mô hình từ trường đầy đủ (tránh phức tạp thừa). Để nâng cấp sau: mọi nơi
   chỉ lấy độ lệch qua một hàm `getDeclination(lat, lon, date)` trong
   `src/astro/declination.js`; hiện trả về giá trị nhập tay, sau này thay nội
   dung hàm bằng WMM mà không phải sửa chỗ khác (làm ở Step 5).
5. Vị trí: Geolocation API; nếu bị từ chối thì nhập tay vĩ độ/kinh độ và lưu
   `localStorage`. Thời gian: đồng hồ điện thoại.
6. Dữ liệu sao: catalog sao sáng (độ sáng <= ~5.5, khoảng 3.000-5.000 sao)
   đóng gói thành file tĩnh. Nguồn dự kiến: HYG database (CC BY-SA); đường nối
   chòm sao từ nguồn mở (ví dụ d3-celestial, BSD). Chưa tải, chưa kiểm tra giấy
   phép; làm ở bước 3.
7. Tính toán thiên văn tự cài, không thư viện ngoài; test bằng Node
   (`node --test`, có sẵn trên máy bạn: Node v24) đối chiếu giá trị tham chiếu.
8. Host: GitHub Pages (miễn phí, có HTTPS). Cần tài khoản GitHub của bạn
   (bạn chưa xác nhận). Phương án khác: Netlify hoặc tunnel tạm thời. Tôi sẽ
   KHÔNG đẩy gì lên mạng khi chưa hỏi bạn.
9. Khóa màn hình dọc và giữ màn hình sáng (Wake Lock). Khóa dọc chỉ có hiệu lực
   khi đã cài PWA vào màn hình chính.

## Scope
Sẽ tạo trong `/home/thanhnguyen/Documents/Ast/`:
- `index.html`, `manifest.webmanifest`, `sw.js` (service worker), icon.
- `src/astro/` (tính toán thiên văn), `src/data/` (nạp catalog),
  `src/ui/` (SkyView canvas, nút điều khiển), `src/sensors/`, `src/location/`.
- `data/` (catalog sao, chòm sao), `test/` (test Node).
- `docs/ui-style.md`, file test case cuối cùng.

KHÔNG làm: Gradle/Android SDK/app native, backend, tài khoản, thời tiết, ô
nhiễm ánh sáng, vệ tinh, nhật ký, nhận diện ảnh, iOS (Safari cần xin quyền
cảm biến khác; ngoài phạm vi).

## Steps
Mỗi step làm xong sẽ dừng để bạn duyệt (mục 6 CLAUDE.md).

- [x] **Step 1 - Khung webapp.** `index.html` + canvas trống toàn màn hình,
  `manifest`, service worker tối thiểu, server tĩnh để xem trên máy.
  Verify: mở bằng server cục bộ trên máy, không lỗi console; manifest hợp lệ.
- [x] **Step 2 - Lõi thiên văn.** Julian Date, thời gian sao địa phương,
  RA/Dec -> Alt/Az.
  Files: `src/astro/astro.js`, `test/astro.test.js`.
  Verify: `node --test` đối chiếu giá trị tham chiếu (J2000; Polaris có độ cao
  xấp xỉ vĩ độ người quan sát).
- [x] **Step 3 - Dữ liệu sao.** Tải catalog + đường nối chòm sao, chuyển thành
  JSON gọn, viết loader, ghi nguồn/giấy phép vào `docs/`.
  Verify: test đếm số sao, Sirius/Polaris có tọa độ đúng, kích thước file hợp lý.
- [x] **Step 4 - Vẽ bầu trời tĩnh.** Vẽ sao (kích thước theo độ sáng), phép
  chiếu, kéo ngón tay để xoay hướng nhìn, pinch zoom (chưa dùng cảm biến).
  Verify: mở trên điện thoại/trình duyệt, chụp màn hình, so với Stellarium cho
  cùng giờ và địa điểm.
- [x] **Step 5 - Cảm biến hướng.** (đã kiểm tra bằng cảm biến giả lập; CHƯA thử
  trên điện thoại thật) Xin quyền, đọc hướng tuyệt đối, làm mượt,
  điều khiển `SkyView`; nút chuyển "cảm biến / kéo tay"; ô độ lệch và nút căn
  chỉnh; nhắc hiệu chuẩn la bàn.
  Verify: trên điện thoại thật qua HTTPS (cần Step 8 phần host, xem Rủi ro #1);
  trỏ vào Polaris/Mặt Trăng thật để so.
- [ ] **Step 6 - Vị trí và thời gian.** Geolocation, fallback nhập tay, lưu lại,
  hiển thị giờ/địa điểm đang dùng.
  Verify: đổi địa điểm -> bầu trời đổi đúng; từ chối quyền -> không lỗi.
- [ ] **Step 7 - Chòm sao và nhãn.** Đường nối chòm sao, tên chòm sao, tên các
  sao sáng nhất, bật/tắt nhãn.
  Verify: so ảnh với Stellarium.
- [ ] **Step 8 - Chế độ đỏ, offline, host, hoàn thiện.** Chế độ đỏ, Wake Lock,
  service worker cache đủ để chạy offline, icon, đưa lên HTTPS (sau khi bạn
  đồng ý), cài vào màn hình chính.
  Verify: bật chế độ máy bay vẫn chạy; kiểm tra tương phản theo
  `docs/ui-style.md`; chạy toàn bộ test.
- [ ] **Step 9 - Mặt Trời/Mặt Trăng/hành tinh.** Công thức đơn giản (Schlyter)
  cho vị trí, kèm pha Mặt Trăng.
  Files: `src/astro/planets.js` + test.
  Verify: so với Stellarium, sai lệch dưới ~1 độ.

## Risks and decisions needed from me
1. **HTTPS để test cảm biến thật.** Cảm biến và GPS bị chặn trên `http://` ở
   điện thoại. Step 1-4 test được trên máy; từ Step 5 cần HTTPS. Đề xuất: ngay
   sau Step 4 tôi hướng dẫn bạn đưa bản thử lên GitHub Pages. Bạn có tài khoản
   GitHub không, và đồng ý host công khai (chỉ là file tĩnh, không có dữ liệu cá
   nhân) chứ? Nếu không, tôi sẽ đề xuất tunnel tạm thời.
2. **Độ chính xác la bàn:** điện thoại có thể lệch vài đến chục độ do nhiễu từ.
   Đây là giới hạn phần cứng. Giảm thiểu bằng hiệu chuẩn, nút căn chỉnh và chế
   độ kéo tay.
3. **Độ lệch từ trường** làm thủ công (giả định #4). Chấp nhận không?
4. **Chrome trên Android** (giả định #2): nếu bạn dùng trình duyệt khác, hỗ trợ
   cảm biến có thể khác.
5. **Giấy phép dữ liệu:** dùng cá nhân thì không vướng; nếu công khai thì ghi
   nguồn (CC BY-SA/BSD) ngay trong app.

## UI Style
Xem [docs/ui-style.md](../ui-style.md). File này được duyệt cùng plan.
