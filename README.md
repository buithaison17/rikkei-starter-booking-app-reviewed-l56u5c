# Starter Booking App — S13 Bài 13 (Review, Sửa Lỗi & Refactor)

Ứng dụng đặt phòng khách sạn viết bằng Node.js thuần (không cần `npm install` bên ngoài), kèm bộ unit test dùng `node:test`, báo cáo code review, nhật ký làm việc với AI và bằng chứng chạy lệnh.

## Cấu trúc thư mục

- `src/bookingService.js`: Nghiệp vụ đặt phòng (danh sách phòng, kiểm tra đầu vào, kiểm tra trùng lịch, tính giá & giảm giá dài ngày, tạo/hủy đơn).
- `src/server.js`: HTTP server phục vụ API (`/api/rooms`, `/api/bookings`, `/api/health`) và giao diện tĩnh `public/`.
- `public/`: Giao diện web đặt phòng (`index.html`, `styles.css`, `app.js`).
- `tests/booking.test.js`: 13 unit tests kiểm tra logic đặt phòng, trùng lịch, đầu vào sai và hủy đơn.
- `answers.md`: Biên bản review (>= 5 phát hiện), tái hiện lỗi, nguyên nhân & bản sửa lỗi, báo cáo refactor (số test trước/sau) và bảng thử đầu vào sai.
- `ai-log.md`: Nhật ký trao đổi và tự kiểm chứng kết quả với AI.
- `evidence/`: Kết quả chạy lệnh trước khi sửa, khi sửa xong, sau refactor và kiểm thử đường chính.

## Yêu cầu môi trường & Cách chạy

Yêu cầu: **Node.js >= 18**.

1. Chạy toàn bộ unit test:
   ```bash
   npm test
   ```
2. Khởi động ứng dụng web:
   ```bash
   npm start
   ```
   Sau đó mở trình duyệt tại `http://localhost:3000`.