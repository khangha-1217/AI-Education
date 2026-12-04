# Ngân hàng câu hỏi — `/workspace/questions`

Phạm vi **Restructure**. Kế thừa token và tiêu chuẩn tương tác từ [Master](../MASTER.md).

## Bố cục

- Từ `64rem`, đặt danh sách câu hỏi đã lưu bên trái và editor rộng hơn bên phải. Hàng đang sửa có dấu hiệu bằng chữ và kiểu tương phản. Mỗi hàng phân biệt link mở câu hỏi và nút xóa.
- Dưới `64rem`, đặt shortcut **Đến biểu mẫu / Go to form** cạnh tiêu đề danh sách, sau đó đến danh sách và editor theo một cột. Tại editor có link **Về danh sách / Back to list** dẫn đến tiêu đề danh sách. Khi chọn câu sẽ sửa hoặc trở về tạo mới, đưa người dùng đến tiêu đề editor và đặt focus tại đó. Hai shortcut chỉ điều hướng nội trang.
- Editor nhóm chủ đề, dạng câu và mức độ trước nội dung câu hỏi. Trường phương án và đáp án hoặc hướng dẫn chấm đặt kế ngay dưới nội dung. Hiển thị **Câu hỏi mới / New question** hoặc **Sửa câu hỏi / Edit question** tùy chế độ.
- Hiển thị trạng thái rỗng ở danh sách, pending và lỗi lưu cạnh editor, phản hồi xóa hoặc câu hỏi không tìm thấy ở vùng trạng thái đầu trang. Người dùng vẫn đọc được lỗi nếu phần còn lại của trang dài.

Giữ `id`, `lang` và `status` với nghĩa hiện tại, gồm giữ ID đang sửa khi đổi ngôn ngữ. Khi đổi loại câu hỏi, cả `hidden` và `disabled` áp dụng cho fieldset không hoạt động. Giữ bản nháp và đáp án sau lỗi kiểm tra dữ liệu, giữ hành vi load nội dung đã lưu khi đổi bản ghi, và dùng nhãn đang lưu khi submit bị khóa.

[Hành vi và nợ styling](../../../docs/ui-audit.md#4-hành-vi-còn-thiếu-kiểm-thử-tự-động)
