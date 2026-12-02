# Plan: Rung khi ngắm trúng, thẻ thông tin, Dải Ngân Hà, mưa sao băng và sự kiện

Các ý tưởng 10, 7, 8, 5 trong `docs/ideas-backlog.md` (đã duyệt). ISS, dự báo mây, xuất ảnh và các ý chưa chọn (6, 9) nằm trong file đó, chưa thuộc plan này.

## Summary
Bốn tính năng bổ sung cho Sky Map, dùng cho một người quan sát bằng mắt thường ngoài trời:
1. **Rung khi ngắm trúng:** điện thoại rung nhẹ một lần khi vòng ngắm giữa màn hình đi vào đúng thiên thể đang tìm (không cần nhìn màn hình). Đi kèm nút **"Lớp"** thay nút "Nhãn": hộp thoại công tắc cho nhãn, đường nối chòm sao, Dải Ngân Hà, rung.
2. **Thẻ thông tin:** chạm vào một ngôi sao (hoặc Mặt Trăng, hành tinh) trên bản đồ để chọn làm đích; chip có nút ⓘ mở thẻ với khoảng cách (năm ánh sáng), quang phổ và màu, độ trưng so với Mặt Trời, ký hiệu Bayer/Flamsteed, chòm sao.
3. **Dải Ngân Hà:** vẽ dải sáng nền dưới các ngôi sao, đúng theo thời gian và vị trí, bật/tắt được.
4. **Mưa sao băng và sự kiện thiên văn:** lịch mưa sao băng (đỉnh tự tính đúng mọi năm, kèm Trăng sáng bao nhiêu phần trăm vào đỉnh) với **điểm phóng vẽ trên bản đồ**; cùng các sự kiện tính được (pha Mặt Trăng, phân/chí, hành tinh xung đối, độ giãn cực đại, các lần hợp gần). Bấm vào sự kiện để xem bầu trời lúc đó.

## Requirements / Constraints / Dependencies / Goals / Outputs
(Từ input và câu trả lời của bạn)
- Làm ý 5, 7, 8, 10. Phạm vi sự kiện: **mưa sao băng + sự kiện tính được** (không nhật/nguyệt thực).
- Chạm vào sao: **chọn làm đích + nút Thông tin trên chip** (không chặn bản đồ).
- Thẻ thông tin: **sao + Mặt Trăng/hành tinh + Messier**.
- Công tắc: **thay nút "Nhãn" bằng nút "Lớp"** (hộp thoại công tắc).
- Ràng buộc kế thừa: webapp tĩnh JavaScript thuần, không build step, không thư viện ngoài, chạy offline, `docs/ui-style.md`, tên quốc tế, quan sát bằng mắt thường, người dùng cá nhân, chế độ đỏ không có màu ngoài dải đỏ.
- Output: bốn tính năng chạy trong app hiện có, test tự động, kiểm tra độc lập (JPL Horizons, lịch IMO), file test case.

