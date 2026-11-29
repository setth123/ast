# Plan: Tìm kiếm một thiên thể

## Summary
Thêm ô tìm kiếm vào Sky Map: gõ tên một thiên thể (sao, chòm sao, Mặt Trời, Mặt Trăng,
hành tinh, vật thể Messier), chọn kết quả, app dẫn hướng bạn tới nó: xoay màn hình tới nó
(chế độ kéo tay) hoặc hiện mũi tên ở mép màn hình chỉ hướng cần xoay điện thoại (chế độ
cảm biến), rồi khoanh vòng khi nó vào khung nhìn.

## Requirements / Constraints / Dependencies / Goals / Outputs
(Từ input của bạn và các câu trả lời)
- Tính năng: tìm kiếm một thiên thể.
- Sau khi chọn: **dẫn hướng + căn giữa** (kéo tay: tự xoay tới và khoanh vòng; cảm biến:
  mũi tên ở mép màn hình, tới nơi thì biến mất và có vòng khoanh).
- Phạm vi: dữ liệu đang có (347 sao có tên riêng, 89 chòm sao, Mặt Trời, Mặt Trăng, 5 hành
  tinh) **và thêm Messier** ("nếu không nặng quá thì thêm": xem Assumptions, rất nhẹ).
- Tên gõ: **chỉ tên quốc tế** (không thêm bí danh tiếng Việt).
- Ràng buộc kế thừa: dự án hiện tại (webapp tĩnh, JavaScript thuần, không build step, chạy
  offline), `docs/ui-style.md`, quan sát bằng mắt thường, người dùng cá nhân.
- Output: tính năng chạy trong app hiện có, có test tự động, có file test case.

## Assumptions (hãy xác nhận hoặc sửa)
1. **Messier không nặng:** 110 vật thể, nguồn d3-celestial (`data/messier.json`, 21 KB gốc,
   khoảng 10 KB sau khi gọn lại). Cùng kho với dữ liệu chòm sao đang dùng (BSD-3-Clause).
   Chưa kiểm tra được giấy phép của catalog gốc mà d3-celestial lấy dữ liệu (README không nói);
   vị trí thiên văn là dữ kiện nên rủi ro thấp cho dùng cá nhân, tôi sẽ ghi rõ trong
   `docs/data-sources.md`.
2. **Chỉ 27 trong 110 vật thể Messier nhìn được bằng mắt thường** (độ sáng ≤ 6; ví dụ M45
   Pleiades 1,2, M44 3,1, M31 3,4, M42 4,0). Còn lại cần ống nhòm hoặc kính. Vẫn tìm và dẫn
   hướng được, nhưng kết quả sẽ ghi độ sáng và nhắn "cần ống nhòm/kính" khi độ sáng > 6,0.
3. **Messier không được vẽ lên bản đồ** (bản đồ hiện chưa vẽ vật thể sâu). Chúng chỉ hiện
   khi được chọn (vòng khoanh và nhãn). Muốn vẽ sẵn tất cả Messier thì là một việc khác (ghi
   ở mục Risks).
4. **Khớp tên:** không phân biệt hoa thường và dấu; ưu tiên khớp đầu tên, sau đó khớp giữa
   tên; tối đa 8 kết quả. Messier tìm được bằng "M31", "M 31", "NGC 224" hoặc tên thường gọi
   ("Andromeda", "Orion Nebula", "Pleiades").
5. **Sao chỉ tìm được khi có tên riêng** (347 sao). Catalog không có tên cho các sao còn lại,
   nên không tìm bằng "HIP…" hay ký hiệu Bayer.
6. **Chỉ 5 hành tinh** (Thủy, Kim, Hỏa, Mộc, Thổ); Thiên Vương/Hải Vương chưa có trong app.
7. **Đích tìm được giữ cho tới khi bạn xóa hoặc chọn đích khác**, không lưu qua lần mở lại.
   Đích di động (Mặt Trăng, hành tinh) tự cập nhật theo thời gian.
