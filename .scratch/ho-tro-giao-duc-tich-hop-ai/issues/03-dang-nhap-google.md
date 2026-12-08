# 03: Đăng nhập bằng Google

**What to build:** Giáo viên dùng tài khoản Google để đăng ký hoặc đăng nhập qua cùng luồng hồ sơ và workspace đã có.

**Blocked by:** [02 — Đăng ký email và mở workspace](02-dang-ky-email-va-workspace.md)

**Status:** ready-for-human

[Đặc tả kỹ thuật](../spec.md)

**Điều kiện tiên quyết UI:** Hoàn tất `ui-redesign` 01–13 trước khi triển khai UI của ticket này.

**Yêu cầu giao diện:** [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) là nguồn chuẩn trực quan. Tái dùng token trong `app/design-tokens.css`, action trong `app/ui/actions.module.css`, form controls trong `app/ui/form-controls.module.css` và notice trong `app/ui/notices.module.css` trên luồng auth; không tạo button, form hoặc thông báo lỗi có style riêng.

## Tiêu chí nghiệm thu

- [ ] Tài khoản Google mới vào được luồng điền hồ sơ ngắn và mở workspace cá nhân.
- [ ] Giáo viên quay lại bằng cùng danh tính Google mở đúng workspace và giữ hồ sơ đã lưu.
- [x] Hủy hoặc gặp lỗi trong luồng Google đưa người dùng về trang đăng nhập với hướng dẫn bằng ngôn ngữ giao diện.
- [ ] Kiểm thử đường vào workspace và kiểm tra một người dùng Google bị từ chối khi mở workspace riêng của tài khoản khác.
- **Kiểm tra UI:** Nút Google và phản hồi hủy/lỗi dùng primitive và token chung, đọc được ở màn hình hẹp bằng Việt/Anh và phù hợp Master, không có màu theme hardcode.

## Comments

- 2026-12-05: Kiểm thử cục bộ xác nhận nút Google tạo URL OAuth có PKCE và callback giữ `lang`; callback thành công về workspace, hủy/lỗi về auth với hướng dẫn Việt/Anh. Kiểm thử với cấu hình Supabase hiện có xác nhận URL OAuth chuyển tiếp tới Google. Fixture workspace dùng danh tính có `provider: google` để kiểm tra lưu/mở lại hồ sơ và tách quyền khỏi tài khoản khác. Cần người dùng hoàn tất đăng nhập Google tương tác bằng danh tính mới và quay lại để nghiệm thu ba tiêu chí còn mở; fixture không thay thế bước đó.