## Assumptions (hãy xác nhận hoặc sửa)
1. **Thứ tự làm:** rung và nút Lớp (nhỏ nhất, dựng hộp thoại công tắc) → thẻ thông tin → Dải Ngân Hà → mưa sao băng và sự kiện (lớn nhất, chia hai bước: dữ liệu/tính toán, rồi giao diện). Khác thứ tự bạn liệt kê (5, 7, 8, 10) vì ý 5 lớn nhất và cần các thứ nhỏ hơn làm xong trước.
2. **Rung:** một nhịp 40 ms khi khoảng cách giữa tâm ngắm và đích giảm xuống dưới **1,5°**; chỉ rung lại sau khi đã lệch ra quá **4°** (tránh rung liên tục khi la bàn rung nhẹ). Chỉ ở chế độ cảm biến, có đích, đích đang trên đường chân trời. Không rung ngay lúc vừa chọn đích nếu điện thoại đã sẵn hướng đúng. Mặc định bật. Trình duyệt không hỗ trợ thì công tắc bị khóa kèm ghi chú. Chrome chỉ cho rung sau khi bạn đã chạm vào trang ít nhất một lần (luôn đúng vì bạn phải chọn đích).
3. **Chạm:** nhấc tay trong vòng 400 ms và lệch dưới 8 px thì tính là chạm (xa hơn là kéo, hai ngón là pinch, không chọn). Chọn vật thể gần nhất trong **28 px** quanh điểm chạm; ưu tiên Mặt Trăng/hành tinh/Mặt Trời, rồi sao sáng hơn. Messier không được chọn bằng chạm (chúng không vẽ trên bản đồ) mà bằng tìm kiếm. Chạm vào chỗ trống: không làm gì. Chạm để chọn **không** xoay bản đồ (chỉ tìm kiếm mới xoay), để khỏi giật khi đang xem.
4. **Dữ liệu thẻ sao:** HYG đã có khoảng cách, quang phổ, độ trưng, chòm sao cho cả 5.070 sao; ký hiệu Bayer cho 1.462 sao, Flamsteed cho 2.176 sao. **105 sao có khoảng cách là giá trị "giữ chỗ" (≥ 100.000 pc), thẻ ghi "chưa rõ khoảng cách"**. Dữ liệu thêm nằm trong một file riêng tải khi mở thẻ lần đầu (không làm chậm lúc mở app) và có trong cache offline. Sao không có tên được đặt tên bằng ký hiệu (ví dụ "γ Ori", "12 Lyn") hoặc "Sao 5,2 trong Lynx".
5. **Thẻ Mặt Trăng/hành tinh:** khoảng cách (km cho Mặt Trăng, AU cho hành tinh), thời gian ánh sáng, độ góc cách Mặt Trời, phần được chiếu sáng. Thêm các trường này vào `planets.js` (không đổi các trường hiện có). **Thẻ Messier:** loại, ký hiệu NGC, độ sáng, kích thước, "cần ống nhòm hoặc kính" khi mờ hơn 6.
6. **Dải Ngân Hà:** nguồn là đường viền 5 mức của d3-celestial (BSD-3-Clause), nặng 534 KB và 30.676 điểm nên **không đưa nguyên vào app**: tôi nướng sẵn thành một ảnh độ phân giải thấp theo tọa độ xích đạo (720×360, nén `deflate`, dự kiến dưới 60 KB), mỗi khung hình lấy mẫu từ ảnh đó theo hướng nhìn. Vẽ ở độ phân giải thấp hơn rồi phóng to (dải rất mượt). Màu lấy từ biến màu nhãn có sẵn với độ trong suốt thấp (không thêm màu mới); phần dưới đường chân trời mờ như sao. **Chưa rõ giấy phép/nguồn gốc của đường viền gốc** mà d3-celestial dùng (README không nói); ghi vào tài liệu.
7. **Mưa sao băng:** dữ liệu từ bảng "danh sách làm việc" trong lịch IMO 2026 (hoạt động, đỉnh theo kinh độ Mặt Trời λ⊙, tọa độ điểm phóng, tốc độ V∞, ZHR), lấy các mưa có ZHR ≥ khoảng 5 (Quadrantids, Lyrids, η-Aquariids, Southern δ-Aquariids, Perseids, Draconids, Orionids, Taurids, Leonids, Geminids, Ursids…). **Đỉnh được tính từ λ⊙** (cộng bù tiến động giữa J2000 và ngày hiện tại), nên đúng mọi năm, không cần cập nhật bảng hằng năm. IMO nói rõ đỉnh nhiều mưa chỉ biết chính xác cỡ 1° λ⊙ (khoảng 1 ngày), nên app **ghi ngày chứ không ghi giờ**, kèm ghi chú "có thể lệch khoảng 1 ngày". Điểm phóng coi là cố định theo RA/Dec lúc đỉnh (thực tế trôi vài độ trong cả đợt).
8. **Trăng ảnh hưởng mưa sao băng:** ghi phần trăm Mặt Trăng sáng vào đêm đỉnh và đánh giá (Trăng dưới 25% hoặc đã lặn trước/khi điểm phóng cao: "gần như không Trăng"; còn lại ghi mức sáng).
9. **Sự kiện tính được** trong 12 tháng kể từ giờ đang xem: tư (mới, thượng huyền, tròn, hạ huyền), phân và chí, **xung đối** của Hỏa/Mộc/Thổ tinh, **độ giãn cực đại** của Thủy/Kim tinh, **hợp gần** hành tinh-hành tinh (cách dưới 3°) và Mặt Trăng-hành tinh sáng (Kim, Mộc, Hỏa, Thổ; cách dưới 4°). Ước tính khoảng 3–5 sự kiện mỗi tháng; tôi sẽ đếm thật ở Step 4 và chỉnh ngưỡng nếu quá nhiều.
10. **Giao diện sự kiện không thêm nút góc mới:** hộp thoại "Tối nay" có thêm (a) dòng "Mưa sao băng đang hoạt động…" khi có, và (b) nút "Sự kiện sắp tới…" mở hộp thoại danh sách. Chạm một sự kiện: dịch thời gian tới lúc đó (dùng thanh trượt thời gian có sẵn, giới hạn ±1 năm); với mưa sao băng thì còn chọn điểm phóng làm đích. Điểm phóng cũng tìm được bằng ô tìm kiếm ("Geminids") và có thẻ thông tin (nút ⓘ).
11. **Điểm phóng trên bản đồ:** ký hiệu tia 6 nhánh màu nhấn kèm tên, chỉ vẽ cho các mưa **đang hoạt động** tại thời điểm đang xem (trong khoảng hoạt động của IMO).
12. Mọi tính toán dùng công thức hiện có (`astro.js`, `planets.js`, `events.js`, `night.js`), không thư viện ngoài.

