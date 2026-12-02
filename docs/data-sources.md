# Nguồn dữ liệu và giấy phép

| Dữ liệu | Nguồn | Giấy phép |
|---|---|---|
| Catalog sao (`data/stars.json`) | HYG Database v4.1, https://github.com/astronexus/HYG-Database | CC BY-SA 4.0 |
| Đường nối và tên chòm sao (`data/constellations.json`) | d3-celestial, https://github.com/ofrohn/d3-celestial | BSD-3-Clause |
| Thông tin sao cho thẻ (`data/starinfo.json`): khoảng cách, quang phổ, độ trưng, chòm sao, ký hiệu | cùng HYG Database v4.1 | CC BY-SA 4.0 |
| Dải Ngân Hà (`data/milkyway.bin`): ảnh 720×360 nướng từ 5 đường viền của d3-celestial (`data/milkyway.json`) | d3-celestial | BSD-3-Clause (xem lưu ý) |
| Mưa sao băng (`data/meteors.json`): 19 mưa, hoạt động, đỉnh theo kinh độ Mặt Trời J2000, điểm phóng, tốc độ, ZHR | IMO 2026 Meteor Shower Calendar, bảng 5 (Working List of Visual Meteor Showers), https://www.imo.net/files/meteor-shower/cal2026.pdf | © International Meteor Organization; chỉ lấy các con số (dữ kiện), không chép lời văn. Ghi nguồn trong tài liệu và app |
| 110 vật thể Messier (`data/messier.json`) | d3-celestial (`data/messier.json`), cùng kho trên | BSD-3-Clause (xem lưu ý) |

- Sao lọc theo độ sáng thị giác `mag <= 6.0` (5.070 sao), loại Mặt Trời. RA
  đổi từ giờ sang độ. Tọa độ theo kỷ nguyên J2000.
- `data/starinfo.json` cùng thứ tự với `stars.json` (cột: `dist` pc hoặc null, `spect`, `lum` theo Mặt Trời, `con`, `designation`); HYG ghi 100000 pc cho "không biết" nên đổi thành null (105 sao). Chỉ tải khi mở thẻ sao đầu tiên. `messier.json` có thêm `dim` (kích thước, phút cung).
- `data/milkyway.bin` tạo bằng `python3 tools/build-milkyway.py <milkyway.json> data/milkyway.bin` (cần numpy và Pillow): mỗi ô 0,5° theo tọa độ xích đạo, 1 byte độ sáng, nén zlib (khoảng 32 KB). Đường viền gốc của d3-celestial không ghi rõ nguồn gốc; rủi ro thấp cho dùng cá nhân, cần xem lại nếu công khai.
- `data/meteors.json` tạo bằng `python3 tools/build-meteors.py <cal2026.txt> data/meteors.json` (cal2026.txt là PDF chạy qua `pdftotext -layout`). Giữ mưa có ZHR số ≥ 5, bỏ mưa ban ngày (Daytime Arietids, Daytime Sextantids), Puppid-Velids (ngày chỉ là mốc tham chiếu), mưa ZHR "Var" và dòng Antihelion. Đỉnh lưu theo kinh độ Mặt Trời (J2000), nên đúng mọi năm; app cộng bù tiến động (0,36° năm 2026) và tìm lúc Mặt Trời đạt kinh độ đó. IMO chỉ biết đỉnh chính xác cỡ 0,5 đến 1° kinh độ (khoảng một ngày), nên UI ghi ngày chứ không ghi giờ.
- Dữ liệu được tạo bằng `node tools/build-data.mjs <thư mục nguồn>`; thư mục
  nguồn chứa `hygdata_v41.csv`, `constellations.json`,
  `constellations.lines.json`, `messier.json` tải từ hai kho trên.
- Dùng cá nhân thì không vướng. Nếu công khai (ví dụ GitHub Pages), ghi nguồn
  như bảng này ngay trong app (sẽ thêm ở Step 8). CC BY-SA yêu cầu giữ cùng
  giấy phép cho dữ liệu phái sinh (`data/stars.json`, `data/starinfo.json`).

## Thuật toán

| Nội dung | Nguồn |
|---|---|
| Vị trí Mặt Trời, Mặt Trăng, 5 hành tinh (`src/astro/planets.js`) | Paul Schlyter, "How to compute planetary positions", stjarnhimlen.se/comp/ppcomp.html |
| Số liệu đối chiếu trong `test/planets.test.js` và `test/events.test.js` (vị trí, độ cao tại giờ mọc/lặn) | NASA/JPL Horizons, ssd.jpl.nasa.gov/api/horizons.api (dữ liệu công cộng) |
| Tóm tắt đêm (`src/astro/night.js`): hoàng hôn, khoảng tối, khoảng không Trăng, pha Mặt Trăng, hành tinh nhìn được | Tự cài trên `events.js`. Hướng tăng/giảm và độ sáng Mặt Trăng, độ cao Mặt Trời tại các mốc hoàng hôn được đối chiếu với NASA/JPL Horizons trong `test/night.test.js` |
| Giờ mọc/lặn/lên cao nhất (`src/astro/events.js`) | Tự cài: quét độ cao, tìm cực trị, chia đôi nghiệm. Ngưỡng chuẩn: Mặt Trời, Mặt Trăng −0,8333°; sao, hành tinh −0,5667° (có khúc xạ). Sao cố định đối chiếu với nghiệm giải tích cos H = (sin h0 − sin φ sin δ)/(cos φ cos δ) |

## Lưu ý về dữ liệu Messier

- `data/messier.json` có 110 vật thể: id (M1…M110), ký hiệu NGC/IC, tên thường gọi
  (nếu có), loại, độ sáng, RA/Dec (độ, J2000). Dấu nháy kiểu chữ (´ ’) trong tên được đổi
  sang dấu nháy ASCII để tìm kiếm khớp được.
- Giấy phép: kho d3-celestial là BSD-3-Clause. README của kho không nói rõ nguồn gốc/giấy
  phép của catalog gốc mà file Messier lấy dữ liệu (chưa xác minh). Vị trí thiên văn là dữ
  kiện, nên dùng cá nhân thì rủi ro thấp. Nếu công khai rộng rãi, nên kiểm tra thêm.
- Chỉ 27/110 vật thể có độ sáng ≤ 6,0 (nhìn được bằng mắt thường ở nơi tối).
