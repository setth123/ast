# Nguồn dữ liệu và giấy phép

| Dữ liệu | Nguồn | Giấy phép |
|---|---|---|
| Catalog sao (`data/stars.json`) | HYG Database v4.1, https://github.com/astronexus/HYG-Database | CC BY-SA 4.0 |
| Đường nối và tên chòm sao (`data/constellations.json`) | d3-celestial, https://github.com/ofrohn/d3-celestial | BSD-3-Clause |
| Thông tin sao cho thẻ (`data/starinfo.json`): khoảng cách, quang phổ, độ trưng, chòm sao, ký hiệu | cùng HYG Database v4.1 | CC BY-SA 4.0 |
| Dải Ngân Hà (`data/milkyway.bin`): ảnh 720×360 nướng từ 5 đường viền của d3-celestial (`data/milkyway.json`) | d3-celestial | BSD-3-Clause (xem lưu ý) |
| Mưa sao băng (`data/meteors.json`): 19 mưa, hoạt động, đỉnh theo kinh độ Mặt Trời J2000, điểm phóng, tốc độ, ZHR | IMO 2026 Meteor Shower Calendar, bảng 5 (Working List of Visual Meteor Showers), https://www.imo.net/files/meteor-shower/cal2026.pdf | © International Meteor Organization; chỉ lấy các con số (dữ kiện), không chép lời văn. Ghi nguồn trong tài liệu và app |
| Dự báo mây (tải khi bật công tắc "Dự báo mây"): mây tổng, thấp, trung, cao, xác suất mưa theo giờ | Open-Meteo, https://open-meteo.com (API `v1/forecast`) | CC BY 4.0, miễn phí **chỉ cho phi thương mại** (dưới 10.000 lần gọi mỗi ngày). Ghi công trong app (mục Mây và hộp thoại giới thiệu) |
| Quỹ đạo vệ tinh ISS, Tiangong, Hubble (app tải khi mở, một yêu cầu `GROUP=visual&FORMAT=JSON` khoảng 65 KB không kèm vị trí; chỉ giữ 3 bản ghi, khoảng 1,3 KB, trong `localStorage`; dùng lại 12 giờ, không bao giờ tải thường hơn 2 giờ một lần): yếu tố quỹ đạo dạng JSON (OMM) và TLE | CelesTrak, https://celestrak.org (`NORAD/elements/gp.php`) | Dữ liệu NORAD công bố, miễn phí; CelesTrak chỉ cập nhật 2 giờ một lần và chặn tạm thời nếu tải thường hơn |
| Đối chiếu lần bay qua và độ sáng (`test/fixtures/heavens-above-hanoi-2026-12-03.json`): bảng 29 lần ISS, Tiangong, Hubble bay qua Hà Nội 3 đến 12/12/2026 (giờ UTC, độ cao, hướng, độ sáng) | Heavens-Above, https://www.heavens-above.com (trang `PassSummary.aspx`, tọa độ 21,03°B 105,85°Đ) | Chỉ chép các con số (dữ kiện) của 3 bảng công khai, một lần, để làm dữ liệu thử; app không gọi Heavens-Above. Dùng để kiểm chứng và hiệu chuẩn độ sáng chuẩn của ba vệ tinh |
| Kiểm chứng SGP4 (`test/fixtures/vallado/`): 33 bộ yếu tố và kết quả mẫu | Vallado, Crawford, Hujsak, Kelso, "Revisiting Spacetrack Report #3", AIAA 2006-6753, gói mã và dữ liệu tại celestrak.org/publications/AIAA/2006-6753/ | Gói không kèm văn bản giấy phép; Vallado phát hành mã để dùng và tham khảo. Chỉ dữ liệu thử được chép vào repo; `src/sat/sgp4.js` là bản viết lại cho app theo phương pháp đã công bố (Hoots và Roehrich, Spacetrack Report No. 3, 1980). Cần xem lại nếu app công khai |
| Ô nhiễm ánh sáng (`data/bortle.bin`, **không nằm trong repo**, xem `.gitignore`): lớp Bortle 1–9 cho từng ô khoảng 1,85 km trên cả thế giới (vĩ độ 85°B đến 60°N), 2,18 MB | World Atlas of Artificial Night Sky Brightness 2015, Falchi, Cinzano, Duriscoe, Kyba, Elvidge, Baugh, Portnov, Rybnikova, Furgoni (2016), Science Advances 2(6):e1600377, doi 10.1126/sciadv.1600377; dữ liệu: GFZ Data Services, doi 10.5880/GFZ.1.4.2016.001 | CC BY-NC 4.0, và `README.txt` của bộ dữ liệu ghi "further distribution of these files and commercial use are both generally prohibited": **chỉ dùng cá nhân, không đưa `data/bortle.bin` lên repo hay trang công khai** nếu chưa xin phép Fabio Falchi (falchi@lightpollution.it). Bắt buộc trích dẫn cả hai nguồn (đã ghi trong hộp thoại giới thiệu) |
| 110 vật thể Messier (`data/messier.json`) | d3-celestial (`data/messier.json`), cùng kho trên | BSD-3-Clause (xem lưu ý) |

