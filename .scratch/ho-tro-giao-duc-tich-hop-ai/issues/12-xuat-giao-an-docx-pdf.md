# 12: Xuất giáo án ra DOCX và PDF

**What to build:** Giáo viên tải dàn ý hoặc giáo án đã chỉnh dưới dạng Word hoặc PDF. Luồng này thiết lập việc dựng tệp nền và tải riêng để luồng xuất đề tái sử dụng.

**Blocked by:** [08 — Soạn giáo án đầy đủ theo mẫu](08-soan-giao-an-day-du.md)

**Status:** ready-for-agent

[Đặc tả kỹ thuật](../spec.md)

**Điều kiện tiên quyết UI:** Hoàn tất `ui-redesign` 01–13 trước khi triển khai UI của ticket này.

**Yêu cầu giao diện:** [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) là nguồn chuẩn trực quan. Tái dùng token trong `app/design-tokens.css`, download/action trong `app/ui/actions.module.css`, panel trong `app/ui/surfaces.module.css` và trạng thái/lỗi trong `app/ui/notices.module.css`; không thêm button, link hoặc notice tự tạo kiểu hay màu theme cứng.

## Tiêu chí nghiệm thu

- [ ] Giáo viên yêu cầu xuất từ phiên bản bản nháp đã lưu và theo dõi tác vụ sau khi tải lại trang.
- [ ] Dàn ý và giáo án đầy đủ xuất được cả DOCX và PDF. Tệp mở được, giữ các mục, nội dung đã chỉnh và dấu tiếng Việt.
- [ ] Chủ sở hữu tải tệp qua liên kết có thời hạn và có thể xóa tệp xuất. Tài khoản khác bị từ chối khi xem trạng thái hoặc xin liên kết tải.
- [ ] Lỗi xuất cho phép thử lại và giữ phiên bản giáo án đã lưu. Xóa bản nháp trong lúc xử lý không khôi phục bản nháp.
- [ ] Kiểm thử luồng tải trên PC và điện thoại với cả hai ngôn ngữ giao diện.
- **Kiểm tra UI:** Chọn định dạng, tiến trình và liên kết tải dùng token/primitive chung; responsive Việt/Anh, không có giá trị theme hardcode và phù hợp Master.
