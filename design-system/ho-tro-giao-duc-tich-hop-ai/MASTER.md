# Design System — Hỗ trợ Giáo dục tích hợp AI

Dùng Master cho mọi màn hình. Page override chỉ thay quy tắc bố cục được ghi rõ, còn màu, typography, component và accessibility kế thừa từ đây. Thiết kế áp dụng cho Next.js App Router, React và CSS hiện có.

| Design dial | Giá trị | Cách áp dụng |
| --- | --- | --- |
| Variance | `3/10` | Minimalism & Swiss Style. Tiêu đề và nội dung canh trái theo grid, thứ bậc rõ, khoảng trắng có chủ đích. |
| Motion | `2/10` | Phản hồi trạng thái nhẹ. Nội dung hiển thị ngay và sẵn sàng thao tác khi trang tải xong. |
| Density | `5/10` | Mật độ vừa cho đọc học liệu, nhập form và quét danh sách. Khoảng cách chuẩn là `4/8/16/24/32/48/64px`. |

## Ngôn ngữ và phong cách

- Light Mode là mặc định trên mọi route và là chế độ của đợt redesign này. Dùng tiếng Việt và tiếng Anh, đặt `lang` đúng cho vùng đang hiển thị và giữ cơ chế ưu tiên ngôn ngữ của từng route. Ngôn ngữ giao diện, học liệu và đầu ra AI là các thuộc tính độc lập. Cho phép tiêu đề, label và CTA xuống dòng khi nội dung dài.
- Phần học tập dùng Soft UI Evolution trên thẻ và preview. Dùng bề mặt trắng hoặc xanh nhạt, viền rõ, bán kính vừa và shadow nhẹ cho bề mặt cần nổi bật. Grid theo thứ tự đọc, ưu tiên chiều cao tự nhiên.
- Dùng SVG cùng hệ stroke. Icon trang trí có `aria-hidden="true"` và không nhận focus. Nút chỉ có icon cần `aria-label` bản địa hóa. Trạng thái quan trọng có nhãn chữ, có thể kèm icon.
- Dùng Indigo tiết chế cho nhãn, icon và viền ngữ cảnh thuộc tính năng AI. Giữ CTA thông thường theo Teal. Cấm gradient tím/hồng phủ nền và hiệu ứng glow nhiều lớp.
- Các gợi ý bắt đầu từ hồ sơ LMS, bảng màu Online Course/E-learning và ba style đã kiểm tra trong UI UX Pro Max. Giữ font variable hiện có với subset tiếng Việt để dùng cùng một hệ typographic cho public và workspace.

## Token primitive

Primitive chứa giá trị gốc. Theme khai báo semantic alias rồi nối alias vào token của component. Giá trị màu thô nằm ở primitive.

| Primitive | Giá trị | Primitive | Giá trị |
| --- | --- | --- | --- |
| `--palette-white` | `#FFFFFF` | `--palette-slate-50` | `#F8FAFC` |
| `--palette-slate-200` | `#E2E8F0` | `--palette-slate-500` | `#64748B` |
| `--palette-slate-600` | `#475569` | `--palette-slate-700` | `#334155` |
| `--palette-slate-900` | `#0F172A` | `--palette-teal-50` | `#F0FDFA` |
| `--palette-teal-600` | `#0D9488` | `--palette-teal-700` | `#0F766E` |
| `--palette-teal-800` | `#115E59` | `--palette-orange-50` | `#FFF7ED` |
| `--palette-orange-600` | `#EA580C` | `--palette-orange-800` | `#9A3412` |
| `--palette-indigo-50` | `#EEF2FF` | `--palette-indigo-600` | `#4F46E5` |
| `--palette-red-50` | `#FEF2F2` | `--palette-red-800` | `#991B1B` |
| `--palette-green-50` | `#F0FDF4` | `--palette-green-800` | `#166534` |

