# Plan: Mức ô nhiễm ánh sáng (thang Bortle) theo vị trí

**Trạng thái: HOÀN TẤT, chờ bạn kiểm tay** theo `bortle-testcases.md` (4 step đã duyệt, 11/12/2026).

## Summary
Khi mở hộp thoại "Tối nay", app hiện thêm mục **"Bầu trời"**: mức Bortle (1–9) tại vị trí đang dùng, tên mức đó, độ sao
giới hạn bằng mắt thường, và một câu nói có quan sát tốt không (Dải Ngân Hà, thiên hà mờ, v.v.). Mức này tra **offline**
từ một bản đồ ô nhiễm ánh sáng toàn cầu đã nướng sẵn vào `data/bortle.bin`, không gửi vị trí đi đâu. Dùng cá nhân.

## Requirements / Constraints / Dependencies / Goals / Outputs
(Từ input của bạn)
- Nhận diện mức ô nhiễm ánh sáng theo thang Bortle, **tự lấy theo tọa độ**; không bắt buộc đúng thang Bortle nếu có cách đơn giản hơn.
- Tải bản đồ nào đó; nếu không quá nặng thì lấy **cả thế giới**.
- **Chỉ hiển thị**, kèm chú thích: đó là bầu trời gì, quan sát có tốt không.
- Chỉ dùng cá nhân (không công khai).
- Ràng buộc kế thừa: webapp tĩnh JavaScript thuần, không build step, không thư viện ngoài, chạy được offline, không gửi
  thông tin cá nhân ra ngoài, theo `docs/ui-style.md` (chế độ đỏ chỉ có màu đỏ).
- Dữ liệu nguồn: **World Atlas of Artificial Night Sky Brightness 2015** (Falchi et al.), file `World_Atlas_2015.zip` đã nằm
  ở `~/Downloads`.

## Kết quả khảo sát (đã chạy thật)
- GeoTIFF float32, lưới 43200 × 17406, ô 30 cung giây (~1 km), phủ vĩ độ 85,05°B đến ~60°N (không có Nam Cực), đơn vị mcd/m²
  (độ sáng **nhân tạo**, chưa gồm nền tự nhiên). Giải nén 3 GB; không nén, chia ô 128 × 128.
- Thử nướng ra lớp 1–9 (ngưỡng tạm): ô ~7 km: 0,4 MB; ~3,7 km: 1,1 MB; **~1,85 km: 2,9 MB** (nén zlib). Hà Nội cho lớp 8/9 ở cả ba mức.
- **Giấy phép (`README.txt` trong zip):** "further distribution of these files and commercial use are both generally prohibited";
  bắt buộc trích dẫn cả bộ dữ liệu (doi 10.5880/GFZ.1.4.2016.001) lẫn bài báo (doi 10.1126/sciadv.1600377). Metadata ghi CC BY-NC 4.0.
  Dùng cá nhân không vướng; **không được đưa repo/app ra công khai kèm `data/bortle.bin`** nếu chưa xin phép tác giả
  (Fabio Falchi, falchi@lightpollution.it).
- Máy chưa có `gdal`/`rasterio`; chỉ có `numpy` và `Pillow`. Đọc GeoTIFF bằng bộ đọc tự viết (đã chạy được, ~25 dòng).
- App đã có khuôn để theo: `data/milkyway.bin` + `tools/build-milkyway.py` + `src/ui/milkyway.js` (tải, giải nén `deflate`
  bằng `DecompressionStream`), hộp thoại "Tối nay" dựng trong `renderTonight()` ở `src/main.js`, và `sw.js` có danh sách
  `SHELL` để chạy offline.

## Assumptions (hãy xác nhận hoặc sửa)
1. **Độ phân giải ô ~1,85 km (gộp 2 × 2 ô gốc), cả thế giới**, 1 byte mỗi ô: 0 = không có dữ liệu (biển, ngoài vùng phủ), 1–9 = Bortle.
2. **Không giải nén cả lưới trong trình duyệt.** Lưới thô là 188 MB; giải nén hết trên điện thoại là lãng phí. Vì vậy tôi chia
   lưới thành **các dải hàng, mỗi dải nén riêng**, kèm bảng vị trí đầu file. App tải file (~3 MB, một lần, được cache),
   chỉ giải nén **một dải** chứa vị trí cần tra. Kích thước file thật tôi sẽ đo lại ở Step 1.
3. **Cách đổi độ sáng sang Bortle:** tính độ sáng bầu trời toàn phần (nhân tạo + nền tự nhiên khoảng 0,174 mcd/m²) ra
   mag/arcsec² (SQM), rồi đổi sang lớp Bortle theo bảng SQM–Bortle thường dùng. **Đây chỉ là phép gần đúng**: Bortle là thang
   định tính. Tôi sẽ ghi ngưỡng cụ thể và nguồn ở Step 1 để bạn duyệt, và app ghi rõ "ước lượng".
