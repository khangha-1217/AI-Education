# 11: Dùng AI bổ sung câu còn thiếu

**What to build:** Giáo viên chọn dùng AI để bổ sung vào các ô còn thiếu, sau đó chỉnh và duyệt từng câu trước khi dùng.

**Blocked by:** [07 — Tạo dàn ý giáo án bằng AI](07-tao-dan-y-giao-an-ai.md), [10 — Tạo và chỉnh đề theo ma trận](10-tao-va-chinh-de-theo-ma-tran.md)

**Status:** ready-for-agent

[Đặc tả kỹ thuật](../spec.md)

## Tiêu chí nghiệm thu

- [ ] Giáo viên chủ động yêu cầu gợi ý cho các ô thiếu và chọn được ngôn ngữ đầu ra riêng, kể cả tạo câu tiếng Anh từ giao diện tiếng Việt.
- [ ] Câu gợi ý có chủ đề, dạng câu, mức độ, đáp án hoặc hướng dẫn chấm phù hợp với ô cần bổ sung. Máy chủ kiểm tra đầu ra theo cấu trúc và phiên bản prompt riêng của công cụ.
- [ ] Giáo viên sửa, duyệt hoặc bỏ từng câu gợi ý. Chỉ câu đã duyệt mới được đưa vào ngân hàng nếu giáo viên chọn lưu.
- [ ] Dùng trạng thái tác vụ, thử lại và hạn mức từ luồng AI đã có. Lỗi hoặc kết quả đến muộn giữ nguyên nội dung giáo viên đã sửa.
- [ ] Kiểm thử tình huống đủ và thiếu câu, dự thảo AI không hợp lệ, thử lại cùng mã và sửa đề trong lúc tác vụ chạy.