## Scope
Sẽ tạo/sửa:
- **Rung và Lớp:** `src/ui/aim.js` (mới, logic thuần), `src/ui/skyview.js` (đường nối bật/tắt, gọi phát hiện ngắm trúng), `src/main.js`, `index.html`, `src/ui/style.css`.
- **Thẻ thông tin:** `tools/build-data.mjs` (xuất `data/starinfo.json` và thêm kích thước Messier), `data/starinfo.json` (mới), `src/ui/cards.js` (mới, logic thuần: quang phổ, màu, ký hiệu Bayer, khoảng cách, thẻ từng loại), `src/ui/pick.js` (mới, logic thuần: chọn vật thể gần điểm chạm), `src/astro/planets.js` (thêm trường), `src/ui/skyview.js` (chạm), `src/main.js`, `index.html`, `src/ui/style.css`.
- **Dải Ngân Hà:** `tools/build-milkyway.py` (mới), `data/milkyway.bin` (mới), `src/ui/milkyway.js` (mới: giải nén, lấy mẫu, phép chiếu ngược), `src/ui/skyview.js`.
- **Mưa sao băng và sự kiện:** `tools/build-meteors.py` (mới, đọc bảng IMO), `data/meteors.json` (mới), `src/astro/meteors.js` và `src/astro/sky-events.js` (mới, logic thuần), `src/search/search.js` (thêm loại "điểm phóng"), `src/ui/skyview.js` (điểm phóng làm đích và ký hiệu), `src/ui/timeshift.js` (hàm tách độ lệch thành ngày + thanh trượt), `src/main.js`, `index.html`, `src/ui/style.css`.
- Chung: `sw.js` (file mới, tăng bản cache), `docs/ui-style.md`, `docs/data-sources.md`, `docs/ideas-backlog.md`, `test/` (test mới), `docs/plans/sky-extras-testcases.md`.

KHÔNG làm: nhật/nguyệt thực, ISS, dự báo mây, xuất ảnh, sổ quan sát, tên dân gian Việt Nam, cập nhật quỹ đạo qua mạng, trôi điểm phóng trong đợt mưa, Thiên Vương/Hải Vương. Không đổi logic cảm biến, vị trí, chế độ đỏ, tìm kiếm, mọc/lặn, căn chỉnh hiện có (chỉ thêm).

## Steps
Mỗi step làm xong sẽ dừng để bạn duyệt (mục 6 CLAUDE.md).

- [x] **Step 1 - Nút "Lớp" và rung khi ngắm trúng (ý 10).** Nút "Nhãn" thành nút "Lớp" mở hộp thoại công tắc (nhãn, đường nối chòm sao, rung; thêm Dải Ngân Hà ở Step 3), lưu từng công tắc; `aim.js` phát hiện "vừa ngắm trúng" với trễ 1,5° và 4°; `SkyView` gọi sau mỗi lần vẽ ở chế độ cảm biến; `navigator.vibrate(40)`.
  Verify: test logic (vào/ra vùng, rung động nhỏ không kích hoạt lại, lệch quá 4° rồi quay lại thì rung lần hai, đặt lại khi đổi đích); Chrome headless với cảm biến giả lập và `navigator.vibrate` được bọc để đếm: hướng xa không rung, hướng vào đích rung đúng một lần, rung động quanh 2°–3° không rung thêm, ra xa rồi vào lại rung lần hai, tắt công tắc thì không rung; công tắc tắt nhãn/đường nối vẫn hoạt động và được nhớ; bố cục 390px/360px; chế độ đỏ 0 điểm ảnh ngoài dải đỏ; offline.
