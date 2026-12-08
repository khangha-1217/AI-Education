# 08: Soạn giáo án đầy đủ theo mẫu

**What to build:** Giáo viên chọn chế độ giáo án đầy đủ và chỉnh nội dung từng mục theo điều kiện lớp học. Luồng này dùng lại trạng thái, lưu nháp và xử lý lỗi từ chế độ dàn ý.

**Blocked by:** [07 — Tạo dàn ý giáo án bằng AI](07-tao-dan-y-giao-an-ai.md)

**Status:** ready-for-agent

[Đặc tả kỹ thuật](../spec.md)

**Điều kiện tiên quyết UI:** Hoàn tất `ui-redesign` 01–13 trước khi triển khai UI của ticket này.

**Yêu cầu giao diện:** [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) là nguồn chuẩn trực quan. Tái dùng token trong `app/design-tokens.css`; action từ `app/ui/actions.module.css`, `control`/`Select` từ `app/ui/form-controls.module.css`/`app/ui/select.tsx`, `panel`/`preview`/`aiLabel` từ `app/ui/surfaces.module.css`, `notice` từ `app/ui/notices.module.css` cho cùng luồng biên tập dàn ý. Không thêm màu theme cứng hay button/form/notice tự tạo kiểu.

## Tiêu chí nghiệm thu

- [ ] Mẫu giáo án đầy đủ gồm mục tiêu, chuẩn bị, hoạt động dạy học, luyện tập và vận dụng. Giáo viên thấy nguồn tham chiếu và phiên bản đã dùng cho bản nháp.
- [ ] Mẫu THCS tham chiếu cấu trúc theo Công văn 5512. Giáo viên thử nghiệm Ngữ văn và Tiếng Anh THCS xác nhận mẫu và bản nháp đủ để tiếp tục biên tập.
- [ ] Giáo viên chỉnh từng mục, tự lưu và mở lại từ lịch sử. Lỗi AI hoặc lỗi lưu giữ phần đã nhập.
- [ ] Chế độ đầy đủ dùng được ở 360, 390 và 1280 px bằng giao diện Việt/Anh. Khi đổi ngôn ngữ giao diện, giáo án giữ ngôn ngữ nội dung và công việc đang làm.
- **Kiểm tra UI:** Các mục giáo án, form và phản hồi dùng token/primitive chung; responsive Việt/Anh, không có giá trị theme hardcode và phù hợp Master.
