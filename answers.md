# Báo Cáo Review, Sửa Lỗi và Refactor — S13 Bài 13

Dự án thực hành: `starter-booking-app` (Ứng dụng đặt phòng khách sạn bằng Node.js HTTP server + HTML/CSS/JS thuần + `node:test`).

---

## 1. Biên bản Code Review (Hội thoại mới)

**Cách thực hiện:** Mở một hội thoại AI mới hoàn toàn độc lập với hội thoại viết code trước đó, cung cấp mã nguồn `src/bookingService.js`, `src/server.js`, `public/app.js` và yêu cầu đóng vai Senior Reviewer tìm lỗi logic, bảo mật, độ tin cậy và chất lượng code (chỉ đọc và lập biên bản, chưa sửa ngay).

| STT | Mức độ | Vị trí | Mô tả phát hiện | Tác động thực tế | Trạng thái xử lý |
|---|---|---|---|---|---|
| 1 | **High** | `src/bookingService.js` (`isRoomAvailable`) | Kiểm tra trùng lịch chỉ xét `(checkIn >= b.checkIn && checkIn < b.checkOut) \|\| (checkOut > b.checkIn && checkOut <= b.checkOut)`, bỏ sót trường hợp đơn mới **bao trùm toàn bộ** đơn cũ (`checkIn <= b.checkIn && checkOut >= b.checkOut`). | Cho phép hai khách đặt trùng một phòng cùng ngày (double booking). | **Đã tái hiện & Đã sửa** |
| 2 | **Medium** | `src/bookingService.js` (`bookings` in-memory) | Toàn bộ danh sách đơn đặt phòng lưu trong mảng RAM (`this.bookings`), không ghi ra tệp hoặc cơ sở dữ liệu. | Khi khởi động lại server, mọi đơn mới tạo đều biến mất. | **Đã tái hiện** (Backlog phiên sau) |
| 3 | **Medium** | `src/server.js` (`DELETE /api/bookings/:id`) | Endpoint hủy đơn không kiểm tra xác thực hay quyền sở hữu; bất kỳ ai biết mã đơn (`BK-1001`) đều gọi `DELETE` hủy được đơn của người khác. | Rủi ro bị hủy đơn trái phép qua API. | **Đã tái hiện** (Backlog phiên sau) |
| 4 | **Medium** | `src/bookingService.js` (`createBooking`) | Hàm `createBooking` dài ~75 dòng, lồng `if/else` 5 cấp, trộn lẫn validate dữ liệu đầu vào, kiểm tra ngày lịch, tính tiền giảm giá và lưu bản ghi. | Khó đọc, khó bảo trì và dễ phát sinh lỗi khi sửa quy tắc giá. | **Đã refactor** |
| 5 | **Low** | `src/server.js` (`GET /api/bookings`) | Trả về toàn bộ danh sách đơn không có phân trang (`page`, `limit`) và chưa lọc bỏ thông tin nhạy cảm (`email`) khi hiển thị công khai. | Chậm khi dữ liệu lớn và lộ email khách đặt phòng trên giao diện chung. | Ghi nhận cải tiến |

---

## 2. Tự tái hiện các lỗi đã phát hiện (Tối thiểu 2 lỗi)

### Tái hiện Lỗi #1: Đặt trùng phòng khi khoảng ngày mới bao trùm đơn cũ (Double Booking)
- **Điều kiện sẵn có:** Phòng `R101` đã có đơn đặt từ `2026-06-10` đến `2026-06-12`.
- **Bước tái hiện:** Gửi `POST /api/bookings` cho cùng phòng `R101` với `checkIn: "2026-06-09"`, `checkOut: "2026-06-14"`.
- **Kết quả mong đợi:** Trả về lỗi `409 Conflict` (`ROOM_UNAVAILABLE`).
- **Kết quả thực tế trước khi sửa:** Trả về `201 Created` (`BK-1002`), tạo ra 2 đơn xác nhận trùng phòng `R101` trong các đêm `10/06` và `11/06`.
- **Bằng chứng:** `evidence/01-review-reproduction.txt`.