- [x] **Step 2 - Thẻ thông tin (ý 7).** `starinfo.json` (khoảng cách, quang phổ, độ trưng, chòm sao, ký hiệu); chạm chọn vật thể gần nhất (không xoay bản đồ); chip có nút ⓘ mở hộp thoại thẻ; thẻ cho sao, Mặt Trăng/hành tinh/Mặt Trời, Messier.
  Verify: test (độ gần điểm chạm, chọn sao sáng hơn khi hai sao sát nhau, bảng quang phổ/màu/độ trưng, ký hiệu Bayer, "năm ánh sáng rời sao"); số liệu thẻ sao đối chiếu giá trị đã biết (Sirius 8,6, Vega 25,0, Betelgeuse khoảng 498, Polaris khoảng 433, Alpha Centauri A khoảng 4,3 năm ánh sáng; 105 sao "chưa rõ"); khoảng cách/pha Mặt Trăng và hành tinh đối chiếu **JPL Horizons**; Chrome headless: chạm đúng vào Sirius ở tọa độ pixel đã tính chọn đúng, chạm chỗ trống, kéo và pinch không chọn nhầm, mở thẻ đủ dòng, chế độ đỏ, 360px, offline.
- [x] **Step 3 - Dải Ngân Hà (ý 8).** Script nướng đường viền thành `milkyway.bin`; `milkyway.js` giải nén (`DecompressionStream`), phép chiếu ngược và lấy mẫu; vẽ dưới các ngôi sao; công tắc trong hộp thoại Lớp.
  Verify: test toán (phép chiếu ngược khớp phép chiếu xuôi, quay RA, độ chính xác của biến đổi xích đạo ↔ chân trời so với `equatorialToHorizontal`); **kiểm tra bản nướng bằng tọa độ thiên hà độc lập**: tâm thiên hà (RA 266,4°, Dec −29,0°) sáng, dọc xích đạo thiên hà (b = 0) phần lớn sáng, cực bắc thiên hà (RA 192,86°, Dec +27,13°) tối; ảnh chụp Chrome headless đối chiếu dải đi qua Cung Thủ/Bọ Cạp, Thiên Nga, Tiên Hậu; đo thời gian vẽ mỗi khung hình (mục tiêu dưới 8 ms trên máy này; nếu quá lâu, giảm độ phân giải lấy mẫu); chế độ đỏ; offline; nếu không có `DecompressionStream` thì ẩn lặng lẽ.
- [x] **Step 4 - Mưa sao băng và sự kiện: dữ liệu và tính toán (ý 5, phần 1).** Script đọc bảng IMO sang `meteors.json`; `meteors.js` tính đỉnh theo λ⊙, ngày hoạt động, Trăng lúc đỉnh; `sky-events.js` tính các sự kiện; hàm tách độ lệch thời gian.
  Verify: so đỉnh mưa sao băng 2026 tính ra với **thời điểm đỉnh IMO nêu trong lịch 2026** (Quadrantids, Lyrids 22/4 19h40 UT, Perseids, Geminids…); phân/chí 2026 so với giá trị đã công bố; pha Mặt Trăng, xung đối, độ giãn cực đại, hợp gần đối chiếu **JPL Horizons** (kinh độ hoàng đạo = 0°/90°/180°/270° hoặc 180° tại thời điểm tìm ra; độ giãn là cực đại thật; khoảng cách góc là cực tiểu thật); đếm số sự kiện mỗi tháng; ca biên (qua năm mới, bước nhảy λ⊙ 360°→0°).
