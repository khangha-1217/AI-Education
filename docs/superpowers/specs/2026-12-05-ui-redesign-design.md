# Thiết kế redesign UI — Hỗ trợ Giáo dục tích hợp AI

Ngày 2026-12-05. Thiết kế dựa trên [UI audit](../../ui-audit.md) của commit `c778396` và [phạm vi sản phẩm hiện có](2026-11-28-ho-tro-giao-duc-tich-hop-ai-design.md).

## Mục tiêu và phạm vi

Giáo viên cần nhìn rõ việc tiếp theo trong workspace, mở đúng câu hỏi đang sửa và thấy kết quả khi lưu. Khách cần đọc được học liệu và chuyển ngôn ngữ dễ dàng. Thiết kế thống nhất giao diện tiếng Việt/tiếng Anh và Light Mode mặc định, giữ các luồng đã có trong App Router và cung cấp quy tắc dùng chung cho tính năng AI khi các màn hình này được triển khai theo phạm vi sản phẩm.

Phạm vi redesign gồm bảy màn hình trong audit. Hai route handler callback và download nằm trong kiểm hồi quy của luồng gọi. Giữ route và tham số URL, quyền truy cập, public props, Server Actions, field names, payload, validation, xử lý đăng nhập/xuất bản và trạng thái bản nháp. Các hành vi legacy trên quản trị và chi tiết học liệu ghi trong audit thuộc ticket riêng. Công việc này kết thúc ở tài liệu thiết kế và design system. Việc xây tính năng AI, đổi API, thêm theme tối hoặc thay framework nằm ngoài đợt redesign.

## Phương án và quyết định

| Phương án | Đánh đổi |
| --- | --- |
| Minimalism & Swiss Style với Soft UI Evolution ở bề mặt học tập | Giữ thứ tự quét ổn định cho cả hai ngôn ngữ. Viền rõ, bo góc và elevation nhẹ phân biệt thẻ học liệu với nền, còn form và danh sách vẫn dễ đọc. Dùng làm hướng chính. |
| Minimalism & Swiss Style với Bento Box Grid ở vùng học tập | Ô lớn nhỏ có thể tạo phân cấp cho nhóm giới thiệu công cụ. Nhóm thẻ có tiêu đề dài và khu vực editor cần nhiều xử lý responsive hơn để giữ đúng thứ tự đọc. Giữ grid đều theo nội dung trong đợt này. |

Giá trị chốt từ UI UX Pro Max là `--variance 3 --motion 2 --density 5`. Giữ Plus Jakarta Sans Variable sẵn có vì có subset tiếng Việt. Hệ màu kết hợp nền sáng và Teal dành cho tác vụ chung, Orange dùng tiết chế để nhấn nội dung học tập, Indigo dành cho ngữ cảnh AI. Cấm nền gradient tím/hồng trải rộng. Chốt cách phân vai màu, ngưỡng tương phản, icon SVG và motion trong [Master](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md).

## Retheme và Restructure

| Diện | Kết quả cần đạt | Quy tắc thiết kế |
| --- | --- | --- |
| Retheme `/` | Giữ header, hero, preview, thẻ công cụ và footer. CTA, anchor, chọn ngôn ngữ và metadata giữ hành vi. | [Master](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) |
| Retheme `/auth` | Giữ một form, ba submitter và các trạng thái auth. Google vẫn bỏ qua validation của trường email/mật khẩu. | [Master](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) |
| Retheme `/library` và `/library/[id]` | Giữ luồng xem, tải, quay lại, trạng thái rỗng/404 và vị trí quảng cáo có điều kiện. Kiểm cả tên tệp và tiêu đề dài trong VI/EN. | [Master](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md) |
| Restructure `/workspace` | Làm rõ bước hoàn thiện hồ sơ và đưa khu tác vụ lên trước thiết lập khi hồ sơ sẵn sàng. | [Workspace](../../../design-system/ho-tro-giao-duc-tich-hop-ai/pages/workspace.md) |
| Restructure `/workspace/questions` | Danh sách và editor theo mô hình chọn mục để sửa. Khi còn một cột, có lối tới form và trở lại vị trí làm việc. Giữ draft, đáp án và phản hồi pending/lỗi. | [Ngân hàng câu hỏi](../../../design-system/ho-tro-giao-duc-tich-hop-ai/pages/question-bank.md) |
| Restructure `/library/admin` | Làm rõ danh sách nội dung, mục đang sửa, tệp liên quan và thao tác nháp/xuất bản/gỡ. | [Quản trị xuất bản](../../../design-system/ho-tro-giao-duc-tich-hop-ai/pages/library-admin.md) |

