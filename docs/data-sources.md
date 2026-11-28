# Nguồn dữ liệu và giấy phép

| Dữ liệu | Nguồn | Giấy phép |
|---|---|---|
| Catalog sao (`data/stars.json`) | HYG Database v4.1, https://github.com/astronexus/HYG-Database | CC BY-SA 4.0 |
| Đường nối và tên chòm sao (`data/constellations.json`) | d3-celestial, https://github.com/ofrohn/d3-celestial | BSD-3-Clause |

- Sao lọc theo độ sáng thị giác `mag <= 6.0` (5.070 sao), loại Mặt Trời. RA
  đổi từ giờ sang độ. Tọa độ theo kỷ nguyên J2000.
- Dữ liệu được tạo bằng `node tools/build-data.mjs <thư mục nguồn>`; thư mục
  nguồn chứa `hygdata_v41.csv`, `constellations.json`,
  `constellations.lines.json` tải từ hai kho trên.
- Dùng cá nhân thì không vướng. Nếu công khai (ví dụ GitHub Pages), ghi nguồn
  như bảng này ngay trong app (sẽ thêm ở Step 8). CC BY-SA yêu cầu giữ cùng
  giấy phép cho dữ liệu phái sinh (`data/stars.json`).

## Thuật toán

| Nội dung | Nguồn |
|---|---|
| Vị trí Mặt Trời, Mặt Trăng, 5 hành tinh (`src/astro/planets.js`) | Paul Schlyter, "How to compute planetary positions", stjarnhimlen.se/comp/ppcomp.html |
| Số liệu đối chiếu trong `test/planets.test.js` | NASA/JPL Horizons, ssd.jpl.nasa.gov/api/horizons.api (dữ liệu công cộng) |