- [x] **Step 5 - Mưa sao băng và sự kiện: giao diện (ý 5, phần 2).** Mục mưa sao băng đang hoạt động và nút "Sự kiện sắp tới…" trong "Tối nay"; hộp thoại danh sách; chạm sự kiện thì dịch thời gian; điểm phóng là loại đích (tìm kiếm, vòng khoanh, mũi tên, thẻ) và ký hiệu tia 6 nhánh trên bản đồ cho mưa đang hoạt động.
  Verify: Chrome headless: đối chiếu từng dòng chữ với mô hình tính độc lập; điểm phóng Geminids đúng vị trí (gần Castor) lúc đỉnh; ký hiệu chỉ hiện cho mưa đang hoạt động; chạm sự kiện dịch đúng độ lệch và "Về hiện tại" quay về; tìm "Geminids" chọn được; mũi tên dẫn tới điểm phóng; chế độ đỏ; 360px; offline.
- [x] **Hoàn tất** (mục 8 CLAUDE.md): kiểm tra tổng, `docs/plans/sky-extras-testcases.md`, cập nhật test case/tài liệu cũ còn nhắc nút "Nhãn", Result Summary, cập nhật `docs/ideas-backlog.md`.

## Risks and decisions needed from me
1. **Nút "Nhãn" biến mất khỏi thanh nút dưới.** Bạn chọn thay bằng "Lớp" (đã duyệt). Hệ quả: bật/tắt nhãn cần hai lần chạm thay vì một. Đổi ý thì nói tôi biết.
2. **Dải Ngân Hà mặc định bật hay tắt?** Tôi đề xuất **bật** (đẹp, là điều bạn đã duyệt) nhưng ở thành phố ánh sáng mạnh Dải Ngân Hà không thấy được bằng mắt, nên bản đồ sẽ "hứa" nhiều hơn bầu trời thật. Hộp thoại Lớp sẽ có ghi chú ngắn "chỉ thấy được ở nơi tối". Bạn muốn mặc định bật hay tắt?
3. **Giấy phép dữ liệu:** (a) lịch IMO (© IMO): các con số là dữ kiện, tôi ghi nguồn rõ trong `docs/data-sources.md`; (b) đường viền Dải Ngân Hà của d3-celestial (BSD-3) chưa rõ nguồn gốc gốc, rủi ro thấp cho dùng cá nhân.
4. **Hiệu năng Dải Ngân Hà trên điện thoại:** lấy mẫu từng điểm ảnh ở độ phân giải thấp, đo được trên máy này nhưng điện thoại yếu có thể chậm hơn 3–5 lần ở chế độ cảm biến (vẽ 60 lần mỗi giây). Công tắc tắt được; nếu thử thật thấy giật, tôi sẽ giảm độ phân giải lấy mẫu.
5. **Độ chính xác đỉnh mưa sao băng:** IMO chỉ cho đỉnh chính xác cỡ 1° λ⊙ (khoảng 1 ngày), nên app ghi ngày kèm ghi chú, không ghi giờ. Đỉnh thực tế của từng năm có thể khác dự báo (một số mưa có thể bùng phát bất ngờ).
6. **Chưa thử trên điện thoại thật** (như mọi phần cảm biến): có rung đúng lúc không, có thấy rõ Dải Ngân Hà trên màn hình nhỏ không, thao tác chạm có trúng sao không. Chỉ kiểm tra được bằng cảm biến giả lập và Chrome headless; `navigator.vibrate` kiểm tra bằng cách bọc hàm đếm lời gọi.
7. **Công việc lớn:** năm bước, và Step 4 là phần có nhiều dữ liệu cần đối chiếu nhất. Nếu bạn muốn thu hẹp (ví dụ bỏ hợp gần Mặt Trăng-hành tinh), nói trước để tôi cắt khỏi plan.

