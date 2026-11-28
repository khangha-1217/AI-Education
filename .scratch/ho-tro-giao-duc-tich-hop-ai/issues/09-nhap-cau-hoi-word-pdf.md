# 09: Nhập câu hỏi từ Word và PDF

**What to build:** Giáo viên chuyển câu hỏi trong tệp nguồn thành các câu có thể tái sử dụng trong ngân hàng riêng. Luồng nhập dùng cơ chế tác vụ nền đã có.

**Blocked by:** [06 — Quản lý ngân hàng câu hỏi cá nhân](06-ngan-hang-cau-hoi-ca-nhan.md), [07 — Tạo dàn ý giáo án bằng AI](07-tao-dan-y-giao-an-ai.md)

**Status:** ready-for-agent

[Đặc tả kỹ thuật](../spec.md)

## Tiêu chí nghiệm thu

- [ ] Giáo viên tải DOCX hoặc PDF có lớp văn bản và xem trạng thái trích xuất sau khi tải lại trang. Trước khi tải, giao diện nhắc loại bỏ thông tin nhận dạng học sinh.
- [ ] Tệp không phù hợp về loại hoặc kích thước trả lỗi có thể xử lý. PDF scan hiển thị cách dán văn bản, và phần hình hoặc công thức được đánh dấu khi phát hiện cần bổ sung.
- [ ] Giáo viên xem, sửa và chọn câu trích xuất trước khi lưu. Chỉ các câu đã chọn và hợp lệ xuất hiện trong ngân hàng.
- [ ] Chủ sở hữu xem, tải và xóa tệp nguồn. Tải tệp riêng qua liên kết có thời hạn sau khi xác thực quyền. Tài khoản khác bị từ chối khi mở tệp hoặc theo dõi tác vụ.
- [ ] Lỗi hoặc thử lại giữ nội dung đã nhập. Xóa tệp trong lúc xử lý không làm tệp xuất hiện trở lại.
- [ ] Kiểm thử với DOCX, PDF có văn bản, PDF scan và tệp không hợp lệ qua luồng Việt/Anh.
