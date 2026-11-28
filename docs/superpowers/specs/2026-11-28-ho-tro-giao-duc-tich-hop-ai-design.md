# Design spec — Hỗ trợ Giáo dục tích hợp AI

Đã duyệt ngày 28/11/2026.

**Bản ra mắt tập trung vào hai việc giáo viên có thể hoàn thành từ đầu đến cuối: soạn giáo án và tạo đề kiểm tra.** Giáo viên có thể bắt đầu từ mẫu, chỉnh sửa kết quả AI, lưu vào không gian riêng và tải bản Word hoặc PDF. Kho học liệu công khai bổ sung tài liệu mẫu và hướng dẫn để giáo viên có thể xem giá trị của website trước khi đăng ký. [Tài liệu yêu cầu](<../../../SPF/Hỗ trợ Giáo dục tích hợp AI.docx>)

**Ngữ văn và Tiếng Anh THCS** là phạm vi thử nghiệm chuyên môn ban đầu. Hai môn này phù hợp với cách nhập liệu ưu tiên văn bản và cho phép kiểm tra sản phẩm ngay trong tình huống giáo viên dùng giao diện tiếng Việt để soạn đề tiếng Anh.

## Phạm vi bản ra mắt

| Mô-đun | Trải nghiệm |
| --- | --- |
| **Tài khoản và workspace** | Đăng ký bằng email có xác minh hoặc Google, sau đó điền hồ sơ ngắn. Giáo viên có bản nháp, lịch sử, ngân hàng câu hỏi và tệp riêng. Khách có thể xem và tải học liệu công khai. Quản trị viên đăng, chỉnh sửa và gỡ học liệu hoặc bài hướng dẫn. |
| **Soạn giáo án** | Giáo viên chọn môn, lớp, chủ đề, số tiết và mục tiêu để tạo dàn ý hoặc giáo án đầy đủ. Giáo án có các mục mục tiêu, chuẩn bị, hoạt động dạy học, luyện tập và vận dụng. Mỗi mẫu ghi nguồn tham chiếu và phiên bản, được giáo viên thử nghiệm duyệt trước khi phát hành. Mẫu THCS tham chiếu cấu trúc kế hoạch bài dạy theo Công văn 5512. [Tài liệu tham chiếu của Bộ GD&ĐT](https://moet.gov.vn/content/tintuc/lists/news/Attachments/8392/3-tai-lieu-huong-dan-mon-ngu-van.pdf) |
| **Ngân hàng câu hỏi và tạo đề** | Giáo viên nhập câu hỏi thủ công hoặc trích từ DOCX và PDF có lớp văn bản, rồi duyệt trước khi lưu. Ma trận đặt số câu và điểm theo chủ đề, dạng trắc nghiệm hoặc tự luận, và bốn mức nhận biết, thông hiểu, vận dụng, vận dụng cao. Hệ thống chọn câu từ ngân hàng. Khi thiếu câu, giáo viên có thể yêu cầu AI gợi ý để duyệt. |
| **Chỉnh sửa và xuất tệp** | Bản nháp tự lưu. Giáo viên có thể giữ đề đang chỉnh, thấy ô nào lệch ma trận và sửa trước khi xuất. Bản xuất đề chính thức cần khớp số câu, tổng điểm và có đáp án hoặc hướng dẫn chấm. Đề và đáp án tải riêng. Cả giáo án và đề hỗ trợ DOCX/PDF. Luồng nhập tập trung vào văn bản, báo khi phát hiện thành phần cần bổ sung thủ công như hình hoặc công thức, và hướng dẫn dán văn bản khi gặp PDF scan. |

Các tính năng **đăng nhập bằng số điện thoại, VIP và thanh toán tự động, Viết và chấm Sáng kiến kinh nghiệm / Nghiên cứu khoa học (SKKN/NCKH), chấm bài học sinh, trò chơi trợ giảng, đóng góp học liệu, diễn đàn, tin tức và lớp học Zoom/Google Meet** thuộc các đợt mở rộng. Chấm bài và theo dõi tiến độ học sinh cần có thiết kế riêng về dữ liệu học sinh và bước giáo viên xác nhận kết quả trước khi triển khai.

## Giao diện, ngôn ngữ và quảng cáo

**Trên máy tính**, menu bên trái dẫn tới hai công cụ, tài liệu cá nhân và kho học liệu. Màn hình soạn có thể đặt biểu mẫu hoặc ma trận cạnh bản nháp để giáo viên đối chiếu. **Trên điện thoại**, cùng luồng thao tác xếp theo chiều dọc, mỗi chủ đề trong ma trận hiển thị thành một thẻ.

> **Thông tin đề → Ma trận → Duyệt câu hỏi → Xuất đề và đáp án**

Giao diện mặc định là tiếng Việt. Người dùng có thể đổi sang tiếng Anh và giữ nguyên công việc đang làm. Nhãn, hướng dẫn và thông báo lỗi có đủ hai bản ngữ. Ngôn ngữ đầu ra AI được chọn riêng, mặc định theo giao diện. Học liệu và nội dung giáo viên nhập giữ nguyên ngôn ngữ gốc.

Vị trí quảng cáo tương lai chỉ nằm trên **trang học liệu và hướng dẫn công khai**. Cấu hình ra mắt để các vị trí này tắt và thu gọn. Khi bật, mỗi vị trí có kích thước xác định để hạn chế xê dịch bố cục. Việc kích hoạt phụ thuộc vào mạng quảng cáo được chọn và cấu hình đồng ý tương ứng.

## Kiến trúc đề xuất

**Next.js App Router và TypeScript** phục vụ giao diện song ngữ, trang công khai và các thao tác trong workspace. **Supabase** cung cấp PostgreSQL, xác thực và lưu trữ tệp. Một tiến trình Node.js đọc hàng đợi để xử lý nhập tệp, gọi AI và xuất tài liệu. Giáo viên có thể tiếp tục làm việc trong lúc chờ và xem lại trạng thái sau khi tải lại trang. [Next.js](https://nextjs.org/docs/app/guides/internationalization) · [Supabase Database](https://supabase.com/docs/guides/database/overview) · [Supabase Queues](https://supabase.com/docs/guides/queues)

Phương án này được chọn vì PostgreSQL phù hợp với quan hệ giữa ngân hàng câu hỏi, ma trận và quyền tài khoản, còn tiến trình nền có thể tăng năng lực xử lý riêng. **Next.js + NestJS** cho phép phát hành backend độc lập nhưng thêm một dịch vụ phải vận hành. **Firebase + Firestore** là phương án khả thi nếu ưu tiên mô hình dữ liệu dạng tài liệu. Dự án ưu tiên mô hình quan hệ. [NestJS](https://docs.nestjs.com/techniques/queues) · [Firestore](https://firebase.google.com/docs/firestore/data-model)

- **AI và chi phí.** Mỗi công cụ có prompt và cấu trúc đầu ra theo phiên bản. Máy chủ kiểm tra cấu trúc, số câu và điểm trước khi lưu. Giáo viên duyệt nội dung chuyên môn. Hạn mức AI có thể cấu hình theo tài khoản. Gửi lại cùng yêu cầu sau lỗi mạng chỉ tạo một kết quả và tính hạn mức một lần.
- **Quyền truy cập và dữ liệu.** Mỗi workspace có một chủ sở hữu. PostgreSQL kiểm soát truy cập theo từng bản ghi và tệp riêng dùng liên kết tải có thời hạn. Giáo viên có thể xóa tệp và bản nháp. Bản đầu dùng tài liệu giảng dạy và yêu cầu loại bỏ thông tin nhận dạng học sinh trước khi tải lên. Khóa AI nằm ở máy chủ, nội dung gửi đi giới hạn theo tác vụ và nhật ký chỉ ghi trạng thái xử lý. [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Supabase Storage Access Control](https://supabase.com/docs/guides/storage/security/access-control)

## Tiêu chí nghiệm thu

- Hai luồng soạn giáo án và tạo đề chạy đầy đủ bằng cả hai ngôn ngữ ở chiều rộng 360, 390 và 1280 px. Các thao tác chính dùng được bằng bàn phím và giao diện tránh cuộn ngang toàn trang.
- Bộ đề kiểm thử khớp ma trận, tổng điểm và đáp án. Tệp DOCX/PDF mở được và hiển thị đúng dấu tiếng Việt. Giáo viên thử nghiệm ở hai môn xác nhận mẫu và bản nháp đủ để tiếp tục biên tập.
- Một tài khoản khác bị từ chối khi truy cập bản nháp hoặc tệp riêng. Lỗi AI giữ nguyên phần giáo viên đã nhập. Thử lại cùng yêu cầu không tạo bản nháp trùng hoặc trừ hai lượt.
- Trang công khai hướng tới ngưỡng Core Web Vitals tốt ở phân vị 75 trên PC và mobile, với LCP ≤ 2,5 giây, INP ≤ 200 mili giây và CLS ≤ 0,1. [Web Vitals](https://web.dev/articles/vitals)

## Các lựa chọn còn mở

Các lựa chọn còn mở là nhà cung cấp AI, nơi chạy tiến trình nền và hạn mức sử dụng cụ thể. Nhà cung cấp AI sẽ được chọn theo chất lượng trên bộ mẫu tiếng Việt và tiếng Anh, chi phí và điều kiện xử lý dữ liệu.
