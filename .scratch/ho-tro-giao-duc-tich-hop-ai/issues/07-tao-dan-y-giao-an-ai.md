# 07: Tạo dàn ý giáo án bằng AI

**What to build:** Giáo viên nhận dàn ý có thể biên tập từ thông tin bài dạy, tiếp tục làm việc trong lúc chờ và mở lại từ lịch sử. Luồng này đưa hàng đợi Supabase và tiến trình nền Node.js vào sử dụng lần đầu cho tác vụ giáo viên.

**Blocked by:** [02 — Đăng ký email và mở workspace](02-dang-ky-email-va-workspace.md)

**Status:** ready-for-agent

[Đặc tả kỹ thuật](../spec.md)

**Điều kiện tiên quyết UI:** Hoàn tất `ui-redesign` 01–13 trước khi triển khai UI của ticket này.

**Yêu cầu giao diện:** [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) là nguồn chuẩn trực quan. Tái dùng token trong `app/design-tokens.css`, nhất là `--color-ai`, `--color-ai-bg`, `--ai-label-fg`/`--ai-label-bg` và `--notice-*`; action từ `app/ui/actions.module.css`, `control`/`Select` từ `app/ui/form-controls.module.css`/`app/ui/select.tsx`, `panel`/`aiLabel` từ `app/ui/surfaces.module.css`, `notice` từ `app/ui/notices.module.css`. Không tạo button/form/notice hoặc màu theme riêng cho AI.

## Tiêu chí nghiệm thu

- [ ] Giáo viên nhập môn, lớp, chủ đề, số tiết và mục tiêu, thấy mẫu kèm nguồn và phiên bản, rồi yêu cầu dàn ý. Ngôn ngữ đầu ra mặc định theo giao diện và có thể đổi riêng.
- [ ] Tác vụ đã nhận có mã để tiếp tục theo dõi sau khi tải lại trang. Giáo viên thấy trạng thái chờ, đang chạy, thành công hoặc lỗi và có thể thử lại lỗi tạm thời.
- [ ] Máy chủ kiểm tra quyền, hạn mức và cấu trúc kết quả trước khi lưu. Prompt và cấu trúc đầu ra có phiên bản. Khóa AI được giữ ở máy chủ. Nhật ký xử lý chỉ ghi trạng thái và mã lỗi.
- [ ] Yêu cầu cùng mã và cùng đầu vào chỉ cho một kết quả và một lượt tính hạn mức thành công, kể cả khi hai yêu cầu hoặc hai tiến trình xử lý đồng thời. Cùng mã với đầu vào khác báo xung đột. Lỗi giải phóng phần hạn mức đã giữ và bảo toàn phần đã nhập.
- [ ] Giáo viên chỉnh, tự lưu, mở lại và xóa dàn ý. Nếu lưu xung đột, phần vừa nhập được giữ để đối chiếu. Kết quả đến muộn giữ nguyên nội dung đã sửa và không khôi phục bản nháp đã xóa.
- [ ] Tài khoản khác bị từ chối khi đọc bản nháp hoặc trạng thái tác vụ. Kiểm thử lỗi và gửi lại dùng đầu ra AI cố định ở ranh giới nhà cung cấp.
- [ ] Luồng dàn ý chạy bằng cả hai ngôn ngữ ở 360, 390 và 1280 px. Đổi giao diện giữ nguyên dữ liệu đang nhập.
- **Kiểm tra UI:** Editor, ngữ cảnh AI và các mốc tác vụ dùng token/primitive chung; responsive Việt/Anh, không có giá trị theme hardcode và phù hợp Master.
