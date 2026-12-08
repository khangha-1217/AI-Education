# 01: Trang giới thiệu song ngữ

**What to build:** Khách mở trang giới thiệu để hiểu hai công cụ chính và chọn ngôn ngữ. Trang này thiết lập khung ứng dụng Next.js App Router và TypeScript mà các luồng sau dùng chung.

**Blocked by:** None (can start immediately)

**Status:** resolved

[Đặc tả kỹ thuật](../spec.md)

**Điều kiện tiên quyết UI:** Hoàn tất `ui-redesign` 01–13 trước mọi thay đổi giao diện tiếp theo của ticket này.

**Yêu cầu giao diện:** [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) là nguồn chuẩn trực quan. Tái dùng token trong `app/design-tokens.css`, action/navigation trong `app/ui/actions.module.css`, `Select` trong `app/ui/select.tsx` và surface trong `app/ui/surfaces.module.css`; không thêm màu theme cứng, button/link/control tự tạo kiểu hoặc bố cục trái Master.

## Tiêu chí nghiệm thu

- [x] Trang giới thiệu mô tả chức năng soạn giáo án và tạo đề theo ma trận.
- [x] Tiếng Việt là mặc định. Khách đổi qua lại Việt/Anh và toàn bộ nhãn, điều hướng cùng nội dung trang giới thiệu dùng ngôn ngữ đã chọn.
- [x] Ở 360, 390 và 1280 px, nội dung đọc được, điều khiển dùng được bằng bàn phím và trang tránh cuộn ngang toàn trang.
- [x] Có kết quả đo hiệu năng thử nghiệm cho trang giới thiệu để đối chiếu với mục tiêu Core Web Vitals trong đặc tả.
- **Kiểm tra UI cho thay đổi tiếp theo:** Token và primitive dùng lại đúng chỗ; giao diện Việt/Anh responsive, không có giá trị theme hardcode và nhất quán với Master.

## Comments

Review bản build production cục bộ bằng Chrome headless. Mỗi chiều rộng được đo một lần, theo thứ tự trong bảng, với cùng một hồ sơ trình duyệt và không mô phỏng mạng hoặc CPU chậm.

| Chiều rộng cửa sổ | LCP | CLS trong lúc quan sát |
| --- | --- | --- |
| 360 px | 160 ms | 0 |
| 390 px | 28 ms | 0 |
| 1280 px | 28 ms | 0 |

Ở cả ba kích thước, trang mở bằng tiếng Việt, phím mũi tên trên bộ chọn chuyển được sang tiếng Anh và nội dung nằm trong chiều rộng cửa sổ. INP và phân vị 75 của người dùng thực tế chưa được đo.