4. **Tra ô chứa tọa độ**, không nội suy (giá trị lớp là số nguyên, nội suy không có nghĩa). Sai số vị trí GPS vài trăm mét
   nhỏ hơn một ô nên không đáng kể.
5. **Dữ liệu là năm 2015.** Khu đô thị lớn lên từ đó sẽ tối hơn thực tế; app ghi chú điều này.
6. **Hiển thị ở mục "Bầu trời" trong "Tối nay"**, không thêm nút hay công tắc mới (không có yêu cầu mạng nên không cần
   công tắc). Dùng vị trí đang dùng (GPS, nhập tay hoặc mặc định).
7. Chữ tiếng Việt như phần còn lại; tên "Bortle" giữ nguyên.

## Scope
**Sẽ chạm:**
- `tools/build-bortle.py` (mới): đọc GeoTIFF, đổi sang lớp, ghi `data/bortle.bin`.
- `data/bortle.bin` (mới, ~3 MB).
- `src/data/bortle.js` hoặc `src/ui/bortle.js` (mới, thuần, không DOM): giải mã dải, tra theo tọa độ, văn bản mô tả theo lớp.
- `test/bortle.test.js` (mới).
- `src/main.js` (thêm mục "Bầu trời" vào `renderTonight`, tải dữ liệu), `src/ui/style.css` (vài dòng, dùng biến màu có sẵn).
- `sw.js` (thêm file mới vào `SHELL`, tăng phiên bản cache), `test/sw-and-style.test.js` nếu nó kiểm danh sách này.
- `.gitignore` (mới; hiện repo chưa có): chứa `data/bortle.bin` để file không bao giờ bị commit nhầm.
- `docs/data-sources.md` (nguồn, giấy phép, **hai trích dẫn bắt buộc**, cảnh báo không công khai), hộp thoại giới thiệu trong `index.html` (ghi nguồn), `docs/ui-style.md` (thêm vài dòng).

**Sẽ KHÔNG chạm:** thiên văn học (`src/astro/`), vệ tinh, dự báo mây, tìm kiếm, catalog sao, các `data/*.json` hiện có.
Không ẩn sao mờ theo độ sao giới hạn, không lọc vật thể Messier (bạn chỉ cần hiển thị). Không giữ file 3 GB trong repo.

## Steps
- [x] **Step 1 — Nướng dữ liệu.** (xong 11/12/2026: 2,18 MB, lưới 21600 × 8703, chạy lại cho cùng mã băm) Viết `tools/build-bortle.py` (đọc GeoTIFF bằng bộ đọc tự viết, trung bình theo khối, đổi sang lớp, ghi các dải nén kèm bảng vị trí) và tạo `data/bortle.bin`.
  Verify: chạy lại script cho cùng kết quả; đo kích thước file; in lớp tại các điểm biết trước (Hà Nội trung tâm, một vùng núi xa dân như Hoàng Liên Sơn, một vùng biển) và
  so với mức hợp lý; đối chiếu một vài điểm với bản đồ công khai nếu có; báo kích thước thật và bảng ngưỡng. Sau bước này **bạn có thể xóa `~/Downloads/World_Atlas_2015.zip`** (script có thể chạy lại bất cứ khi nào bạn tải lại).
- [ ] **Step 2 — Mô-đun tra cứu và văn bản.** Hàm thuần: `decodeBand`, `bortleAt(lat, lon)`, `describeBortle(lớp)` (tên, SQM, độ sao giới hạn, nhận xét quan sát). Test với lưới nhỏ tự dựng.
  Verify: `npm test` (`node --test`): tra đúng ô, biên 0°/180°/vĩ độ ngoài vùng phủ, lớp 0 trả "không có dữ liệu", đọc `data/bortle.bin` thật và kiểm vài điểm của Step 1.
- [x] **Step 3 — Hiện trong "Tối nay".** (xong 11/12/2026; thêm so với kế hoạch: bộ e2e `tools/e2e/bortle.mjs`, sửa 2 câu kiểm tra cũ của `regress` và `weather` vì hộp "Tối nay" có thêm mục; không cần sửa `style.css`) Mục "Bầu trời" (một dòng mức + tên, một dòng độ sao giới hạn, một câu quan sát, một dòng ghi chú ước lượng), nguồn trong hộp giới thiệu, `sw.js`, tài liệu.
  Verify: `npm test`; mở app thật bằng trình duyệt kiểm Hà Nội và một tọa độ tối (`?lat=..&lon=..`); chế độ đỏ; offline (ngắt mạng sau khi tải); màn hình nhỏ.
- [x] **Step 4 — Hoàn tất (CLAUDE.md mục 8).** Chạy toàn bộ test, tạo `docs/plans/bortle-testcases.md`, thêm Result Summary vào file này.

## UI Style (mục 7 CLAUDE.md)
`docs/ui-style.md` đã có, tôi chỉ thêm một mục ngắn và dùng lại các lớp có sẵn của hộp "Tối nay" (`h3` + `p`, màu nhãn, chữ ≥ 12px).
- Không biểu tượng/emoji, không thanh màu sặc sỡ. Mức Bortle là chữ ("Bortle 8"), không dùng màu để phân biệt mức (vì chế độ đỏ chỉ có một dải màu).
- Dòng ghi chú ước lượng dùng kiểu `cloud-meta` có sẵn (chữ nhỏ, màu nhãn).

