# AI Collaboration Log (`ai-log.md`)

- **Bài tập:** S13 Bài 13 - Review, sửa và dọn dự án của bạn
- **Dự án:** `starter-booking-app`
- **Công cụ AI sử dụng:** Trợ lý AI lập trình (mở hội thoại mới riêng cho pha Review)

---

## 1. Nhật ký các lượt làm việc với AI

| Lượt | Mục tiêu | Prompt chính đã gửi cho AI | Kết quả AI trả về | Tự kiểm tra & chỉnh sửa của người học |
|---|---|---|---|---|
| 1 (Hội thoại mới) | Code review toàn bộ dự án | *"Đóng vai Senior Code Reviewer. Hãy đọc kỹ `src/bookingService.js`, `src/server.js`, `public/app.js`. Chỉ lập biên bản ít nhất 5 phát hiện (lỗi logic, edge case, bảo mật, code smell), không tự ý sửa code ngay."* | AI chỉ ra 5 vấn đề: lỗi overlap bao trùm, lưu RAM mất dữ liệu khi restart, thiếu auth ở `DELETE`, hàm `createBooking` quá dài lồng nhiều `if/else`, và thiếu phân trang ở `GET /api/bookings`. | Tự chạy lại ứng dụng và gọi API `POST /api/bookings` để tái hiện trực tiếp lỗi #1, #2, #3; xác nhận 5 phát hiện đều đúng với mã nguồn hiện tại. |
| 2 | Viết test trượt cho lỗi #1 | *"Hãy viết thêm một unit test bằng `node:test` trong `tests/booking.test.js` tái hiện đúng lỗi đặt trùng phòng bao trùm mà chưa sửa `src/bookingService.js`."* | AI cung cấp test case `rejects booking that completely wraps an existing booking`. | Chạy `npm test` kiểm chứng test trượt đúng như kỳ vọng (12 pass, 1 fail). Commit riêng thành 1 commit `test:...`. |
| 3 | Tìm nguyên nhân & sửa lỗi #1 | *"Giải thích nguyên nhân lỗi overlap và đề xuất bản sửa tối giản chỉ cho lỗi này trong `isRoomAvailable`."* | AI đề xuất dùng công thức `startA < endB && endA > startB` trong hàm `hasDateOverlap`. | Đọc lại các trường hợp biên (trả và nhận cùng ngày, trùng một phần, bao trùm, trùng khít). Chạy `npm test` đạt 13/13 pass. Commit riêng `fix:...`. |
| 4 | Refactor `createBooking` | *"Refactor hàm `createBooking` trong `src/bookingService.js` bằng cách tách validate đầu vào, kiểm tra ngày lịch và tính giá thành các hàm nhỏ dễ đọc. Tuyệt đối không sửa `tests/booking.test.js`."* | AI tách thành `isValidCalendarDate`, `validateBookingInput`, `calculateNights`, `calculateTotalPrice`. | Kiểm tra `git diff tests/booking.test.js` rỗng (không đụng file test), chạy `npm test` vẫn đạt 13/13 pass, chạy `npm start` bấm thử luồng chính trên trình duyệt. Commit riêng `refactor:...`. |

---

## 2. Xác minh độc lập & Quyết định của người học

- **Đã tự tay kiểm chứng:**
  - Tái hiện thủ công lỗi đặt trùng phòng bao trùm qua HTTP request trước khi sửa.
  - Kiểm chứng test fail trước khi sửa (`evidence/02-failing-test-before-fix.txt`) và pass sau khi sửa (`evidence/03-test-after-fix.txt`).
  - Thử tay bộ đầu vào sai (rỗng, sai định dạng email, ngày `2026-02-30`, tên 101 ký tự, check-out <= check-in, quá số khách).
  - Bấm thử đường chính qua server thật trên `http://localhost:3000`.
- **Những gì giữ lại ở backlog (không sửa gộp):** Lỗi #2 (lưu DB thay RAM), #3 (xác thực quyền hủy đơn) và #5 (phân trang) được ghi nhận trong biên bản để xử lý ở vòng phát triển tiếp theo, giữ phạm vi bài này tập trung đúng 1 lỗi sửa + 1 phần refactor.
- **Bảo mật:** Không đưa `.env`, khóa API hay `node_modules` vào repository.