| Primitive | Giá trị |
| --- | --- |
| `--font-family-jakarta` | `"Plus Jakarta Sans Variable", system-ui, sans-serif` |
| `--space-1` đến `--space-7` | `0.25rem`, `0.5rem`, `1rem`, `1.5rem`, `2rem`, `3rem`, `4rem` |
| `--radius-8`, `--radius-12`, `--radius-16` | `0.5rem`, `0.75rem`, `1rem` |
| `--shadow-1`, `--shadow-2` | `0 1px 2px rgb(15 23 42 / 0.06)`, `0 4px 12px rgb(15 23 42 / 0.08)` |
| `--size-target-min`, `--size-ring` | `max(44px, 2.75rem)`, `2px` |
| `--duration-none`, `--duration-quick`, `--duration-short`, `--ease-standard` | `0ms`, `120ms`, `160ms`, `ease-out` |

## Token semantic

| Vai trò | Alias và nguồn |
| --- | --- |
| Canvas và bề mặt | `--color-bg-page` → `--palette-slate-50`, `--color-bg-surface` → `--palette-white`, `--color-bg-soft` → `--palette-teal-50` |
| Chữ | `--color-text-heading` → `--palette-slate-900`, `--color-text-body` → `--palette-slate-700`, `--color-text-muted` → `--palette-slate-600` |
| Nhận diện và hành động | `--color-brand` → `--palette-teal-600`, `--color-action` và `--color-link` → `--palette-teal-700`, `--color-action-hover` → `--palette-teal-800`, `--color-on-action` → `--palette-white` |
| Điểm nhấn học tập | `--color-emphasis` → `--palette-orange-600`, `--color-emphasis-text` → `--palette-orange-800`, `--color-emphasis-bg` → `--palette-orange-50`, `--color-on-emphasis` → `--palette-slate-900` |
| Ngữ cảnh AI | `--color-ai` → `--palette-indigo-600`, `--color-ai-bg` → `--palette-indigo-50` |
| Viền và focus | `--color-border` → `--palette-slate-200` cho divider, `--color-border-control` → `--palette-slate-500` cho biên control, `--color-focus` → `--palette-teal-700` |
| Thông tin | `--color-info-text` → `--palette-teal-800`, `--color-info-bg` → `--palette-teal-50` |
| Thành công và lỗi | `--color-success-text` → `--palette-green-800`, `--color-success-bg` → `--palette-green-50`, `--color-error-text` → `--palette-red-800`, `--color-error-bg` → `--palette-red-50` |
| Disabled | `--color-disabled-text` → `--palette-slate-600`, `--color-disabled-bg` → `--palette-slate-50` |
| Khoảng cách | `--space-inline` → `--space-2`, `--space-control-block` → `--space-2`, `--space-control-inline` → `--space-3`, `--space-stack` → `--space-3`, `--space-section` → `--space-4`, `--layout-gutter` → `clamp(var(--space-3), 5vw, var(--space-7))` |
| Hình khối và elevation | `--radius-control` → `--radius-8`, `--radius-surface` → `--radius-12`, `--radius-frame` → `--radius-16`, `--elevation-surface` → `--shadow-1`, `--elevation-hover` → `--shadow-2` |
| Kích thước thao tác | `--target-min` → `--size-target-min`, `--focus-ring-width` và `--focus-ring-offset` → `--size-ring` |
| Chuyển trạng thái | `--motion-quick` → `--duration-quick`, `--motion-short` → `--duration-short`, `--motion-easing` → `--ease-standard`. Khi `prefers-reduced-motion: reduce`, cả hai duration trỏ tới `--duration-none`. |

### Typography

`--font-ui` trỏ tới `--font-family-jakarta` cho headings và body. Dùng biến thể theo bảng, cùng màu chữ tương ứng theo vai trò. Cho phép line-height đủ chỗ cho dấu tiếng Việt và nội dung phóng to.