Ba page override ghi cách sắp xếp các vùng riêng của ba màn hình Restructure. Giao diện AI-Native gồm chrome gọn, streaming text khi tác vụ hỗ trợ và context-aware side panel. Mẫu này nằm trong [Master](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md#mẫu-giao-diện-cho-tính-năng-ai) để các màn hình AI tương lai kế thừa.

## Token Mapping

Tên và giá trị chuẩn nằm trong [Master](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md). Bảng này định vị các điểm cần chuyển từ [stylesheet hiện tại](../../../app/style.css). Mỗi dòng mô tả đích di trú bằng semantic token hoặc component token.

| Legacy | Semantic đích | Component hoặc vùng áp dụng |
| --- | --- | --- |
| `--vd-primary` trên brand, preview và focus | `--color-brand` cho dấu hiệu, `--color-focus` cho ring | `--brand-mark`, `--control-focus-ring` |
| `--vd-primary-hover` và `white` ở nút chính, `--vd-primary-dark` khi hover | `--color-action`, `--color-on-action`, `--color-action-hover` | `--button-primary-bg`, `--button-primary-fg`, `--button-primary-hover-bg` |
| `--vd-primary-dark` ở link, hero và nhãn | `--color-link` cho link, `--color-text-heading` cho heading, `--color-info-text` cho nhãn thông tin | `--text-link-fg`, heading, `--notice-info-fg` |
| `--vd-primary-subtle` và `--vd-surface-subtle` | `--color-bg-soft` cho bề mặt, `--color-info-bg` cho thông báo | `--nav-active-bg`, `--button-secondary-hover-bg`, `--preview-bg`, `--ad-bg`, `--notice-info-bg` |
| `--vd-bg-page` và `--vd-surface-card` | `--color-bg-page`, `--color-bg-surface` | Body, `--card-bg`, `--button-secondary-bg`, `--field-bg` |
| `--vd-border-subtle` và literal `#cbd5e1` | `--color-border` cho divider, `--color-border-control` cho control | `--card-border`, `--list-row-border`, `--ad-border`, `--field-border`, `--button-secondary-border` |
| `--vd-text-heading`, `--vd-text-body`, `--vd-text-muted` | `--color-text-heading`, `--color-text-body`, `--color-text-muted` | Heading/body, `--field-fg`, `--button-secondary-fg`, `--ad-fg` |
| `--vd-accent-ai` / `--vd-accent-exam` chưa dùng, màu cứng tại `.icon` / `.examIcon` | `--color-ai` / `--color-ai-bg` chỉ khi có ngữ cảnh AI. `--color-emphasis`, `--color-emphasis-text` / `--color-emphasis-bg` cho học tập. | `--ai-label-fg`, `--ai-label-bg`, `--ai-context-rule`, `--learning-marker`, `--learning-label-fg`, `--learning-label-bg` |
| Gradient của `.visual`, glyph `✦` / `✎` / `☷`, màu nhúng ở chevron của `select` | `--color-bg-soft`, `--color-brand` hoặc màu theo vai trò icon, `--color-text-body` | `--preview-bg`, `--brand-mark`, SVG có `currentColor`, `--field-icon` |
| `[role="status"]`, `[role="alert"]` và alert màu cứng | Cặp `--color-info-*`, `--color-success-*`, `--color-error-*` theo nghĩa thông báo | `--notice-info-*`, `--notice-success-*`, `--notice-error-*`. Giữ semantics theo luồng. |
| `--vd-radius-control`, `--vd-radius-card`, `--vd-radius-frame` | `--radius-control`, `--radius-surface`, `--radius-frame` | `--button-radius`, `--field-radius`, `--card-radius`, `--preview-radius` |
| `--vd-shadow-card` và `--vd-shadow-hover` | `--elevation-surface`, `--elevation-hover` | `--card-shadow`, `--card-hover-shadow` |
| `--gutter`, margin/gap/padding cứng, chiều cao control | `--layout-gutter`, `--space-inline`, `--space-stack`, `--space-section`, `--space-control-block`, `--space-control-inline`, `--target-min` | Bố cục đã di trú, `--card-padding`, `--list-row-padding`, `--control-padding-block`, `--control-padding-inline`, `--control-min-target` |
| Font/heading toàn cục và kích thước chữ cứng | `--font-ui` và vai trò `--type-*` | Body, heading, label và metadata của vùng đã di trú |

## Ranh giới di trú và tiêu chí kiểm

- Bridge thêm ba tầng primitive → semantic → component song song với CSS hiện tại. Giữ giá trị `--vd-*`, thứ tự cascade, selector và breakpoint của các vùng chưa di trú. Chỉ đổi điểm sử dụng khi primitive hoặc màn hình nhận token mới. Việc giới hạn selector `select`, `aside`, `footer`, `.account` và nhóm card diễn ra ở phạm vi sử dụng đã xác nhận, rồi dọn alias cũ sau khi mọi nơi dùng đã chuyển.
- Trong phạm vi di trú, đo tương phản chữ tối thiểu 4.5:1 và biên/focus/icon có ý nghĩa tối thiểu 3:1. Kiểm focus bàn phím, nút icon có tên VI/EN, vùng bấm 44×44px, reduced motion, thông báo có chữ, và reflow trên màn hình hẹp hoặc khi zoom. Cặp chữ quảng cáo mới nằm trong bảng tương phản của Master.
- Khóa hành vi bằng test tập trung trước khi thay form hoặc điều hướng. Ưu tiên chuyển loại câu hỏi, draft/answer sau lỗi và xóa, các submitter auth cùng redirect, hai trạng thái hồ sơ và quyền admin, luồng tệp xuất bản và điều kiện quảng cáo. Kiểm các trạng thái loading, empty, error hiện có và tab order. Dùng [hotspots trong audit](../../ui-audit.md#4-hành-vi-còn-thiếu-kiểm-thử-tự-động) để đối chiếu coverage.
- Phần còn lại cho spec và implement gồm thiết kế interface của primitive, cách chia test fixture, cấu trúc CSS phù hợp repo và phương án di trú từng vùng. Các quyết định đó phải bảo toàn layout, token và hành vi đã mô tả.
