# Plan: Tối nay có gì, giờ mọc/lặn, thanh trượt thời gian, căn chỉnh theo vật thể sáng

Nhóm ý tưởng 1–4 trong `docs/ideas-backlog.md`. Các ý tưởng khác (5, 7, 8, 10 đã duyệt; 11–13 khó; 6, 9 chưa chọn) nằm trong file đó, chưa thuộc plan này.

## Summary
Biến Sky Map từ "bản đồ của bây giờ" thành công cụ lên kế hoạch quan sát, cho một người dùng quan sát bằng mắt thường ở ngoài trời:
1. **Tối nay có gì?** Hộp thoại tóm tắt đêm: giờ hoàng hôn và trời tối hẳn, khoảng không có Trăng, Mặt Trăng (pha, mọc/lặn), hành tinh nào nhìn được và lúc nào đẹp nhất.
2. **Giờ mọc, lặn, lên cao nhất** của thiên thể đang tìm, ghi thêm trên chip đích.
3. **Thanh trượt thời gian**: xem bầu trời ở giờ/ngày khác (±24 giờ, nhảy ngày/tuần).
4. **Căn chỉnh theo vật thể sáng**: gợi ý các vật thể phù hợp đang trên trời, dẫn hướng bằng mũi tên, bấm "Căn" để hiệu chỉnh la bàn (thay cho "Căn Polaris" chỉ có một lựa chọn).

## Requirements / Constraints / Dependencies / Goals / Outputs
(Từ input và câu trả lời của bạn)
- Làm ý 1–4 trước. Thanh trượt: **±24 giờ + nút nhảy ngày** (-1 ngày, +1 ngày, +1 tuần, "Về hiện tại"), khi đang xem giờ khác thì thanh giờ phía trên đổi màu nhấn để khỏi nhầm.
- Căn chỉnh: **danh sách gợi ý + mũi tên dẫn**: chọn một vật thể, mũi tên dẫn tới nơi, bấm "Căn" ngay trên chip.
- Vị trí UI: **cột phải + bảng kéo lên**, giữ thanh nút dưới nguyên.
- Ràng buộc kế thừa: webapp tĩnh JavaScript thuần, không build step, chạy offline, `docs/ui-style.md`, tên quốc tế, quan sát bằng mắt thường, người dùng cá nhân.
- Output: tính năng chạy trong app hiện có, có test tự động, kiểm tra độc lập bằng JPL Horizons, file test case.

