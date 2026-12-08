# 10: Tạo và chỉnh đề theo ma trận

**What to build:** Giáo viên đặt ma trận và tạo đề nháp từ ngân hàng cá nhân. Đề nháp có thể lưu để chỉnh tiếp trong lúc còn thiếu câu hoặc lệch điểm.

**Blocked by:** [06 — Quản lý ngân hàng câu hỏi cá nhân](06-ngan-hang-cau-hoi-ca-nhan.md)

**Status:** ready-for-agent

[Đặc tả kỹ thuật](../spec.md)

**Điều kiện tiên quyết UI:** Hoàn tất `ui-redesign` 01–13 trước khi triển khai UI của ticket này.

**Yêu cầu giao diện:** [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) là nguồn chuẩn trực quan. Tái dùng token trong `app/design-tokens.css`; action từ `app/ui/actions.module.css`, `control`/`Select` từ `app/ui/form-controls.module.css`/`app/ui/select.tsx`, `card`/`panel`/`row`/`learningLabel` từ `app/ui/surfaces.module.css`, `notice` từ `app/ui/notices.module.css`. Thẻ chủ đề trên điện thoại dùng `card`; không thêm màu theme cứng hoặc button/form/notice tự tạo kiểu.

## Tiêu chí nghiệm thu

- [ ] Giáo viên đặt số câu và điểm theo chủ đề, dạng trắc nghiệm hoặc tự luận và bốn mức nhận thức. Trên điện thoại, mỗi chủ đề được hiển thị thành thẻ.
- [ ] Hệ thống chọn câu từ ngân hàng của chủ sở hữu, hiển thị ô thiếu và cho giáo viên chỉnh đề, đáp án hoặc hướng dẫn chấm.
- [ ] Số câu theo ô và tổng điểm được đối chiếu ở máy chủ. Sai lệch được hiển thị theo ô hoặc câu. Giáo viên vẫn lưu và mở lại đề đang chỉnh.
- [ ] Đề giữ nội dung câu tại thời điểm đưa vào, kể cả sau khi ngân hàng sửa hoặc xóa câu gốc.
- [ ] Đề tự lưu, giữ phần đang chỉnh khi có xung đột và chỉ chủ sở hữu có quyền xem, sửa hoặc xóa.
- [ ] Kiểm thử đề trộn hai dạng câu, tình huống thiếu câu và đổi ngôn ngữ giữa chừng ở 360, 390 và 1280 px.
- **Kiểm tra UI:** Ma trận và thẻ chủ đề mobile dùng token/primitive chung; trạng thái thiếu/sai lệch đọc được bằng chữ, responsive Việt/Anh và phù hợp Master.