8. **Vật thể đang dưới đường chân trời:** vẫn dẫn hướng (mũi tên chỉ xuống) và báo rõ
   "dưới đường chân trời". Không tính giờ mọc (ngoài phạm vi, xem Risks).
9. **Chòm sao:** đích là tâm hình chòm sao (cùng điểm đặt nhãn hiện nay).
10. Mũi tên và vòng khoanh dùng màu nhấn hiện có (hổ phách, hoặc đỏ ở chế độ đỏ); không có
    màu mới.

## Scope
Sẽ tạo/sửa:
- `data/messier.json` (mới), `tools/build-data.mjs` (đọc thêm `messier.json`),
  `src/data/catalog.js` (nạp thêm Messier).
- `src/search/search.js` (mới, logic thuần: chuẩn hóa chuỗi, dựng chỉ mục, xếp hạng).
- `src/ui/skyview.js` (vị trí Messier, đích, vòng khoanh, mũi tên mép màn hình, "nhìn tới"),
  `src/ui/projection.js` hoặc `labels.js` (hàm hình học thuần cho mũi tên mép màn hình).
- `index.html`, `src/ui/style.css`, `src/main.js` (nút tìm, hộp thoại tìm, chip đích).
- `sw.js` (thêm file mới vào cache, tăng phiên bản), `index.html` (ghi nguồn Messier trong
  hộp "i"), `docs/data-sources.md`, `docs/ui-style.md` (sau khi bạn duyệt).
- `test/` (test mới), `docs/plans/search-object-testcases.md`.

KHÔNG làm: vẽ sẵn Messier hay NGC/IC trên bản đồ, tìm sao theo ký hiệu HIP/Bayer, tên tiếng
Việt, giờ mọc/lặn, Thiên Vương/Hải Vương, lịch sử tìm kiếm, tìm bằng giọng nói. Không đụng
vào logic cảm biến, vị trí, chế độ đỏ hiện có (chỉ thêm).

## Steps
Mỗi step làm xong sẽ dừng để bạn duyệt (mục 6 CLAUDE.md).

- [x] **Step 1 - Dữ liệu Messier.** Mở rộng `tools/build-data.mjs` để tạo `data/messier.json`
  (id, tên thường gọi, ký hiệu NGC, loại, độ sáng, RA/Dec độ), nạp trong `loadCatalog()`.
  Files: `tools/build-data.mjs`, `data/messier.json`, `src/data/catalog.js`,
  `test/catalog.test.js`, `docs/data-sources.md`.
  Verify: `node --test`; đúng 110 vật thể, tọa độ trong khoảng hợp lệ, đối chiếu M31, M42,
  M45 với giá trị đã biết; đếm 27 vật thể ≤ 6,0; checksum của `stars.json` và
  `constellations.json` không đổi.
- [x] **Step 2 - Logic tìm kiếm (thuần).** `src/search/search.js`: chuẩn hóa chuỗi, dựng chỉ
  mục từ sao có tên, chòm sao, 7 thiên thể hệ Mặt Trời, Messier; xếp hạng và giới hạn kết
  quả.
  Verify: test cho chuỗi trống, chữ hoa/thường, dấu (vd "Ptolemy´s"), "m31"/"M 31"/"ngc224",
  khớp đầu tên trước khớp giữa, không có kết quả, giới hạn 8, hai mục Serpens, tên trùng.
- [x] **Step 3 - Đích trên bản đồ.** `SkyView`: tính vị trí Messier theo thời gian, trạng thái
  đích, vòng khoanh, mũi tên mép màn hình (kèm góc còn lại), hàm "nhìn tới" cho chế độ kéo
  tay; hàm hình học thuần có test.
  Verify: test hình học (mũi tên đúng hướng, đúng mép, cả khi đích ở phía sau camera); ảnh
  chụp Chrome headless: chế độ kéo tay (đích ở tâm, có vòng), chế độ cảm biến giả lập (mũi
  tên đúng hướng, biến mất khi tới nơi).