## Assumptions (hãy xác nhận hoặc sửa)
1. **Giờ hiển thị theo múi giờ của máy** (cùng quy ước với thanh giờ hiện nay). Nếu bạn nhập tay một vị trí ở múi giờ khác (ví dụ Sydney) mà máy vẫn ở Việt Nam, giờ mọc/lặn của Sydney vẫn hiện theo giờ Việt Nam. Hộp thoại sẽ ghi "giờ máy".
2. **Định nghĩa mọc/lặn theo chuẩn thiên văn:** Mặt Trời và Mặt Trăng khi mép trên chạm chân trời (độ cao −0,83°); sao và hành tinh khi chạm −0,57° (có khúc xạ khí quyển). Bản đồ vẽ chân trời hình học (0°) nên vật thể "mọc" trên giờ khoảng 2 phút trước khi nó vượt đường chân trời vẽ trên màn hình.
3. **Trời tối hẳn** = Mặt Trời dưới −18° (hết hoàng hôn thiên văn). Nếu ở vĩ độ cao mùa hè không bao giờ tối tới mức đó, app nói rõ và dùng −12°, rồi −6°; nếu Mặt Trời không lặn (đêm trắng) hoặc không mọc (đêm địa cực), hiện thông báo thay cho các giờ.
4. **"Đêm" của một thời điểm:** nếu Mặt Trời đang dưới chân trời, là đêm đang diễn ra (từ lần lặn gần nhất tới lần mọc kế tiếp); nếu đang ban ngày, là đêm sắp tới. Hộp thoại **theo giờ đang xem**: kéo thanh trượt tới thứ Bảy thì "Tối nay" hiện đêm thứ Bảy (nhãn ghi rõ ngày).
5. **Hành tinh "nhìn được đêm nay"** nếu lên cao ≥ 10° trong khoảng từ hết hoàng hôn dân sự (−6°) đến bình minh dân sự. Xếp hạng theo độ sáng; ghi giờ đẹp nhất (lúc cao nhất), hướng, độ sáng, giờ mọc/lặn. Chạm một hành tinh để chọn làm đích (dẫn hướng như tìm kiếm).
6. **Khoảng tối không Trăng** = giao của "trời tối hẳn" và "Mặt Trăng dưới chân trời". Hộp thoại ghi rõ khi Trăng sáng cả đêm.
7. **Thanh trượt thời gian** là độ lệch so với giờ hiện tại và vẫn chạy theo đồng hồ (ví dụ "+3 giờ" luôn là 3 giờ sau bây giờ). Nếu mở app bằng địa chỉ có `t=...` thì độ lệch tính từ giờ cố định đó. Giới hạn ±1 năm.
8. **Khi đang xem giờ khác, tắt "Căn"**: bầu trời đang vẽ không phải bầu trời thật, căn lúc này sẽ làm lệch la bàn. App báo "Về hiện tại trước khi căn chỉnh".
9. **Gợi ý căn chỉnh:** vật thể có độ cao 8°–70° (trên 70° thì phương vị không ổn định, như hiện nay); không bao giờ gợi ý Mặt Trời (không hướng điện thoại vào Mặt Trời); ưu tiên Mặt Trăng, hành tinh sáng, sao sáng (độ sáng ≤ 1,6) có tên, và sao Bắc Đẩu nếu đang thấy. Nút "Căn" hiện trên chip cho **mọi** đích đang trên trời (không chỉ đích chọn từ danh sách gợi ý) khi ở chế độ cảm biến và đang xem giờ hiện tại.
10. Mọi số liệu tính bằng công thức hiện có (`astro.js`, `planets.js`), không thư viện ngoài, không dữ liệu mới.

## Scope
Sẽ tạo/sửa:
- `src/astro/events.js` (mới): tìm mọc/lặn/lên cao nhất bằng quét độ cao + chia đôi nghiệm.
- `src/astro/night.js` (mới): tóm tắt đêm: chuỗi hoàng hôn, khoảng tối, khoảng không Trăng, pha Mặt Trăng (tên tiếng Việt), hành tinh nhìn được, xử lý vĩ độ cao.
- `src/ui/skyview.js`: độ lệch thời gian, danh sách gợi ý căn chỉnh, căn theo đích bất kỳ.
- `src/main.js`, `index.html`, `src/ui/style.css`: nút "Tối nay", đồng hồ thành nút, bảng thanh trượt, chip có dòng mọc/lặn và nút "Căn", hộp thoại "Căn chỉnh".
- `src/search/describe.js` (thêm hàm mô tả), `sw.js` (file mới, tăng bản cache), `docs/ui-style.md`, `docs/data-sources.md` (ghi nguồn kiểm chứng), `docs/ideas-backlog.md` (cập nhật trạng thái).
- `test/` (test mới), `docs/plans/tonight-planner-testcases.md`.

KHÔNG làm: mưa sao băng/sự kiện (ý 5), thẻ thông tin sao (ý 7), Dải Ngân Hà (ý 8), rung khi ngắm trúng (ý 10), ISS, dự báo mây, xuất ảnh; chọn múi giờ riêng; bù tiến động; Thiên Vương/Hải Vương. Không đụng vào logic cảm biến, vị trí, chế độ đỏ hiện có (chỉ thêm).

## Steps
Mỗi step làm xong sẽ dừng để bạn duyệt (mục 6 CLAUDE.md).

