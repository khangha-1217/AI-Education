# Workspace — `/workspace`

Phạm vi **Restructure**. Kế thừa token và tiêu chuẩn tương tác từ [Master](../MASTER.md).

## Bố cục

| Trạng thái | Từ `64rem` | Dưới `64rem` |
| --- | --- | --- |
| Chưa có hồ sơ | Thanh điều hướng trên, tiêu đề hoàn thiện hồ sơ và một panel form ở làn đọc. Hiển thị đăng xuất bên dưới. | Cùng thứ tự trong một cột. |
| Đã có hồ sơ | Thanh điều hướng và tiêu đề workspace trên cùng. Vùng tác vụ **Tài liệu / Documents** là cột chính. **Hồ sơ / Profile** và đăng xuất ở cột thiết lập, nhỏ hơn cột tác vụ. | Tài liệu, hồ sơ, đăng xuất theo thứ tự đó. Điều hướng xuống dòng theo nội dung. |

Đặt lối vào ngân hàng câu hỏi nổi bật trong vùng Tài liệu, giữ liên kết điều hướng hiện có của workspace và đích `#documents`. Đặt lỗi lưu sát form hồ sơ, lỗi đăng xuất sát vùng tài khoản. Giữ ngôn ngữ hồ sơ ưu tiên hơn query trên route này và giữ liên kết quản trị chỉ cho người có quyền. Lưu hồ sơ lần đầu mở vùng Tài liệu theo hành vi hiện có.

[Hành vi và nợ styling](../../../docs/ui-audit.md#4-hành-vi-còn-thiếu-kiểm-thử-tự-động)