## UI Style
Đề xuất (ghi vào `docs/ui-style.md` sau khi bạn duyệt; không có màu mới ngoài các biến màu hiện có):
- **Nút "Lớp":** thay vị trí nút "Nhãn" trong thanh nút dưới, biểu tượng SVG ba lớp xếp chồng (không emoji), chữ "Lớp" 12px.
- **Hộp thoại Lớp:** mỗi công tắc một hàng cao 48px: tên 14px bên trái, công tắc vẽ bằng biến màu bên phải (bật: màu nhấn; tắt: màu đường chòm sao), dòng ghi chú 12px màu nhãn (ví dụ "chỉ thấy được ở nơi tối", "trình duyệt này không hỗ trợ rung"); `role="switch"`, `aria-checked`. Công tắc: Nhãn, Đường nối chòm sao, Dải Ngân Hà, Rung khi ngắm trúng.
- **Nút ⓘ trên chip:** 48px cùng kiểu nút "Căn" và nút xóa, biểu tượng chữ i trong vòng tròn.
- **Thẻ thông tin:** hộp thoại; tiêu đề 14px màu nhấn (tên), dòng loại 12px màu nhãn; các hàng thông tin hai cột: nhãn 12px màu nhãn bên trái, giá trị 14px màu sao bên phải; cho phép giá trị xuống dòng; nút Đóng 48px.
- **Điểm phóng:** ký hiệu tia 6 nhánh màu nhấn, nét 1,5px, bán kính 9px, kèm tên 12px; không hoạt ảnh.
- **Dải Ngân Hà:** vẽ bằng màu nhãn với độ trong suốt tối đa khoảng 0,3, dưới sao và đường nối; phần dưới đường chân trời mờ hơn.
- **Hộp thoại Tối nay:** thêm mục "Mưa sao băng" (hàng chạm được cao 48px như hàng hành tinh) và nút "Sự kiện sắp tới…" 48px; hộp thoại danh sách sự kiện cùng kiểu danh sách kết quả tìm kiếm (tên 14px, dòng phụ 12px gồm ngày, mô tả), cuộn được, thanh cuộn theo bảng màu.
- Vùng chạm ≥ 48px, chữ ≥ 12px, vòng tiêu điểm theo biến màu, tương quan chữ/nền ≥ 4,5:1 (test tự động hiện có bao phủ biến màu).

## Result Summary

**Đã làm (5 bước, đều đã được bạn duyệt)**
- **Nút "Lớp" và rung (ý 10):** nút "Nhãn" thành nút "Lớp" mở hộp thoại công tắc (tên, đường nối, Dải Ngân Hà, rung), nhớ từng công tắc, giữ lựa chọn cũ của "Nhãn". Rung 40 ms khi tâm ngắm vào trong 1,5° quanh đích, chỉ rung lại sau khi lệch quá 4°.
- **Thẻ thông tin (ý 7):** `starinfo.json` (khoảng cách, quang phổ, độ trưng, chòm sao, ký hiệu Bayer/Flamsteed, 105 sao "chưa rõ khoảng cách"), thẻ cho sao, Mặt Trời/Mặt Trăng/hành tinh, Messier và điểm phóng; chạm sao hoặc hành tinh để chọn mà không xoay bản đồ; nút ⓘ trên chip.
- **Dải Ngân Hà (ý 8):** `milkyway.bin` (32 KB, nướng từ đường viền d3-celestial), lấy mẫu mỗi khung hình ở độ phân giải thấp, vẽ dưới sao theo màu nhãn, công tắc trong Lớp, ẩn lặng lẽ nếu thiếu `DecompressionStream`.
- **Mưa sao băng và sự kiện (ý 5):** 19 mưa từ bảng IMO 2026 (đỉnh theo kinh độ Mặt Trời nên đúng mọi năm); pha Mặt Trăng, phân/chí, xung đối, giãn cực đại, hợp gần trong 12 tháng; ký hiệu điểm phóng cho mưa đang hoạt động; điểm phóng là một loại đích; mục trong "Tối nay"; hộp thoại "Sự kiện sắp tới" chạm để dịch giờ.
- **Tài liệu:** `docs/ui-style.md` (ba mục mới), `docs/data-sources.md`, `docs/ideas-backlog.md`, `docs/plans/sky-extras-testcases.md` (90 test case), TC-11 của `sky-map-testcases.md` sửa theo nút Lớp.
- **Kiểm tra tổng:** `node --test` 279/279 đạt (ba lần chạy liên tiếp; trước nhóm này là 223); đối chiếu **JPL Horizons** (vị trí, khoảng cách, góc cách Mặt Trời, phần chiếu sáng, pha, phân/chí, xung đối, độ giãn, hợp gần, kinh độ Mặt Trời) và lịch IMO 2026 (7 giờ đỉnh); đột biến công thức cho từng phần; Chrome headless ở 390px và 360px cho bốn bộ (hồi quy cũ, thẻ, Dải Ngân Hà, sự kiện): từng chữ đối chiếu mô hình tính độc lập, chế độ đỏ 0 điểm ảnh ngoài dải đỏ, offline (tắt hẳn server), không lỗi JS. Cache offline 39 mục khớp danh sách file.