- [x] **Step 1 - Lõi mọc/lặn (thuần).** `src/astro/events.js`: với một hàm độ cao theo thời gian, tìm mọi lần cắt ngưỡng (mọc, lặn) và lần cao nhất (lên cao nhất) trong một khoảng; xử lý "luôn trên/dưới chân trời". Hàm tiện lợi cho Mặt Trời, Mặt Trăng, hành tinh, sao/Messier cố định.
  Files: `src/astro/events.js`, `test/events.test.js`.
  Verify: `node --test`; **đối chiếu JPL Horizons** (chế độ chỉ mọc/qua kinh tuyến/lặn) cho Mặt Trời, Mặt Trăng, 5 hành tinh ở 3 vị trí (Hà Nội, Sydney, London) và nhiều ngày; đối chiếu công thức giải tích (cos H = −tan φ tan δ) cho sao cố định; ca biên: Tromsø 69,65°N mùa hè (đêm trắng) và mùa đông, một sao đồng cực và một sao không bao giờ mọc; sai số tối đa báo bằng phút.
- [x] **Step 2 - Tóm tắt đêm (thuần).** `src/astro/night.js`: đêm của một thời điểm, chuỗi (lặn, hết hoàng hôn dân sự/hàng hải/thiên văn, bình minh ngược lại, mọc), khoảng tối hẳn, khoảng không Trăng, mục Mặt Trăng (pha và tên tiếng Việt, mọc/lặn), 5 hành tinh (nhìn được không, giờ đẹp nhất, hướng, độ sáng, mọc/lặn).
  Files: `src/astro/night.js`, `test/night.test.js`.
  Verify: test các ca; kiểm tra độc lập: độ cao Mặt Trời tại các thời điểm hoàng hôn tính ra đúng −0,83/−6/−12/−18° (tính lại bằng Horizons); tên pha khớp pha thật (trăng non 9/12/2026, trăng tròn 24/11/2026); ca vĩ độ cao.
- [x] **Step 3 - Thanh trượt thời gian.** `SkyView`: độ lệch thời gian (`setTimeOffset`), mọi nơi dùng giờ đều qua `now()`; giao diện: đồng hồ trên thanh trên thành nút mở bảng (thanh trượt ±24 giờ bước 5 phút, nút -1 ngày, +1 ngày, +1 tuần, "Về hiện tại"), thanh giờ đổi màu nhấn khi lệch; tắt "căn chỉnh" khi lệch.
  Files: `src/ui/skyview.js`, `src/main.js`, `index.html`, `src/ui/style.css`, `test/` (logic độ lệch thuần), `sw.js`.
  Verify: Chrome headless: kéo thanh trượt, vị trí Mặt Trăng/hành tinh/sao khớp tính trực tiếp ở giờ đó; về hiện tại thì trở lại; đo thời gian dựng lại khi kéo (phải đủ mượt); bố cục 390px và 360px khi cùng hiện chip, bảng giờ và thanh nút; chế độ đỏ 0 điểm ảnh ngoài dải đỏ; offline.
- [x] **Step 4 - Tối nay có gì và mọc/lặn trên chip.** Nút "Tối nay" ở cột phải mở hộp thoại; chip đích thêm dòng "mọc … · cao nhất … (…°) · lặn …".
  Files: `src/main.js`, `index.html`, `src/ui/style.css`, `src/search/describe.js`, `test/describe.test.js`, `docs/ui-style.md`.
  Verify: Chrome headless: hộp thoại đúng số liệu ở vài giờ/vị trí (so Step 2), chạm hành tinh chọn làm đích, theo giờ đang xem (kéo thanh trượt tới ngày khác thì đổi), thông báo ở vĩ độ cao, chế độ đỏ, 360px, offline.
