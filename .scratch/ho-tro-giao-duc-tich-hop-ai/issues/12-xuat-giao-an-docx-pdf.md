# 12: Xuất giáo án ra DOCX và PDF

**What to build:** Giáo viên tải dàn ý hoặc giáo án đã chỉnh dưới dạng Word hoặc PDF. Luồng này thiết lập việc dựng tệp nền và tải riêng để luồng xuất đề tái sử dụng.

**Blocked by:** [08 — Soạn giáo án đầy đủ theo mẫu](08-soan-giao-an-day-du.md)

**Status:** ready-for-agent

[Đặc tả kỹ thuật](../spec.md)

## Tiêu chí nghiệm thu

- [ ] Giáo viên yêu cầu xuất từ phiên bản bản nháp đã lưu và theo dõi tác vụ sau khi tải lại trang.
- [ ] Dàn ý và giáo án đầy đủ xuất được cả DOCX và PDF. Tệp mở được, giữ các mục, nội dung đã chỉnh và dấu tiếng Việt.
- [ ] Chủ sở hữu tải tệp qua liên kết có thời hạn và có thể xóa tệp xuất. Tài khoản khác bị từ chối khi xem trạng thái hoặc xin liên kết tải.
- [ ] Lỗi xuất cho phép thử lại và giữ phiên bản giáo án đã lưu. Xóa bản nháp trong lúc xử lý không khôi phục bản nháp.
- [ ] Kiểm thử luồng tải trên PC và điện thoại với cả hai ngôn ngữ giao diện.
