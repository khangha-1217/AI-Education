# 06: Quản lý ngân hàng câu hỏi cá nhân

**What to build:** Giáo viên tự xây dựng ngân hàng câu hỏi của workspace và tái sử dụng nội dung khi tạo đề.

**Blocked by:** [02 — Đăng ký email và mở workspace](02-dang-ky-email-va-workspace.md)

**Status:** ready-for-human

[Đặc tả kỹ thuật](../spec.md)

## Tiêu chí nghiệm thu

- [x] Giáo viên tạo, xem, sửa và xóa câu hỏi trong ngân hàng riêng. Sau khi tải lại trang, câu đã lưu mở được để tiếp tục biên tập.
- [x] Mỗi câu có chủ đề, một dạng trắc nghiệm hoặc tự luận và một trong bốn mức nhận biết, thông hiểu, vận dụng, vận dụng cao.
- [x] Câu trắc nghiệm có các phương án và đáp án hợp lệ. Câu tự luận có hướng dẫn chấm. Dữ liệu thiếu hoặc sai hiển thị lỗi có thể sửa.
- [x] Giáo viên khác và khách bị từ chối khi đọc, sửa hoặc xóa câu của chủ sở hữu.
- [x] Kiểm thử trình duyệt cho phép quản lý câu hỏi bằng giao diện Việt/Anh trên PC và điện thoại.

## Comments

- 2026-12-03: Đã viết migration 003, giao diện và Server Actions cho ngân hàng câu hỏi. Kiểm thử PGlite xác nhận ràng buộc đáp án và RLS với hai giáo viên cùng khách; kiểm thử parser xác nhận dữ liệu trắc nghiệm/tự luận. Build và TypeScript đạt. Chưa áp dụng migration 003 trên Supabase thật nên chưa thể nghiệm thu luồng trình duyệt sau đăng nhập; cần người có quyền dự án chạy migration theo `supabase/README.md`.
- Rà soát đặc tả phát hiện biểu mẫu chưa giữ nội dung khi Server Action trả lỗi. Đã chuyển các ô nhập sang trạng thái do React quản lý để giữ bản nháp; vẫn cần thử trực tiếp sau khi migration được áp dụng.
- Sau khi migration 003 được áp dụng, đã xác nhận Supabase từ chối khách đọc `question_bank` với mã `42501`. Kiểm thử Chrome bằng tài khoản giáo viên thật: tạo và sửa câu trắc nghiệm, tải lại để thấy dữ liệu đã lưu, chuyển Việt/Anh, tạo và xóa câu tự luận, xóa câu trắc nghiệm. Các câu thử nghiệm đã được xóa; danh sách trở về trạng thái trống. Ở 360, 390 và 1280 px không có cuộn ngang.
- Kiểm thử lỗi đáp án phát hiện React đặt lại ô chọn về A sau Server Action dù nội dung chữ còn nguyên. Đã chặn reset của biểu mẫu; thử lại xác nhận đáp án và nội dung vẫn giữ nguyên khi máy chủ báo lỗi.