- [x] **Step 5 - Căn chỉnh theo vật thể sáng.** Nút "Căn Polaris" thành "Căn chỉnh": mở danh sách gợi ý; chọn thì thành đích có mũi tên dẫn; chip có nút "Căn" (chế độ cảm biến, giờ hiện tại, đích trên trời); thay `alignToStar` bằng căn theo đích bất kỳ.
  Files: `src/ui/skyview.js`, `src/main.js`, `index.html`, `src/ui/style.css`, `test/`, `docs/ui-style.md`.
  Verify: test xếp hạng gợi ý (Mặt Trời không bao giờ có mặt, độ cao 8°–70°); Chrome headless với cảm biến giả lập: điện thoại "lệch 15°" so với Mặt Trăng/Sirius thì "Căn" cho độ lệch đúng (±0,2°); các lỗi: đích dưới chân trời, quá cao, đang xem giờ khác, cảm biến tắt.
- [ ] **Hoàn tất** (mục 8 CLAUDE.md): kiểm tra tổng, `docs/plans/tonight-planner-testcases.md`, Result Summary, cập nhật `docs/ideas-backlog.md`.

## Risks and decisions needed from me
1. **Đồng hồ trên thanh trên thành nút (đề xuất khác chút so với câu trả lời của bạn).** Bạn chọn "hai nút mới ở cột phải". Nếu xếp cả "Tối nay" và "Giờ" dọc cột phải, cột đó cao tới ~168px và vùng an toàn của mũi tên bị đẩy xuống thêm 56px so với cột trái (vùng ngắm mất thêm chỗ). Đề xuất: chỉ **"Tối nay" ở cột phải** (cao bằng cột trái), còn **đồng hồ giờ trên thanh trên tự chia thành hai nút**: [tọa độ] và [giờ] cạnh nhau (cùng bề rộng như thanh một khối hiện nay); chạm vào giờ mở bảng thanh trượt. Bạn đồng ý không, hay muốn đúng như đã chọn (hai nút ở cột phải)?
2. **Thanh dưới đông đúc ở màn hình hẹp (360px):** chip (có thể hai dòng), bảng thanh trượt (khoảng 100px) và thanh nút hai hàng cùng hiện sẽ chiếm khoảng 270px trên 800px. Tôi sẽ đo ở Step 3; nếu quá chật, bảng thanh trượt sẽ đóng lại khi bạn thao tác chỗ khác hoặc thu gọn một hàng nút.
3. **Giờ theo múi giờ của máy** (Assumption 1): chấp nhận được, hay muốn tự nhập múi giờ cho vị trí nhập tay?
4. **Giờ mọc/lặn theo chuẩn thiên văn có khúc xạ** (Assumption 2): lệch khoảng 2 phút so với đường chân trời hình học trên bản đồ. Chấp nhận?
5. **Kiểm chứng bằng JPL Horizons:** tôi sẽ gửi các yêu cầu công khai chỉ gồm tên thiên thể, thời điểm và tọa độ của vài thành phố mẫu (Hà Nội, Sydney, London, Tromsø), không có thông tin cá nhân của bạn.
6. **Chưa thử trên điện thoại thật:** "Căn" bằng cảm biến thật, độ mượt khi kéo thanh trượt trên máy yếu, cảm giác dùng chip nhiều nút. Chỉ kiểm tra được bằng cảm biến giả lập và Chrome headless.
7. **Độ chính xác Mặt Trăng:** công thức hiện có cho Mặt Trăng chính xác khoảng 0,1° (đã đo), nên giờ mọc/lặn Mặt Trăng chính xác khoảng ±1–2 phút (Mặt Trăng dịch ~0,5°/giờ). Hành tinh và Mặt Trời tốt hơn.

