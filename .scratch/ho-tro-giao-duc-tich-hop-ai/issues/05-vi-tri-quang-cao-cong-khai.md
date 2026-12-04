# 05: Chuẩn bị vị trí quảng cáo công khai

**What to build:** Đơn vị vận hành có thể cấu hình vị trí để chuẩn bị tích hợp quảng cáo trên học liệu và bài hướng dẫn công khai. Bản ra mắt giữ vị trí ở trạng thái tắt.

**Blocked by:** [04 — Xuất bản học liệu và hướng dẫn](04-xuat-ban-hoc-lieu-va-huong-dan.md)

**Status:** ready-for-agent

[Đặc tả kỹ thuật](../spec.md)

## Tiêu chí nghiệm thu

- [x] Vị trí quảng cáo mặc định tắt và thu gọn toàn bộ khoảng trống trên trang học liệu và hướng dẫn.
- [x] Chế độ kiểm thử bật vị trí với nội dung mẫu ở các trang công khai đã quy định. Kích thước vùng được dành trước ở từng bố cục desktop và mobile.
- [x] Kiểm thử xác nhận vị trí chỉ xuất hiện tại trang học liệu và hướng dẫn. Việc bật quảng cáo thực tế thuộc đợt tích hợp mạng quảng cáo và cấu hình đồng ý.
- [ ] Kiểm tra hồi quy hiệu năng trang công khai trong môi trường thử nghiệm. Ghi nhận mục tiêu LCP ≤ 2,5 giây, INP ≤ 200 mili giây và CLS ≤ 0,1 tại phân vị 75 trên PC và mobile khi có đủ dữ liệu thực tế.

## Comments

- 2026-12-03: Đã thêm chế độ xem trước qua `AD_PREVIEW_ENABLED=true`; mặc định tắt. HTTP kiểm tra `/library` tiếng Việt/Anh có vị trí khi bật và không có khi tắt; `/` và `/auth` không có ở cả hai cấu hình. Trang chi tiết đã gắn cùng thành phần nhưng chưa thể thử với bài xuất bản thật vì kho công khai hiện trống.
- Kiểm tra build và TypeScript đạt; 2 bài kiểm thử chính sách dữ liệu đạt, 1 bài Google OAuth bỏ qua theo cấu hình. Thử 6 yêu cầu HTTP sau khi làm nóng: trung vị trang thư viện 183 ms khi tắt và 276 ms khi bật. Mẫu nhỏ và thời gian truy vấn Supabase dao động nên chưa kết luận về hồi quy hiệu năng. Mục tiêu LCP ≤ 2,5 giây, INP ≤ 200 ms, CLS ≤ 0,1 ở phân vị 75 cho PC/mobile vẫn cần đo khi có dữ liệu thực tế.