- Sao lọc theo độ sáng thị giác `mag <= 6.0` (5.070 sao), loại Mặt Trời. RA
  đổi từ giờ sang độ. Tọa độ theo kỷ nguyên J2000.
- `data/starinfo.json` cùng thứ tự với `stars.json` (cột: `dist` pc hoặc null, `spect`, `lum` theo Mặt Trời, `con`, `designation`); HYG ghi 100000 pc cho "không biết" nên đổi thành null (105 sao). Chỉ tải khi mở thẻ sao đầu tiên. `messier.json` có thêm `dim` (kích thước, phút cung).
- `data/milkyway.bin` tạo bằng `python3 tools/build-milkyway.py <milkyway.json> data/milkyway.bin` (cần numpy và Pillow): mỗi ô 0,5° theo tọa độ xích đạo, 1 byte độ sáng, nén zlib (khoảng 32 KB). Đường viền gốc của d3-celestial không ghi rõ nguồn gốc; rủi ro thấp cho dùng cá nhân, cần xem lại nếu công khai.
- `data/meteors.json` tạo bằng `python3 tools/build-meteors.py <cal2026.txt> data/meteors.json` (cal2026.txt là PDF chạy qua `pdftotext -layout`). Giữ mưa có ZHR số ≥ 5, bỏ mưa ban ngày (Daytime Arietids, Daytime Sextantids), Puppid-Velids (ngày chỉ là mốc tham chiếu), mưa ZHR "Var" và dòng Antihelion. Đỉnh lưu theo kinh độ Mặt Trời (J2000), nên đúng mọi năm; app cộng bù tiến động (0,36° năm 2026) và tìm lúc Mặt Trời đạt kinh độ đó. IMO chỉ biết đỉnh chính xác cỡ 0,5 đến 1° kinh độ (khoảng một ngày), nên UI ghi ngày chứ không ghi giờ.
- **Dự báo mây** là dữ liệu duy nhất app lấy từ ngoài **kèm vị trí của bạn**: chỉ khi công tắc "Dự báo mây" bật (mặc định tắt), tọa độ làm tròn tới 0,1° (khoảng 11 km), không cookie, không referrer, không header riêng; Open-Meteo ghi địa chỉ IP vì lý do kỹ thuật. Kết quả lưu trong `localStorage` của máy (khóa `cf:weather:<vĩ độ>,<kinh độ làm tròn>`), service worker không lưu gì của trang khác. Giấy phép dữ liệu CC BY 4.0 (github.com/open-meteo/open-meteo: "give appropriate credit, provide a link to the license, and indicate whether changes were made"): app ghi tên và giấy phép, hộp thoại giới thiệu có đường dẫn tới giấy phép, và mục Mây ghi "đã tính trung bình theo đêm". Nếu app công khai hoặc có quảng cáo thì phải chuyển sang gói thương mại.
- `data/bortle.bin` tạo bằng `python3 tools/build-bortle.py <World_Atlas_2015.tif>` (cần numpy; `World_Atlas_2015.zip` tải từ trang doi trên, giải nén ra file `.tif` 3 GB): gộp mỗi 2 × 2 ô gốc (~1 km), lấy trung bình độ sáng nhân tạo, cộng nền tự nhiên 0,171168 mcd/m² (22,00 mag/arcsec²), đổi sang mag/arcsec² rồi sang lớp Bortle theo ngưỡng 21,99 / 21,89 / 21,69 / 20,49 / 19,50 / 18,94 / 18,38 / 17,80. **Đây là bảng quy đổi SQM sang Bortle chép theo trí nhớ, các nguồn khác nhau lệch vài phần mười mag, nên app ghi "ước lượng".** Mỗi dải 128 hàng nén riêng để trình duyệt chỉ giải nén một dải; chạy lại cho cùng kết quả. Dữ liệu năm 2015. Biển có giá trị 0 trong atlas nên ra lớp 1 hoặc cao hơn gần bờ; chỉ ngoài lưới (dưới 60°N hoặc trên 85°B) mới "chưa có dữ liệu". Tra hoàn toàn trên máy, không gửi vị trí đi đâu. Thiếu file thì mục "Bầu trời" nói chưa có dữ liệu và app vẫn chạy; `sw.js` không tiền cache file này (thiếu file sẽ làm cài service worker hỏng) mà chỉ cache khi đã tải được một lần.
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