## UI Style
Đề xuất (sẽ ghi vào `docs/ui-style.md` sau khi bạn duyệt; không có màu mới):
- **Nút "Tối nay":** 48×48, cột phải dưới nút chế độ đỏ, cùng kiểu nút góc, biểu tượng SVG mặt trời lặn (nửa đĩa trên đường ngang), `aria-label`. (Không dùng hình mặt trăng, đã dùng cho chế độ đỏ.)
- **Thanh trên:** tách thành hai nút liền kề [tọa độ] [giờ]; khi đang xem giờ khác, nút giờ chữ và viền màu nhấn, kèm độ lệch ngắn ("+3 giờ", "+1 ngày").
- **Bảng thanh trượt thời gian:** nằm trong khung dưới cùng chip đích, ngay trên thanh nút; viền mảnh, nền đen mờ 40%; dòng giờ đang xem 12px; thanh trượt `input[type=range]` cao 48px, `accent-color` theo `--accent`; hàng nút -1 ngày, +1 ngày, +1 tuần, "Về hiện tại" cao 48px, chữ 12px.
- **Hộp thoại "Tối nay":** dùng lại kiểu hộp thoại hiện có; tiêu đề màu nhấn; mỗi nhóm (Mặt Trời, Mặt Trăng, Hành tinh) có tiêu đề 12px; dòng giờ 14px; hành tinh là hàng chạm được cao tối thiểu 48px; ghi chú "giờ máy" 12px.
- **Chip đích:** thêm dòng thứ hai (mọc, cao nhất, lặn) 12px; nút "Căn" 48px (cùng kiểu nút xóa) hiện khi đủ điều kiện.
- **Hộp thoại "Căn chỉnh":** danh sách hàng 48px như kết quả tìm kiếm (tên 14px, dòng phụ 12px: độ cao, hướng); ghi chú ngắn cách căn (hướng mặt sau điện thoại vào vật thể rồi bấm "Căn" trên chip).
- **Chế độ đỏ:** mọi thứ dùng biến màu; kiểm tra bằng quét điểm ảnh như các bước trước (thanh trượt gốc của trình duyệt có thể có phần trắng; sẽ kiểm tra và tô màu nếu cần).
- Tương phản chữ ≥ 4,5:1, vùng chạm ≥ 48px, chữ ≥ 12px (test tự động hiện có bao phủ biến màu).

## Result Summary

**Đã làm (cả 5 bước, đều đã được duyệt)**
- **Tối nay có gì?** Nút ở cột phải mở hộp thoại tóm tắt đêm: giờ Mặt Trời lặn/mọc, khoảng trời tối hẳn
  (hoặc giải thích nếu không có đêm thiên văn, đêm trắng, đêm địa cực, ngày địa cực), Mặt Trăng (tên pha
  tiếng Việt, phần trăm sáng, mọc/lặn, khoảng không Trăng), 5 hành tinh (nhìn được không, lúc đẹp nhất, độ
  cao, hướng, độ sáng, mọc/lặn; chạm để được dẫn tới). Theo giờ đang xem: kéo sang thứ Bảy thì ra đêm thứ Bảy.
- **Giờ mọc, lặn, lên cao nhất** trên chip đích trong 24 giờ tới, ghi chú ngày ("mai", "hôm qua") tương đối
  với giờ đang xem; nói rõ khi luôn trên đường chân trời hoặc không mọc.
- **Thanh trượt thời gian:** nút giờ trên thanh trên mở bảng ±24 giờ (bước 5 phút) và các nút -1 ngày, +1 ngày,
  +1 tuần, "Về hiện tại"; giới hạn khoảng ±1 năm; nút giờ đổi màu nhấn khi lệch. Căn chỉnh bị từ chối khi lệch.
- **Căn chỉnh theo vật thể sáng:** thay "Căn Polaris" bằng danh sách gợi ý (Mặt Trăng, hành tinh, sao sáng,
  Polaris luôn có chỗ, không bao giờ Mặt Trời), mũi tên dẫn, nút "Căn" trên chip; từ chối khi độ cao điện thoại
  lệch quá 15° so với vật thể, khi quá cao (trên 70°) hoặc quá thấp (dưới 3°).
- **Logic mới (thuần, có test):** `src/astro/events.js`, `src/astro/night.js`, `src/ui/tonight.js`,
  `src/ui/timeshift.js`, `src/ui/align.js`.
