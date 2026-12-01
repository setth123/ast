# Nguồn dữ liệu và giấy phép

| Dữ liệu | Nguồn | Giấy phép |
|---|---|---|
| Catalog sao (`data/stars.json`) | HYG Database v4.1, https://github.com/astronexus/HYG-Database | CC BY-SA 4.0 |
| Đường nối và tên chòm sao (`data/constellations.json`) | d3-celestial, https://github.com/ofrohn/d3-celestial | BSD-3-Clause |
| 110 vật thể Messier (`data/messier.json`) | d3-celestial (`data/messier.json`), cùng kho trên | BSD-3-Clause (xem lưu ý) |

- Sao lọc theo độ sáng thị giác `mag <= 6.0` (5.070 sao), loại Mặt Trời. RA
  đổi từ giờ sang độ. Tọa độ theo kỷ nguyên J2000.
- Dữ liệu được tạo bằng `node tools/build-data.mjs <thư mục nguồn>`; thư mục
  nguồn chứa `hygdata_v41.csv`, `constellations.json`,
  `constellations.lines.json`, `messier.json` tải từ hai kho trên.
- Dùng cá nhân thì không vướng. Nếu công khai (ví dụ GitHub Pages), ghi nguồn
  như bảng này ngay trong app (sẽ thêm ở Step 8). CC BY-SA yêu cầu giữ cùng
  giấy phép cho dữ liệu phái sinh (`data/stars.json`).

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