### Tái hiện Lỗi #2: Mất dữ liệu đơn mới khi khởi động lại server
- **Bước tái hiện:**
  1. Chạy `npm start`.
  2. Gửi `POST /api/bookings` tạo đơn `BK-1002` cho phòng `R201`, gọi `GET /api/bookings` thấy có 2 đơn.
  3. Nhấn `Ctrl+C` dừng server rồi chạy lại `npm start`.
  4. Gọi lại `GET /api/bookings`.
- **Kết quả mong đợi:** Đơn `BK-1002` vẫn còn.
- **Kết quả thực tế:** Chỉ còn đơn mẫu `BK-1001`, đơn `BK-1002` đã biến mất.

### Tái hiện Lỗi #3: Hủy đơn không cần xác thực quyền sở hữu
- **Bước tái hiện:** Gửi trực tiếp `curl -X DELETE http://localhost:3000/api/bookings/BK-1001` không kèm token hay email xác nhận.
- **Kết quả thực tế:** Server trả về `200 OK` và chuyển đơn `BK-1001` sang `cancelled`.

---

## 3. Quy trình sửa lỗi đã tái hiện (#1)

### Bước 1 — Viết test trượt trước khi sửa (Commit: `test: add failing test for wrapping date overlap`)
Thêm test case trong `tests/booking.test.js`:
```js
test('rejects booking that completely wraps an existing booking', () => {
  const service = new BookingService();
  service.createBooking({
    roomId: 'R101',
    guestName: 'Khách Cũ',
    email: 'old@example.com',
    checkIn: '2026-06-10',
    checkOut: '2026-06-12',
    guests: 1
  });

  assert.throws(
    () =>
      service.createBooking({
        roomId: 'R101',
        guestName: 'Khách Bao Trùm',
        email: 'wrap@example.com',
        checkIn: '2026-06-09',
        checkOut: '2026-06-14',
        guests: 1
      }),
    (err) => err instanceof BookingError && err.code === 'ROOM_UNAVAILABLE'
  );
});
```
- **Kết quả chạy `npm test` trước sửa:** 12 passed, **1 failed** (`rejects booking that completely wraps an existing booking` — `Missing expected exception`). Xem `evidence/02-failing-test-before-fix.txt`.

### Bước 2 — Nguyên nhân gốc rễ
Điều kiện kiểm tra cũ chỉ kiểm tra điểm đầu hoặc điểm cuối của đơn mới rơi vào trong đơn cũ:
```js
// Code cũ bị lỗi
(checkIn >= b.checkIn && checkIn < b.checkOut) ||
(checkOut > b.checkIn && checkOut <= b.checkOut)
```
Khi `checkIn = '2026-06-09'` (< `'2026-06-10'`) và `checkOut = '2026-06-14'` (> `'2026-06-12'`), cả hai vế đều cho kết quả `false`, bỏ lọt trường hợp khoảng mới bao trùm khoảng cũ.

### Bước 3 — Bản sửa (Commit: `fix: use standard interval overlap check in isRoomAvailable`)
Áp dụng công thức giao nhau của hai khoảng nửa mở `[startA, endA)` và `[startB, endB)`:
```js
function hasDateOverlap(startA, endA, startB, endB) {
  return startA < endB && endA > startB;
}
```
- **Kết quả chạy `npm test` sau sửa:** **13 passed, 0 failed**. Xem `evidence/03-test-after-fix.txt`.

---

## 4. Quy trình Refactor & Kiểm tra đường chính

