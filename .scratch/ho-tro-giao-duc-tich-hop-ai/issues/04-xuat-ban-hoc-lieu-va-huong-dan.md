# 04: Xuất bản học liệu và hướng dẫn

**What to build:** Quản trị viên quản lý học liệu và bài hướng dẫn. Khách duyệt nội dung chọn lọc và tải tài liệu từ kho công khai.

**Blocked by:** [02 — Đăng ký email và mở workspace](02-dang-ky-email-va-workspace.md)

**Status:** resolved

[Đặc tả kỹ thuật](../spec.md)

**Điều kiện tiên quyết UI:** Hoàn tất `ui-redesign` 01–13 trước khi triển khai UI của ticket này.

**Yêu cầu giao diện:** [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) và [Library Admin override](../../../design-system/ho-tro-giao-duc-tich-hop-ai/pages/library-admin.md) là nguồn chuẩn trực quan. Tái dùng token trong `app/design-tokens.css`; action/navigation từ `app/ui/actions.module.css`, `control`/`checkbox` từ `app/ui/form-controls.module.css`, `card`/`panel`/`row`/`learningLabel` từ `app/ui/surfaces.module.css`, `notice` từ `app/ui/notices.module.css` cho admin và kho công khai. Không thêm màu theme cứng hoặc thành phần tương đương tự tạo kiểu.

## Tiêu chí nghiệm thu

- [x] Quản trị viên tạo, sửa, xuất bản và gỡ học liệu hoặc bài hướng dẫn. Học liệu có thể kèm tệp cho khách tải.
- [x] Khách xem hoặc tải tài nguyên đã xuất bản. Sau khi gỡ, tài nguyên được bỏ khỏi trang công khai và ứng dụng từ chối cấp quyền tải mới.
- [x] Khách và giáo viên thường bị từ chối khi mở thao tác quản trị. Quyền quản trị nội dung công khai giữ nguyên kiểm tra chủ sở hữu đối với workspace riêng.
- [x] Giao diện danh sách và chi tiết hỗ trợ Việt/Anh trên PC và mobile, còn nội dung học liệu và hướng dẫn giữ ngôn ngữ gốc.
- [x] Kiểm thử trình duyệt bao phủ vòng đời nội dung và quyền của khách, giáo viên, quản trị viên.
- **Kiểm tra UI:** Danh sách, chi tiết và editor dùng token/primitive chung; responsive Việt/Anh, không có giá trị theme hardcode và phù hợp Master cùng page override.

## Comments

- 2026-12-05: Fixture Chrome/HTTP xác nhận quyền khách, giáo viên và admin; tạo mới học liệu có tệp và hướng dẫn, sửa, xuất bản, gỡ, hiện/ẩn ở kho công khai và tải tệp cho khách. Kiểm thử PGlite xác nhận chính sách PostgreSQL; fixture danh sách/chi tiết kiểm tra Việt/Anh, bố cục hẹp, focus, 44px và trạng thái rỗng. Giới hạn body upload 10 MiB tiếp tục được theo dõi riêng tại `ui-redesign` 14.