## Quyết định đã chốt (11/12/2026)
1. **Giấy phép:** chỉ dùng cá nhân; `data/bortle.bin` được thêm vào `.gitignore`, không commit. Hệ quả: file chỉ có trên máy bạn; ai clone repo phải tự chạy `tools/build-bortle.py` với file atlas. Mô-đun tra cứu phải **chịu được việc thiếu file** (mục "Bầu trời" nói "chưa có dữ liệu ô nhiễm ánh sáng", app vẫn chạy bình thường), và `sw.js` không được hỏng khi thiếu file này.
2. **Ngưỡng Bortle:** hiện là "ước lượng" (ghi rõ trên màn hình), không cần hiện mag/arcsec².
3. **Kích thước:** ~3 MB, ô ~1,85 km.
4. **Ngoài vùng phủ:** atlas phủ mọi kinh độ, vĩ độ từ ~60°N đến 85°B (không có Nam Cực, vùng cực Bắc); ở đó hiện "chưa có dữ liệu cho vị trí này". **Cập nhật sau Step 1:** biển KHÔNG phải "không có dữ liệu": atlas ghi 0 ở biển nên biển ra lớp 1 hoặc cao hơn nếu gần bờ/giàn khoan (lớp 0 không xuất hiện ô nào).

## Result Summary (11/12/2026)

**Đã làm**
- Mục **"Bầu trời"** trong hộp "Tối nay": mức Bortle (1–9) tại vị trí đang dùng, tên mức, độ sao giới hạn bằng mắt thường, mức quan sát (rất tốt đến kém) kèm mô tả, và dòng ghi chú "ước lượng, dữ liệu 2015".
- Dữ liệu **cả thế giới** (vĩ độ 60°N đến 85°B), ô ~1,85 km, `data/bortle.bin` 2,18 MB, nướng bằng `tools/build-bortle.py` (chạy lại cho cùng mã băm). Tra hoàn toàn trên máy, không gửi vị trí đi đâu.
- File bin nằm trong `.gitignore` (giấy phép CC BY-NC và cấm phân phối lại); thiếu file thì app vẫn chạy và báo "chưa có dữ liệu"; `sw.js` không tiền cache file này.
- Nguồn và hai trích dẫn bắt buộc có trong hộp giới thiệu và `docs/data-sources.md`; quy tắc giao diện ở `docs/ui-style.md`.

**Kiểm tra đã chạy (thật)**
- `npm test`: 394 đạt, 0 lỗi. `node tools/e2e/run-all.mjs` (Chrome thật, 390px và 360px): regress, cards, milkyway, events, net, weather, satellites, bortle đều `ok`.
- Tự kiểm 13 địa điểm trong app thật (Hà Nội, Fansipan, Sa Pa, Sóc Sơn, Tokyo, New York, Sahara, Hawaii, Úc, biển, đường đổi ngày, 2 cực, đúng 90°B): kết quả khớp bảng mong đợi. Thử thiếu file (đổi tên tạm): một dòng "chưa có dữ liệu", không lỗi.

**Chưa làm / chưa kiểm chứng**
- Chưa thử trên điện thoại thật, chưa thử với GPS thật; chưa đo tương phản bằng công cụ (chỉ nhìn ảnh chụp và dùng lại biến màu có sẵn).
- Bảng quy đổi độ sáng sang Bortle (ngưỡng SQM) và các câu mô tả từng lớp chép theo hiểu biết, **chưa đối chiếu một nguồn cụ thể**; các nguồn khác nhau lệch vài phần mười mag. Vì vậy app ghi "ước lượng". Hà Nội (trung tâm) ra 7, có bảng khác sẽ cho 8.
- Dữ liệu năm 2015: các khu đô thị phát triển từ đó sẽ tối hơn thực tế.
- Không giữ bản `.tif` 3 GB trong dự án; muốn nướng lại phải tải lại từ trang GFZ.
- Hai lần chập chờn một lần duy nhất của e2e (`weather` ở 390px, `bortle` ở 390px) không tái hiện khi chạy lại nhiều lần; bộ `bortle` đã đổi sang chờ theo điều kiện. Nguyên nhân gốc của lần `weather` chưa xác định.

**Việc ngoài phạm vi, chỉ ghi nhận**
- Không đưa `data/bortle.bin` lên repo hoặc trang công khai nếu chưa xin phép Fabio Falchi (falchi@lightpollution.it).
- Dòng "cấp 4,6–5,0" có thể xuống dòng ở giữa khoảng số trên màn hình rất hẹp; đổi dấu gạch thành "đến" nếu bạn thấy phiền.
- Thư mục `tools/e2e` dùng Chrome thật nên không chạy được trong môi trường không có `google-chrome`.