- **Chất lượng:** 210 test tự động đạt (85 test mới so với trước nhóm này, kèm phép thử đột biến ở các
  bước tính toán và mũi tên); dữ liệu đối chiếu **NASA/JPL Horizons** nhúng sẵn trong test (236 sự kiện
  mọc/lặn/cao nhất, 70 mốc hoàng hôn, 16 mốc pha Mặt Trăng): giờ mọc/lặn lệch tối đa 2–7 giây với Mặt Trời và hành
  tinh, 17 giây với Mặt Trăng; độ cao Mặt Trời tại các mốc hoàng hôn lệch tối đa 0,010°. Kiểm tra từ đầu đến
  cuối bằng Chrome headless ở 390px và 360px cho cả ba bộ (thời gian, tối nay, căn chỉnh): chữ trong giao diện
  đối chiếu từng dòng với mô hình tính độc lập; giả lập la bàn lệch −20° rồi hướng vào Mặt Trăng, Rigel,
  Polaris đều cho cùng +20,0°; chế độ đỏ 0 điểm ảnh ngoài dải đỏ (10 ảnh); offline (tắt hẳn server) vẫn
  hoạt động; cache offline 28 mục đúng bằng danh sách file; PWA không có lỗi cài đặt.
- **Tài liệu:** `docs/ui-style.md` (ba mục mới), `docs/data-sources.md`, `docs/ideas-backlog.md` (trạng thái),
  `docs/plans/tonight-planner-testcases.md` (75 test case); các test case cũ nhắc "Căn Polaris" đã sửa.

**Chưa làm (theo đúng phạm vi đã duyệt)**
- Mưa sao băng/sự kiện (ý 5), thẻ thông tin sao (ý 7), Dải Ngân Hà (ý 8), rung khi ngắm trúng (ý 10): đã duyệt,
  làm sau. ISS, dự báo mây, xuất ảnh: để lại xem xét sau (`docs/ideas-backlog.md`).
- Chọn múi giờ riêng cho vị trí nhập tay; bù tiến động; Thiên Vương/Hải Vương.

**Vấn đề ngoài phạm vi đã ghi nhận (chỉ nêu, chưa sửa)**
- Giờ hiển thị theo múi giờ của máy, không theo múi giờ của vị trí đã nhập.
- Dòng "cao nhất" trên chip có thể rơi vào ban ngày (đúng thực tế nhưng ít hữu ích khi quan sát).
- Gợi ý căn chỉnh theo quy tắc cho từ độ cao 8°, nên có thể có Achernar 12° hay Altair 9° (dễ bị khói bụi, nhà
  cửa che).
- Độ sáng Thủy tinh sát hợp tuyến lệch khoảng 0,9 cấp so với Horizons (giới hạn công thức Schlyter).
- Ở màn hình 360px khi chip hai dòng, bảng giờ và thanh nút hai hàng cùng hiện, khung dưới chiếm khoảng 40%
  chiều cao.
- Serpens Caput/Cauda vẫn vẽ trùng đường nối; cache offline thêm một mục cho mỗi địa chỉ có `?...` khác nhau;
  các script Chrome headless nằm ở thư mục tạm, không nằm trong repo (dữ liệu Horizons thì đã nhúng vào test).
- Trong lúc làm có vài lỗi do chính tôi (kỳ vọng sai trong test, lệnh thoát sai, kiểm tra quá lỏng); tất cả đã sửa
  và ghi ở báo cáo từng bước.

**Chưa kiểm tra được**
- Toàn bộ nhóm tính năng này trên điện thoại thật: độ chính xác khi ngắm vào Mặt Trăng bằng mặt sau điện thoại
  (ngưỡng 15° là con số chọn theo tính chất cảm biến), cảm giác kéo thanh trượt bằng ngón tay, tốc độ tính "Tối nay"
  trên máy yếu (66 ms trên máy phát triển), định dạng giờ 24 giờ (Chrome headless dùng kiểu 12 giờ).
- Chạy trên GitHub Pages (đường dẫn con): mới kiểm tra rằng code không dùng đường dẫn tuyệt đối.