| Vai trò semantic | Cỡ / line-height | Weight |
| --- | --- | --- |
| `--type-display` | `clamp(2rem, 5vw, 3.25rem)` / `1.18` | `750` |
| `--type-page-title` | `clamp(1.75rem, 4vw, 2.25rem)` / `1.25` | `700` |
| `--type-section-title` | `1.5rem` / `1.35` | `700` |
| `--type-item-title` | `1.125rem` / `1.4` | `650` |
| `--type-body` | `1rem` / `1.6` | `400` |
| `--type-label` | `0.875rem` / `1.5` | `600` |
| `--type-meta` | `0.875rem` / `1.5` | `400` |

### Cặp màu cần duy trì

| Chữ hoặc dấu hiệu | Nền | Tương phản |
| --- | --- | --- |
| `--color-on-action` | `--color-action` / `--color-action-hover` | `5.47:1` / `7.58:1` |
| `--color-text-muted` | `--color-bg-soft` | `7.27:1` |
| `--color-on-emphasis` | `--color-emphasis` | `5.02:1` |
| `--color-emphasis-text` | `--color-emphasis-bg` | `6.88:1` |
| `--color-ai` | `--color-ai-bg` | `5.62:1` |
| `--color-error-text` / `--color-success-text` | `--color-error-bg` / `--color-success-bg` tương ứng | `7.60:1` / `6.81:1` |
| `--color-border-control` | `--color-bg-surface` | `4.76:1` |
| `--color-focus` | `--color-bg-page` / `--color-bg-soft` | `5.23:1` / `5.25:1` |

Teal nhận diện `--color-brand` dùng cho mark, icon hoặc chỉ báo có nhãn. Nếu cần chữ trên nền Teal, dùng cặp action đã đo. Mỗi cặp text cần đạt ít nhất `4.5:1`, biên control, focus và icon có ý nghĩa cần ít nhất `3:1` với nền liền kề.

## Token component

| Component | Ánh xạ |
| --- | --- |
| Button | `--button-primary-bg` → `--color-action`, `--button-primary-hover-bg` → `--color-action-hover`, `--button-primary-fg` → `--color-on-action`, `--button-secondary-bg` → `--color-bg-surface`, `--button-secondary-hover-bg` → `--color-bg-soft`, `--button-secondary-fg` → `--color-text-heading`, `--button-secondary-border` → `--color-border-control`, `--button-disabled-bg` / `--button-disabled-fg` → màu disabled tương ứng, `--button-radius` → `--radius-control` |
| Input, Select, Textarea, Checkbox | `--field-bg` → `--color-bg-surface`, `--field-fg` → `--color-text-heading`, `--field-border` → `--color-border-control`, `--field-icon` → `--color-text-body`, `--field-error` → `--color-error-text`, `--field-radius` → `--radius-control`. Chevron SVG dùng `currentColor` qua token icon. |
| Tương tác chung | `--control-min-target` → `--target-min`, `--control-padding-block` / `--control-padding-inline` → spacing control tương ứng, `--control-focus-ring` → `--color-focus`, `--text-link-fg` → `--color-link`, `--nav-active-bg` → `--color-bg-soft`, `--nav-active-fg` → `--color-link`, `--brand-mark` → `--color-brand` |
| Card, Panel, Preview, List row | `--card-bg` → `--color-bg-surface`, `--card-border` → `--color-border`, `--card-radius` → `--radius-surface`, `--card-shadow` / `--card-hover-shadow` → elevation tương ứng, `--card-padding` → `--space-section`, `--preview-radius` → `--radius-frame`, `--preview-bg` → `--color-bg-soft`, `--list-row-border` → `--color-border`, `--list-row-padding` → `--space-stack` |
| Nhãn học tập và AI | `--learning-label-fg` → `--color-emphasis-text`, `--learning-label-bg` → `--color-emphasis-bg`, `--learning-marker` → `--color-emphasis`, `--ai-label-fg` → `--color-ai`, `--ai-label-bg` → `--color-ai-bg`, `--ai-context-rule` → `--color-ai` |
| Thông báo | `--notice-info-fg` / `--notice-info-bg`, `--notice-success-fg` / `--notice-success-bg`, `--notice-error-fg` / `--notice-error-bg` → cặp semantic text/bg cùng loại. Thông tin, thành công và lỗi có nhãn chữ riêng. |
| Ad preview | `--ad-bg` → `--color-bg-soft`, `--ad-fg` → `--color-text-muted`, `--ad-border` → `--color-border` |