### Đối tượng refactor
- **File & Hàm:** `createBooking` trong `src/bookingService.js` (Finding #4).
- **Lý do khó đọc trước refactor:** Một hàm dài ~75 dòng lồng nhiều nhánh `if/else` kiểm tra rỗng, kiểm tra định dạng ngày, tìm phòng, tính số đêm, tính giảm giá 10% từ 5 đêm và tạo object booking.

### Những thay đổi trong lần refactor (Commit: `refactor: extract validation and pricing helpers in bookingService`)
- Tách hàm thuần `isValidCalendarDate(dateStr)` kiểm tra ngày lịch thực tế (chặn ngày không tồn tại như `2026-02-30`).
- Tách hàm `validateBookingInput(payload, rooms)` sử dụng early return rõ ràng.
- Tách hàm `calculateNights(checkIn, checkOut)` và `calculateTotalPrice(pricePerNight, nights)`.
- Hàm `createBooking` chỉ còn ~25 dòng điều phối luồng chính: validate -> check phòng trống -> tính giá -> tạo bản ghi.
- **Tuân thủ quy tắc:** **Không chỉnh sửa bất kỳ dòng nào trong `tests/booking.test.js`**.

### Bảng so sánh số lượng test trước và sau refactor

| Thời điểm | Số lượng test | Passed | Failed | Sửa file test? | Bằng chứng |
|---|---:|---:|---:|---|---|
| Trước refactor (sau khi fix bug #1) | 13 | 13 | 0 | Không | `evidence/03-test-after-fix.txt` |
| Sau refactor | 13 | 13 | 0 | **Không** | `evidence/04-test-after-refactor.txt` |

### Bấm thử đường chính (Smoke test End-to-End sau refactor)
1. Khởi động server bằng `npm start`, truy cập `http://localhost:3000`.
2. Danh sách 4 phòng hiển thị đầy đủ giá và sức chứa tối đa.
3. Chọn phòng `R102 - Deluxe Double`, nhập tên khách, email, ngày `2026-07-01` → `2026-07-06` (5 đêm), thấy tạm tính giảm 10% còn `3.825.000 đ`.
4. Nhấn **Đặt phòng ngay** -> hiện thông báo thành công với mã `BK-1002`, bảng đơn cập nhật trạng thái `Đã xác nhận`.
5. Nhấn **Hủy đơn** trên dòng `BK-1002` -> trạng thái chuyển sang `Đã hủy`.
6. Xem chi tiết kết quả chạy CLI tương ứng tại `evidence/05-smoke-test-main-flow.txt`.

---

## 5. Bảng kiểm thử đầu vào sai (Thử tay & Kiểm tra biên)

| Nhóm đầu vào | Dữ liệu thử | Kết quả mong đợi | Kết quả thực tế sau hoàn thiện |
|---|---|---|---|
| Để trống | `guestName: "   "`, `email: ""` | Từ chối `400`, báo tên/email không được để trống | Đạt — Trả về `400`, thông báo rõ ràng |
| Sai định dạng | `email: "khach-sai"`, `checkIn: "10/06/2026"` | Từ chối `400`, yêu cầu đúng định dạng | Đạt — Trả về `400`, không tạo đơn |
| Ngày không tồn tại | `checkIn: "2026-02-30"`, `checkOut: "2026-03-02"` | Từ chối `400`, không tự nhảy sang `2026-03-02` | Đạt — `isValidCalendarDate` chặn chính xác |
| Chuỗi quá dài | `guestName` dài 101 ký tự (`"A".repeat(101)`) | Từ chối `400`, giới hạn tối đa 100 ký tự | Đạt — Trả về `400` |
| Logic ngày sai | `checkIn: "2026-10-10"`, `checkOut: "2026-10-10"` | Từ chối `400`, ngày trả phải sau ngày nhận | Đạt — Trả về `400` |
| Vượt sức chứa | Phòng `R101` (tối đa 1 khách), nhập `guests: 3` | Từ chối `400`, báo vượt sức chứa phòng | Đạt — Trả về `400` |

---

## 6. Kỷ luật Commit theo từng loại việc

Lịch sử commit tách riêng 3 bước (xem `evidence/06-git-commit-history.txt`):
1. `test: add failing test for wrapping date overlap` — chỉ sửa `tests/booking.test.js`.
2. `fix: use standard interval overlap check in isRoomAvailable` — chỉ sửa logic overlap trong `src/bookingService.js`.
3. `refactor: extract validation and pricing helpers in bookingService` — chỉ refactor `src/bookingService.js`, giữ nguyên `tests/booking.test.js`.