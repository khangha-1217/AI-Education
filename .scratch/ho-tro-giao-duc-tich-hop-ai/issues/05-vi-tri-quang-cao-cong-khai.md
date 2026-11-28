# 05: Chuẩn bị vị trí quảng cáo công khai

**What to build:** Đơn vị vận hành có thể cấu hình vị trí để chuẩn bị tích hợp quảng cáo trên học liệu và bài hướng dẫn công khai. Bản ra mắt giữ vị trí ở trạng thái tắt.

**Blocked by:** [04 — Xuất bản học liệu và hướng dẫn](04-xuat-ban-hoc-lieu-va-huong-dan.md)

**Status:** ready-for-agent

[Đặc tả kỹ thuật](../spec.md)

## Tiêu chí nghiệm thu

- [ ] Vị trí quảng cáo mặc định tắt và thu gọn toàn bộ khoảng trống trên trang học liệu và hướng dẫn.
- [ ] Chế độ kiểm thử bật vị trí với nội dung mẫu ở các trang công khai đã quy định. Kích thước vùng được dành trước ở từng bố cục desktop và mobile.
- [ ] Kiểm thử xác nhận vị trí chỉ xuất hiện tại trang học liệu và hướng dẫn. Việc bật quảng cáo thực tế thuộc đợt tích hợp mạng quảng cáo và cấu hình đồng ý.
- [ ] Kiểm tra hồi quy hiệu năng trang công khai trong môi trường thử nghiệm. Ghi nhận mục tiêu LCP ≤ 2,5 giây, INP ≤ 200 mili giây và CLS ≤ 0,1 tại phân vị 75 trên PC và mobile khi có đủ dữ liệu thực tế.