- [x] **Step 4 - Giao diện tìm kiếm.** Nút kính lúp, hộp thoại gõ tên và danh sách kết quả,
  chip đích để xóa, thông báo; cập nhật `docs/ui-style.md`, `sw.js`.
  Verify: Chrome headless: gõ, chọn, chip hiện, xóa; Esc đóng; chế độ đỏ không có điểm ảnh
  ngoài dải đỏ; thanh nút/bố cục ở 390px và 360px; chạy lại kiểm tra offline và cài đặt PWA;
  toàn bộ `node --test`.
- [ ] **Hoàn tất** (mục 8 CLAUDE.md): kiểm tra tổng, `docs/plans/search-object-testcases.md`,
  Result Summary ở cuối file này.

## Risks and decisions needed from me
1. **Vị trí nút tìm (cần bạn xem):** thanh nút dưới đã đầy (vừa khít 390px). Tôi đề xuất đặt
   nút kính lúp ở **góc trên bên trái, dưới nút "i"**, và chip đích (tên + độ cao/hướng + nút
   xóa) nằm **ngay trên thanh nút dưới**. Dòng thông báo trạng thái dời xuống cho khỏi đè lên
   nút. Nếu bạn muốn khác (ví dụ thêm hàng thứ hai cho thanh dưới) thì nói tôi biết.
2. **Giấy phép dữ liệu Messier:** xem Assumption 1 (chưa xác minh nguồn gốc catalog gốc).
3. **Mũi tên trên điện thoại thật:** hình học kiểm tra được bằng cảm biến giả lập, nhưng cảm
   giác dùng (độ nhạy, nhiễu la bàn làm mũi tên rung) chỉ biết khi thử ngoài trời.
4. **Messier hiển thị sẵn trên bản đồ** (không chỉ khi tìm): hữu ích nhưng là tính năng
   riêng và dễ làm rối bản đồ vì phần lớn không thấy bằng mắt thường. Tôi đề xuất để sau.
5. **Giờ mọc/lặn** cho vật thể dưới chân trời: hữu ích khi quan sát, nhưng là tính năng riêng
   (cần thuật toán tìm nghiệm mọc/lặn). Đề xuất để sau.
6. **Không tìm được phần lớn sao** (không có tên): nếu bạn hay tra sao theo ký hiệu thì cần
   dữ liệu tên bổ sung.

## UI Style
Đề xuất (sẽ ghi vào `docs/ui-style.md` sau khi bạn duyệt; bám đúng hệ màu và quy tắc hiện có):
- **Nút tìm:** 48×48, góc trên trái dưới nút "i", cùng kiểu (nền đen mờ 40%, biểu tượng SVG
  kính lúp, `aria-label`, không viền).
- **Hộp thoại tìm:** dùng lại kiểu hộp thoại hiện có (nền trời, viền mảnh, tiêu đề màu nhấn).
  Ô gõ cao 48px, chữ 16px (tránh Chrome tự phóng to). Danh sách kết quả: mỗi hàng cao tối thiểu
  48px, tên ở trên (14px), dòng phụ 12px gồm loại, độ sáng và trạng thái ("trên trời, cao 40°"
  hoặc "dưới đường chân trời"; "cần ống nhòm" khi độ sáng > 6). Không biểu tượng emoji.
- **Chip đích:** pill nền đen mờ 40% ngay trên thanh nút, chữ 12px, có nút xóa 48px.
- **Vòng khoanh và mũi tên:** nét mảnh 1,5px, màu nhấn; mũi tên cách mép 28px, kèm số độ còn
  lại (12px). Không hoạt ảnh.
- **Chế độ đỏ:** mọi thứ trên dùng biến màu nên tự đổi sang dải đỏ; kiểm tra bằng quét điểm
  ảnh như các bước trước.
- Tương phản chữ ≥ 4,5:1 (test tự động hiện có bao phủ biến màu).

## Result Summary

**Đã làm (cả 4 bước, đều đã được duyệt)**
- **Tìm kiếm theo tên** trong ô tìm ở góc trên trái: 347 sao có tên riêng, 89 chòm sao (tên IAU),
  Mặt Trời, Mặt Trăng, 5 hành tinh và **110 vật thể Messier** (gõ "M31", "NGC 224" hoặc tên thường
  gọi). Không phân biệt hoa thường và dấu; khớp đầu tên trước, khớp giữa tên sau.
