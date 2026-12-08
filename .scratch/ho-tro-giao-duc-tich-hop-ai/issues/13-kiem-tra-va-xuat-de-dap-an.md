# 13: Kiểm tra và xuất đề kèm đáp án

**What to build:** Giáo viên xác nhận đề khớp ma trận và tải đề cùng đáp án hoặc hướng dẫn chấm thành hai tệp riêng. Luồng này dùng cơ chế dựng tệp nền và tải riêng đã có.

**Blocked by:** [11 — Dùng AI bổ sung câu còn thiếu](11-ai-bo-sung-cau-thieu.md), [12 — Xuất giáo án ra DOCX và PDF](12-xuat-giao-an-docx-pdf.md)

**Status:** ready-for-agent

[Đặc tả kỹ thuật](../spec.md)

**Điều kiện tiên quyết UI:** Hoàn tất `ui-redesign` 01–13 trước khi triển khai UI của ticket này.

**Yêu cầu giao diện:** [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) là nguồn chuẩn trực quan. Tái dùng token trong `app/design-tokens.css`, action/download trong `app/ui/actions.module.css`, card/panel/list row trong `app/ui/surfaces.module.css` và lỗi/trạng thái trong `app/ui/notices.module.css`; không thêm màu theme cứng hoặc button/link/notice tự tạo kiểu.

## Tiêu chí nghiệm thu

- [ ] Máy chủ kiểm tra phiên bản đề được lưu trước khi đưa tác vụ xuất vào hàng đợi. Điều kiện xuất gồm số câu và điểm theo ô, tổng điểm, đáp án hoặc hướng dẫn chấm đầy đủ và câu AI đã duyệt.
- [ ] Khi điều kiện chưa đạt, giao diện chỉ ra ô hoặc câu cần xử lý. Giáo viên vẫn lưu và mở lại bản nháp để sửa.
- [ ] Đề đạt điều kiện xuất được DOCX hoặc PDF, với tệp đề và tệp đáp án hoặc hướng dẫn chấm riêng. Các tệp mở được và hiển thị đúng dấu tiếng Việt.
- [ ] Chỉ chủ sở hữu nhận được kết quả và liên kết tải có thời hạn. Các tệp nhất quán với phiên bản đề dùng để yêu cầu xuất.
- [ ] Nghiệm thu trọn luồng từ chọn câu theo ma trận đến tải tệp ở 360, 390 và 1280 px bằng cả hai ngôn ngữ giao diện. Bộ đề kiểm thử khớp số câu, điểm và đáp án.
- **Kiểm tra UI:** Chỉ báo ô/câu cần sửa và hai liên kết tải dùng token/primitive chung; responsive Việt/Anh, không có giá trị theme hardcode và phù hợp Master.
