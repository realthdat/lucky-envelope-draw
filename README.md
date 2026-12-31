# Hái Lộc 3D

Chơi thử: https://realthdat.github.io/lucky-envelope-draw/

Bản mẫu bốc thăm Tết: chạm vào bao lì xì trên cây đào để mở lộc.
Đêm là cây đào, ngày là cây mai; nút góc phải đổi qua lại và máy nhớ lựa chọn.

```
npm install
npm run dev      # sửa code, trang tự tải lại
npm run build    # gộp tất cả vào dist/index.html
```

| File | Nội dung |
| --- | --- |
| `src/main.js` | Khung nhìn, luồng hái lộc. Số bao: `TOTAL`, mệnh giá: `MONEY` |
| `src/scene.js` | Trời, mặt trăng, mặt trời, cây đào và cây mai, pháo hoa |
| `src/backdrop.js` | Núi và ngôi đình |
| `src/meadow.js` | Đồng cỏ, đom đóm |
| `src/emblem.js` | Biểu tượng 2027 đầu dê, vẽ bằng nét cọ |
| `src/goats.js` | Đàn dê: tạo hình, xương, cử động, ngủ ban đêm (vị trí từng con: `HERD`) |
| `src/family.js` | Gia đình: ban ngày đi chúc Tết rồi ngồi vào bàn (lời thoại: `LINES`, `CHAT`, chỗ đứng: `PLACES`, chỗ đặt quà và đường đi: `ROUTES`), ban đêm quây quần bên bếp (chỗ ngồi: `SEATS`) |
| `src/hearth.js` | Bếp lửa, nồi bánh chưng, mẹt bánh, khói và tàn lửa |
| `src/table.js` | Bộ bàn ghế sáu người, trà, mứt, dưa hấu (vị trí ghế: `CHAIRS`) |
| `src/shapes.js` | Các hàm nặn khối dùng chung cho người và bếp |
| `src/decor.js` | Đồ trang trí: liễn, đèn nháy, pháo, đồng xu, hạc giấy, bánh chưng |
| `src/lixi.js` | Bao lì xì và thẻ lộc |
| `src/assets/drum.webp` | Trống đồng sau số tiền |
| `src/sfx.js` | Âm thanh tổng hợp |
| `src/wishes.js` | Câu chúc |
| `src/assets/Smooch-Regular.ttf` | Font tựa đề Hái Lộc |
| `src/assets/floraphonic-you-win-sequence-3.mp3` | Nhạc khi mở trúng giải lớn nhất |
| `src/assets/UTM-ThuPhap.ttf` | Font dòng chúc mừng năm mới, không có chữ số |

Font Charm, Be Vietnam Pro và Smooch (`src/assets/Smooch-OFL.txt`): giấy phép SIL Open Font License 1.1.
UTM ThuPhap: file font ghi "Free for everyone" (tác giả Michael Dinh Kien).

Trên màn hình cảm ứng, hai nút góc phải được ẩn: chạm liền 2 lần vào chỗ trống để đổi ngày đêm, 3 lần để bật tắt âm thanh.

Giải lớn nhất có cảnh dê vàng riêng. Để xem ngay khi chạy `npm run dev`, thêm `#giai-lon` vào cuối địa chỉ trang rồi hái bao đầu tiên.

## Giấy phép / License

**Tiếng Việt.** Mã nguồn được chia sẻ như một món quà đầu xuân: bạn cứ tự nhiên xem, học hỏi và chỉnh sửa cho mục đích cá nhân, chỉ cần giữ nguyên thông báo bản quyền và ghi nhận tác giả gốc. Nghiêm cấm sử dụng cho mục đích thương mại dưới mọi hình thức khi chưa được tác giả đồng ý bằng văn bản. Để xin phép, vui lòng liên hệ: thanhxdat@gmail.com.

**English.** This source code is shared as a New Year's gift: feel free to explore it, learn from it and modify it for personal purposes, as long as you keep the copyright notice and credit the original author. Commercial use in any form is strictly prohibited without the author's prior written consent. For permission, please contact: thanhxdat@gmail.com.

Toàn văn / Full text: [LICENSE](LICENSE). Copyright (c) 2026 DatDev.
Phông chữ, âm nhạc, hình ảnh và thư viện của bên thứ ba tuân theo giấy phép riêng. / Third-party fonts, music, images and libraries keep their own licenses.