- **Dẫn hướng + căn giữa:** chế độ kéo tay tự xoay tới đích và khoanh vòng; chế độ cảm biến hiện mũi
  tên ở mép màn hình kèm số độ còn lại, tới nơi thì mũi tên biến mất và có vòng khoanh. Chip đích
  (tên, độ cao, hướng, nút xóa) nằm trên thanh nút dưới; vật thể dưới chân trời vẫn dẫn hướng và báo
  rõ. Kết quả ghi độ sáng và nhắn "cần ống nhòm hoặc kính" khi mờ hơn độ sáng 6 (chỉ 27 trong 110
  vật thể Messier nhìn được bằng mắt thường).
- **Dữ liệu:** `data/messier.json` (10 KB, d3-celestial), tạo lại được bằng `tools/build-data.mjs`; checksum
  của `stars.json` và `constellations.json` không đổi.
- **Chất lượng:** 125 test tự động đạt (49 test mới trong 4 bước, kèm phép thử đột biến cho thứ tự xếp
  hạng và hướng mũi tên); kiểm tra từ đầu đến cuối bằng Chrome headless ở 390px và 360px: gõ phím
  thật, bàn phím (Tab/Enter/Esc), chuỗi HTML độc hại chỉ hiện thành chữ, 12 tư thế cảm biến giả lập
  cho mũi tên không bao giờ chồng lên nút hay chip, chế độ đỏ 0 điểm ảnh ngoài dải đỏ, offline
  (server tắt hẳn) vẫn tìm được, PWA không có lỗi cài đặt, cache đúng bằng danh sách `SHELL`.
- **Tài liệu:** `docs/ui-style.md` (mục "Tìm thiên thể"), `docs/data-sources.md` (Messier và lưu ý giấy
  phép), `docs/plans/search-object-testcases.md` (53 test case).

**Chưa làm (theo đúng phạm vi đã duyệt)**
- Vẽ sẵn Messier/NGC/IC trên bản đồ; tìm sao theo ký hiệu HIP/Bayer; tên tiếng Việt; giờ mọc/lặn;
  Thiên Vương/Hải Vương; lịch sử tìm kiếm; tìm bằng giọng nói.

**Vấn đề ngoài phạm vi đã ghi nhận (chỉ nêu, chưa sửa)**
- Serpens Caput và Serpens Cauda dùng chung dữ liệu đường nối nên bị vẽ trùng nhau (có từ trước).
- Cache offline thêm một mục cho mỗi địa chỉ có tham số `?...` khác nhau (chỉ ảnh hưởng khi thử bằng địa
  chỉ có đuôi; người dùng thật mở một địa chỉ).
- Các script kiểm tra Chrome headless nằm ở thư mục tạm của phiên làm việc, không nằm trong repo
  (chỉ các test `node --test` nằm trong repo).
- Nút "Căn Polaris" vẫn chỉ căn theo sao Bắc Đẩu (thấp, khoảng 21°, ở Việt Nam); căn theo Mặt Trăng
  hay một sao sáng bất kỳ giờ có thể làm được nhờ tìm kiếm.
- Phép kiểm tra chống chồng lên nút ban đầu coi "chạm mép" là không chồng nên bỏ sót lỗi 1px; đã siết,
  nhưng các kiểm tra khác của dự án viết trước đó chưa được rà lại theo tiêu chuẩn chặt hơn này.

**Chưa kiểm tra được**
- Trên điện thoại thật: bàn phím ảo có che hộp thoại không, độ rung của mũi tên khi la bàn nhiễu,
  cảm giác chạm, và việc mũi tên có đưa bạn tới đúng thiên thể thật ngoài bầu trời.
- Chạy trên GitHub Pages (đường dẫn con): mới kiểm tra code không dùng đường dẫn tuyệt đối.
- Giấy phép của catalog gốc mà d3-celestial dùng cho Messier (chưa xác minh được; rủi ro thấp cho
  dùng cá nhân).