**Khác với plan, đã báo ở từng bước**
- Ngưỡng chạm: plan ghi 400 ms, 8 px, 28 px; làm là 500 ms, 10 px, và bán kính chạm **theo độ sáng** (30 px cho sao sáng giảm tới 12 px cho sao mờ) vì bầu trời đông khiến bán kính cố định luôn chọn nhầm một sao mờ.
- Hợp gần chỉ liệt kê khi cả hai vật cách Mặt Trời ≥ 15° (không có trong plan, tránh liệt kê thứ không ai thấy).
- `tools/designation.js` đặt ở `tools/` thay vì `src/` vì chỉ script build dùng.
- Số sự kiện: khoảng 7 mỗi tháng (103 hàng cho 12 tháng gồm cả đỉnh mưa), cao hơn dự tính 3–5 vì pha Mặt Trăng chiếm hơn một nửa.

**Chưa làm (theo đúng phạm vi đã duyệt)**
- Nhật/nguyệt thực, ISS, dự báo mây, xuất ảnh, sổ quan sát, tên dân gian Việt Nam, cập nhật quỹ đạo qua mạng, trôi điểm phóng trong đợt mưa, Thiên Vương/Hải Vương.

**Vấn đề ngoài phạm vi đã ghi nhận (chỉ nêu, chưa sửa)**
- Mục mưa sao băng trong "Tối nay" nằm dưới danh sách hành tinh (phải cuộn); nhãn điểm phóng có thể chồng nhẹ lên nhãn sao gần (Geminids và Castor); chạm trực tiếp vào ký hiệu điểm phóng chưa chọn được; chip sao không tên ghi "Sao độ sáng x,x" thay vì ký hiệu; Messier không chạm chọn được vì không vẽ trên bản đồ (xem `docs/ideas-backlog.md`).
- Hợp gần của Mặt Trăng tính theo tâm Trái Đất (có thể lệch đến khoảng 1° so với nhìn từ chỗ đứng). Đỉnh mưa sao băng chỉ chính xác cỡ một ngày, và mưa thực tế có thể bùng phát khác dự báo. Trăng lúc đỉnh tính tại đúng khoảnh khắc đỉnh từ vị trí của bạn (có thể là ban ngày ở chỗ bạn).
- Dữ liệu: đường viền Dải Ngân Hà của d3-celestial không rõ nguồn gốc gốc; số liệu IMO là dữ kiện nhưng cần ghi nguồn trong app nếu công khai (hiện mới ghi trong `docs/data-sources.md`).
- Hai test đo tốc độ (`speed: ...`, `frame cost: ...`) có thể fail khi máy đang rất bận (gặp một lần khi máy vừa khởi động lại, đạt khi chạy lại); chạy cả bộ lại là đạt.
- Các script kiểm tra Chrome headless nằm ở thư mục tạm ngoài repo và đã mất sau lần khởi động lại máy ngày 2/12/2026 (lần thứ tư). Dữ liệu Horizons nhúng trong test thì còn (`test/horizons-events.json`). Có thể dựng lại vào `tools/e2e/` nếu bạn muốn.
- Lỗi do chính tôi gây ra trong lúc làm (kỳ vọng sai trong test, kiểm tra quá lỏng, một Chrome thừa còn sống làm sai kết quả một lần chạy); tất cả đã sửa và ghi ở báo cáo từng bước.

**Chưa kiểm tra được**
- Toàn bộ nhóm này trên điện thoại thật: rung có đúng lúc không, độ trúng của ngón tay với bán kính chạm này, Dải Ngân Hà có thấy rõ và có mượt không (đo trên máy phát triển: khoảng 1,2 đến 3 ms mỗi khung, điện thoại yếu có thể chậm hơn 3–5 lần), định dạng giờ 24 giờ.
- Chạy trên GitHub Pages hoặc đường dẫn con: mới kiểm tra rằng code không dùng đường dẫn tuyệt đối.
- Lần chạy cuối cùng cả bốn bộ Chrome headless trên đúng bản mã cuối: sau lần khởi động lại, các script không còn nên **không chạy lại được trong bước Hoàn tất**. Kết quả trình duyệt nêu trên là từ các lần chạy ở Step 5 (bản mã chỉ khác ở một câu chữ ghi chú trong `index.html` so với lúc chạy "Sự kiện"; các bộ hồi quy, thẻ và Dải Ngân Hà chạy sau thay đổi đó).
