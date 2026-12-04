# Quản trị xuất bản — `/library/admin`

Phạm vi **Restructure**. Kế thừa token và tiêu chuẩn tương tác từ [Master](../MASTER.md).

## Bố cục

- Từ `64rem`, đặt danh sách nội dung bên trái và editor bên phải. Trên hàng đang sửa dùng dấu hiệu bằng chữ và kiểu tương phản. Tách link sửa khỏi hành động gỡ xuất bản, giữ nhãn **Bản nháp / Draft** hoặc **Đã xuất bản / Published**.
- Dưới `64rem`, đặt shortcut **Đến biểu mẫu / Go to form** cạnh tiêu đề danh sách, sau đó đến danh sách và editor theo một cột. Tại editor có link **Về danh sách / Back to list** dẫn đến tiêu đề danh sách. Chọn mục để sửa đưa người dùng đến tiêu đề editor và đặt focus tại đó. Hai shortcut chỉ điều hướng nội trang.
- Trong editor, sắp xếp thông tin định danh và ngôn ngữ trước nội dung, tiếp theo là tệp hiện có và vùng chọn tệp, kết thúc bằng **Xuất bản ngay / Publish now** và **Lưu / Save**. Hiện tên tệp đầy đủ bằng wrap và giữ hướng dẫn giới hạn dung lượng. Hiển thị empty ngay tại danh sách và phản hồi lưu/gỡ ở vùng trạng thái đầu trang.

Giữ quyền admin, ý nghĩa checkbox, giới hạn upload, hành vi giữ hoặc thay tệp theo loại nội dung và luồng nháp/xuất bản/gỡ. Giữ `id`, `lang` và `status` theo route hiện tại. Việc lưu `lang` và bản ghi đang sửa sau redirect là vấn đề legacy đã ghi trong audit.

[Hành vi và nợ styling](../../../docs/ui-audit.md#4-hành-vi-còn-thiếu-kiểm-thử-tự-động)
