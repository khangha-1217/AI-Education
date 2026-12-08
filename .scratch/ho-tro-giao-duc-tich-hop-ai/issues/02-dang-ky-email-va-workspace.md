# 02: Đăng ký email và mở workspace

**What to build:** Giáo viên đăng ký bằng email, xác minh, điền hồ sơ ngắn rồi vào workspace cá nhân. Workspace là điểm vào cho các luồng tài liệu, lịch sử và công cụ được triển khai trong các ticket sau.

**Blocked by:** [01 — Trang giới thiệu song ngữ](01-trang-gioi-thieu-song-ngu.md)

**Status:** resolved

[Đặc tả kỹ thuật](../spec.md)

**Điều kiện tiên quyết UI:** Hoàn tất `ui-redesign` 01–13 trước khi triển khai UI của ticket này.

**Yêu cầu giao diện:** [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) và [Workspace override](../../../design-system/ho-tro-giao-duc-tich-hop-ai/pages/workspace.md) là nguồn chuẩn trực quan. Tái dùng token trong `app/design-tokens.css`; `primary`/`secondary`/`navLink` từ `app/ui/actions.module.css`, `control`/`checkbox` và `Select` từ `app/ui/form-controls.module.css`/`app/ui/select.tsx`, `panel` từ `app/ui/surfaces.module.css`, `notice` từ `app/ui/notices.module.css`. Không thêm màu theme cứng, button/form/notice tự tạo kiểu hoặc bố cục trái Master.

## Tiêu chí nghiệm thu

- [x] Luồng đăng ký, xác minh email, đăng nhập và thoát tài khoản chạy được. Trạng thái xác minh và lỗi có phản hồi bằng tiếng Việt và tiếng Anh.
- [x] Sau khi xác minh và hoàn thành hồ sơ, giáo viên thấy workspace của mình. Đăng nhập lại mở đúng workspace và giữ hồ sơ đã lưu.
- [x] Mỗi workspace có một chủ sở hữu. Khách và tài khoản khác bị từ chối khi truy cập workspace của giáo viên dù truy cập trực tiếp. Quyền được kiểm tra ở máy chủ và ở bản ghi PostgreSQL.
- [x] Workspace có điều hướng phù hợp cho PC và mobile, trạng thái tài liệu trống và thiết lập ngôn ngữ giao diện.
- [x] Kiểm thử luồng đăng ký và quyền truy cập qua trình duyệt với khách và hai tài khoản.
- **Kiểm tra UI:** Form, điều hướng, trạng thái trống và phản hồi dùng token/primitive chung; responsive Việt/Anh, không có giá trị theme hardcode và phù hợp Master.

## Comments

- 2026-12-05: Workspace hiển thị trạng thái tài liệu trống bằng Việt/Anh. Fixture Chrome kiểm tra khách bị chuyển về auth, hai danh tính chỉ thấy hồ sơ của mình kể cả khi thêm `owner_id` của người khác vào URL, cùng layout/focus/44px/reflow/reduced motion ở 320–1280 px. Fixture HTTP kiểm tra đăng ký email và redirect, callback xác minh thành công/lỗi, lưu hồ sơ, đổi ngôn ngữ và lỗi đăng xuất; PGlite kiểm tra RLS với khách và hai giáo viên. Các phép thử dùng nhà cung cấp xác thực mô phỏng, không gửi email thật.