## Bố cục và hành vi chung

- Giữ trật tự header, nội dung chính và footer ở public. Tái dùng thẻ có chiều cao theo nội dung trong kho học liệu, một cột đọc cho chi tiết và một panel form cho auth. Link trong khối văn bản có gạch chân hoặc dấu hiệu nhận biết rõ ngoài màu. Vùng dài như tên tệp, tiêu đề học liệu và câu hỏi cho phép wrap.
- Grid mới dùng một cột dưới `48rem`. Từ `48rem` có thể dùng đa cột cho nhóm thẻ ngắn. Bố cục hai vùng làm việc dùng từ `64rem`; các page override ghi rõ thứ tự trên màn hình hẹp. Trong giai đoạn bridge, giữ breakpoint cũ của mỗi vùng chưa di trú.
- Vùng tương tác tối thiểu `44×44px` gồm link điều hướng, icon, checkbox cùng label, nút và control. Focus dùng `outline` với token width, offset và màu. Giữ thứ tự tab theo thứ tự đọc, tránh che focus khi có vùng cuộn hoặc thanh cố định. Kiểm bàn phím, hai ngôn ngữ và reflow từ `320 CSS px`, kể cả ở 400% zoom.
- Form giữ label, validation native và hợp đồng submit hiện tại. Giữ nội dung và điểm tiếp tục tại những chỗ luồng hiện đã hỗ trợ. Khi có, hiển thị pending bằng nhãn, disabled đúng ngữ nghĩa, empty sát vùng dữ liệu và lỗi có thông báo bằng chữ. Dùng `role="status"` cho cập nhật thường và `role="alert"` cho lỗi khi cần thông báo ngay.
- Motion chỉ cho phản hồi màu, viền hoặc elevation. Giữ layout ổn định khi hover/focus và trạng thái disabled không nhận hiệu ứng kích hoạt. Áp dụng reduced motion cho điều khiển, cuộn và khu vực AI.

## Mẫu giao diện cho tính năng AI

Áp dụng khi có màn hình AI theo phạm vi sản phẩm. Giữ bản nháp hoặc vùng soạn làm nội dung chính, chrome gọn, một hành động chính rõ ràng. Bên phải hiển thị context panel có nhãn cho môn, chủ đề, mẫu hoặc mục ma trận đang được dùng. Dưới `64rem`, dùng vùng mở/gập trong luồng đọc cạnh phần soạn. Điều khiển bằng bàn phím, công bố trạng thái mở và giữ focus ở vị trí hợp lý.

Nếu hệ thống cung cấp dữ liệu dạng stream, hiển thị chữ theo từng cụm dưới dạng nội dung có thể đọc và chọn, giữ vị trí đọc khi người dùng đã cuộn lên. Công bố các mốc chờ, đang tạo, hoàn tất hoặc lỗi bằng thông báo rõ, giới hạn thông báo cho screen reader ở các mốc trạng thái. Với tác vụ hàng đợi, hiển thị tiến trình theo trạng thái thực của hệ thống. Reduced motion bỏ pulse, typing effect và tự cuộn động; chữ vẫn cập nhật. Nội dung AI là bản nháp, người dùng luôn nhìn được ngữ cảnh và hành động duyệt, sửa hoặc thử lại nếu luồng hỗ trợ.

## Page override

- [Workspace](pages/workspace.md)
- [Ngân hàng câu hỏi](pages/question-bank.md)
- [Quản trị xuất bản](pages/library-admin.md)
