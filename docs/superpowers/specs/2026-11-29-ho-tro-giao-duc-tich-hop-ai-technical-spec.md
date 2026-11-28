# Đặc tả kỹ thuật — Hỗ trợ Giáo dục tích hợp AI

Bản đặc tả ngày 29/11/2026, dựa trên thiết kế đã duyệt ngày 28/11/2026. [Thiết kế đã duyệt](./2026-11-28-ho-tro-giao-duc-tich-hop-ai-design.md) · [Tài liệu yêu cầu gốc](<../../../SPF/Hỗ trợ Giáo dục tích hợp AI.docx>)

## 1. Bối cảnh và vấn đề

Giáo viên cần soạn giáo án theo mẫu, tập hợp câu hỏi và kiểm tra đề theo ma trận trước khi sử dụng. Tài liệu nguồn có thể nằm rải rác trong các tệp Word và PDF. Một bản nháp do AI tạo chỉ hữu ích khi giáo viên có thể kiểm tra, chỉnh sửa, lưu lại và xuất thành tệp dùng được trong công việc. Nhu cầu này có cả trên máy tính lẫn điện thoại.

Khách cần xem học liệu và hướng dẫn trước khi quyết định đăng ký. Bản nháp, ngân hàng câu hỏi và tệp nguồn của mỗi giáo viên cần được bảo vệ theo quyền sở hữu.

## 2. Giải pháp và phạm vi bản ra mắt

Bản ra mắt cung cấp hai luồng hoàn chỉnh từ nhập liệu đến xuất tệp — **soạn giáo án** và **tạo đề ôn tập hoặc kiểm tra theo ma trận**. Giáo viên làm việc trong không gian riêng, giữ quyền quyết định nội dung cuối cùng và có thể tải Word hoặc PDF. Khách xem, tải học liệu và đọc hướng dẫn do quản trị viên xuất bản. Giao diện hỗ trợ tiếng Việt và tiếng Anh. Hai môn thử nghiệm chuyên môn là **Ngữ văn và Tiếng Anh THCS**.

| Khu vực | Phạm vi |
| --- | --- |
| Công khai | Trang giới thiệu, kho học liệu, bài hướng dẫn, đăng ký và đăng nhập |
| Không gian làm việc | Hồ sơ, giáo án, đề kiểm tra, ngân hàng câu hỏi, bản nháp, lịch sử và tệp cá nhân |
| Quản trị | Tạo, sửa, xuất bản và gỡ học liệu hoặc bài hướng dẫn |
| Chuẩn bị quảng cáo | Cấu hình vị trí trên trang học liệu và hướng dẫn công khai, tắt khi ra mắt |

## 3. Câu chuyện người dùng

### Khách và tài khoản

1. Là khách, tôi muốn xem hai công cụ chính ngay trên trang giới thiệu để biết website hỗ trợ công việc nào.
2. Là khách, tôi muốn xem và tải học liệu đã xuất bản để tham khảo trước khi đăng ký.
3. Là khách, tôi muốn đọc hướng dẫn để biết cách chuẩn bị đầu vào và duyệt bản nháp AI.
4. Là giáo viên, tôi muốn đăng ký và đăng nhập bằng email có xác minh để truy cập tài liệu cá nhân.
5. Là giáo viên, tôi muốn đăng ký và đăng nhập bằng Google để dùng tài khoản sẵn có.
6. Là giáo viên, tôi muốn hoàn thành hồ sơ ngắn sau đăng ký để bắt đầu làm việc.

### Giáo án

7. Là giáo viên, tôi muốn nhập môn, lớp, chủ đề, số tiết và mục tiêu để bản nháp bám sát bài dạy.
8. Là giáo viên, tôi muốn xem nguồn và phiên bản của mẫu để biết cấu trúc đang áp dụng.
9. Là giáo viên, tôi muốn tạo dàn ý để có thể phát triển kế hoạch bài dạy theo cách riêng.
10. Là giáo viên, tôi muốn tạo giáo án đầy đủ để có bản nháp gồm phần chuẩn bị và các hoạt động dạy học, luyện tập, vận dụng.
11. Là giáo viên, tôi muốn chỉnh từng phần của giáo án để điều chỉnh nội dung theo lớp mình dạy.
12. Là giáo viên, tôi muốn tải giáo án dạng DOCX hoặc PDF để chỉnh tiếp hoặc sử dụng trong công việc.

### Ngân hàng câu hỏi và đề kiểm tra

13. Là giáo viên, tôi muốn nhập câu hỏi thủ công để xây dựng ngân hàng riêng.
14. Là giáo viên, tôi muốn trích câu hỏi từ DOCX hoặc PDF có lớp văn bản để tái sử dụng tài liệu sẵn có.
15. Là giáo viên, tôi muốn xem, sửa và chọn từng câu đã trích trước khi lưu để kiểm soát nội dung vào ngân hàng.
16. Là giáo viên, tôi muốn thấy hướng dẫn dán văn bản khi tệp là PDF scan và biết khi nào cần bổ sung hình hoặc công thức để xử lý tài liệu nguồn.
17. Là giáo viên, tôi muốn đặt số câu và điểm theo chủ đề, dạng câu và mức độ nhận thức để đề đúng mục tiêu đánh giá.
18. Là giáo viên, tôi muốn hệ thống chọn câu phù hợp từ ngân hàng để tận dụng nội dung đã duyệt.
19. Là giáo viên, tôi muốn thấy ô còn thiếu và có thể yêu cầu AI gợi ý để hoàn thiện đề.
20. Là giáo viên, tôi muốn duyệt hoặc sửa câu gợi ý để kiểm soát chất lượng câu AI tạo.
21. Là giáo viên, tôi muốn sửa đề, đáp án và hướng dẫn chấm để hoàn thiện nội dung trước khi sử dụng.
22. Là giáo viên, tôi muốn lưu đề đang dở và thấy sai lệch cụ thể so với ma trận để sửa sau.
23. Là giáo viên, tôi muốn xuất đề và đáp án hoặc hướng dẫn chấm thành tệp riêng để phân phối đúng đối tượng.

### Workspace, lỗi và quyền riêng tư

24. Là giáo viên, tôi muốn bản nháp tự lưu và có thể mở lại từ lịch sử để tiếp tục công việc.
25. Là giáo viên, tôi muốn xem lại trạng thái yêu cầu sau khi tải lại trang để biết khi nào có kết quả.
26. Là giáo viên, tôi muốn giữ nội dung đã nhập khi xử lý lỗi để có thể thử lại.
27. Là giáo viên, tôi muốn hệ thống nhận ra yêu cầu gửi lại sau lỗi mạng để tránh bản nháp trùng và mất thêm hạn mức.
28. Là giáo viên, tôi muốn quản lý và xóa bản nháp hoặc tệp riêng để kiểm soát tài liệu đã lưu.
29. Là giáo viên, tôi muốn người dùng khác bị từ chối khi truy cập tài liệu cá nhân để giữ riêng ngân hàng câu hỏi, đề và giáo án.
30. Là quản trị viên, tôi muốn quản lý học liệu và hướng dẫn công khai để người dùng thấy nội dung đã được chọn lọc.

### Thiết bị, ngôn ngữ và quảng cáo

31. Là giáo viên, tôi muốn dùng trọn vẹn hai công cụ trên máy tính và điện thoại để làm việc trên thiết bị đang có.
32. Là giáo viên, tôi muốn đổi ngôn ngữ giao diện mà vẫn giữ công việc đang làm để tiếp tục tại đúng bước.
33. Là giáo viên, tôi muốn chọn ngôn ngữ đầu ra AI riêng với ngôn ngữ giao diện để có thể soạn đề tiếng Anh từ giao diện tiếng Việt.
34. Là khách, tôi muốn trang học liệu hiển thị ổn định để đọc và tải tài liệu mà không bị xê dịch bố cục.
35. Là đơn vị vận hành, tôi muốn có tùy chọn bật vị trí quảng cáo trên các trang công khai phù hợp để có thể tích hợp quảng cáo sau này.

## 4. Quyết định kỹ thuật

Các hợp đồng, quy tắc nhất quán và cách xử lý lỗi dưới đây cụ thể hóa thiết kế đã duyệt cho bản ra mắt.

### 4.1. Kiến trúc và ranh giới mô-đun

| Thành phần | Trách nhiệm |
| --- | --- |
| **Ứng dụng Next.js App Router và TypeScript** | Phục vụ trang công khai và giao diện song ngữ. Xác thực và kiểm tra quyền ở máy chủ. Kiểm tra dữ liệu vào, quản lý bản nháp, ma trận, quyền xuất bản, hạn mức và trạng thái tác vụ. |
| **Supabase** | Auth cho đăng nhập, PostgreSQL cho dữ liệu nghiệp vụ, Storage cho tệp và Queues để chuyển công việc sang tiến trình nền. |
| **Tiến trình nền Node.js** | Đọc hàng đợi, trích văn bản, gọi nhà cung cấp AI, kiểm tra đầu ra và dựng tệp DOCX/PDF. Ghi kết quả theo mã tác vụ. |
| **Nhà cung cấp AI** | Nhận đầu vào tối thiểu cho từng công cụ và trả nội dung dự thảo có cấu trúc. Ứng dụng quản lý phiên bản prompt và kiểm tra đầu ra. |

Chọn PostgreSQL vì ngân hàng câu hỏi, ma trận, quyền tài khoản và tác vụ có quan hệ rõ. Tiến trình nền có thể mở rộng riêng với lưu lượng nhập tệp, AI và xuất tài liệu. Backend NestJS riêng cho phép phát hành dịch vụ API độc lập và tăng thêm phần vận hành. Firestore dùng dữ liệu dạng tài liệu, còn thiết kế đã duyệt chọn mô hình quan hệ. [Next.js App Router](https://nextjs.org/docs/app) · [Supabase Database](https://supabase.com/docs/guides/database/overview) · [Supabase Queues](https://supabase.com/docs/guides/queues) · [NestJS](https://docs.nestjs.com/techniques/queues) · [Firestore](https://firebase.google.com/docs/firestore/data-model)

### 4.2. Tác nhân và quyền truy cập

| Tác nhân | Quyền nghiệp vụ |
| --- | --- |
| Khách | Xem nội dung đã xuất bản, tải học liệu công khai, đăng ký và đăng nhập |
| Giáo viên | Dùng công cụ AI theo hạn mức. Xem, sửa, tải và xóa tài liệu của workspace do mình sở hữu. |
| Quản trị viên | Quản lý vòng đời nội dung công khai. Quyền truy cập workspace riêng vẫn dựa trên quyền sở hữu. |
| Tiến trình nền | Đọc đúng đầu vào và ghi đúng đầu ra của tác vụ đã được máy chủ xác thực, trong phạm vi tài liệu và workspace được giao |

Máy chủ lấy danh tính từ phiên xác thực và kiểm tra quyền trước khi đọc tài liệu, nhận tác vụ hoặc cấp liên kết tải tệp riêng có thời hạn. Chính sách Row-Level Security bảo vệ bản ghi theo chủ sở hữu. Tệp riêng nằm trong vùng lưu trữ riêng và dùng chính sách truy cập tương ứng. Nếu một tài liệu bị xóa trong lúc xử lý, tác vụ kết thúc mà không khôi phục tài liệu. [Supabase Row-Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Supabase Storage Access Control](https://supabase.com/docs/guides/storage/security/access-control)

### 4.3. Mô hình dữ liệu logic

| Thực thể | Thông tin và quan hệ cần giữ |
| --- | --- |
| Hồ sơ giáo viên và workspace | Hồ sơ gắn với danh tính xác thực. Mỗi workspace có một chủ sở hữu và gắn với thiết lập ngôn ngữ giao diện. |
| Mẫu giáo án | Môn, khối lớp hoặc phạm vi áp dụng, cấu trúc mục, nguồn tham chiếu và phiên bản. Bản nháp ghi mẫu và phiên bản đã dùng. |
| Bản nháp giáo án | Thông tin bài dạy, chế độ dàn ý hoặc đầy đủ, ngôn ngữ nội dung, các mục chỉnh sửa, phiên bản lưu và thời điểm cập nhật |
| Câu hỏi trong ngân hàng | Workspace, chủ đề, dạng câu, mức độ, nội dung, phương án trả lời khi có, đáp án hoặc hướng dẫn chấm. Câu nhập từ tệp hoặc do AI gợi ý cần giáo viên duyệt trước khi đưa vào ngân hàng. |
| Bản nháp đề và ma trận | Thông tin đề, các ô theo chủ đề, dạng câu và mức độ, số câu và điểm mục tiêu, nội dung đề và đáp án đang biên tập. Đề giữ nội dung câu tại thời điểm đưa vào để việc sửa câu trong ngân hàng không thay đổi đề đã lưu. |
| Tệp riêng | Workspace, loại tệp nguồn hoặc tệp xuất, vị trí lưu, tên tải xuống và liên kết đến bản nháp hoặc tác vụ khi có |
| Tác vụ và hạn mức | Chủ sở hữu, loại tác vụ, mã yêu cầu, tài nguyên đích, trạng thái, mã lỗi, tham chiếu kết quả và lượt AI đã ghi nhận |
| Học liệu và hướng dẫn | Tiêu đề, nội dung, ngôn ngữ, tệp công khai khi có, trạng thái xuất bản |

### 4.4. Hợp đồng thao tác

| Thao tác | Đầu vào và kết quả quan sát được |
| --- | --- |
| Tạo bản nháp AI | Máy chủ kiểm tra quyền, hạn mức và trường bắt buộc. Yêu cầu được xác nhận khi mã tác vụ và thông tin đưa vào hàng đợi đã được lưu, để có thể tiếp tục xử lý sau sự cố. Gửi lại cùng mã và cùng đầu vào nhận lại tác vụ đã tạo. Nếu tái sử dụng mã với đầu vào khác, máy chủ báo xung đột và giao diện tạo mã mới. |
| Theo dõi và thử lại tác vụ | Chủ sở hữu thấy một trong các trạng thái chờ xử lý, đang xử lý, thành công hoặc lỗi. Thành công trả tham chiếu đến bản nháp, danh sách câu chờ duyệt hoặc tệp xuất. Lỗi trả mã để giao diện hiển thị lý do và cách xử lý bằng ngôn ngữ đang dùng. Chủ sở hữu có thể yêu cầu chạy lại tác vụ gặp lỗi tạm thời với cùng mã yêu cầu. |
| Lưu bản nháp | Máy chủ kiểm tra phiên bản mà người dùng đang sửa. Khi có xung đột giữa hai lượt chỉnh, giao diện giữ nội dung vừa nhập và cho người dùng xem bản mới nhất trước khi lưu lại. |
| Nhập tệp câu hỏi | Tệp DOCX hoặc PDF có lớp văn bản trả về danh sách ứng viên để xem, sửa và chọn lưu. Với PDF scan, luồng hiển thị lựa chọn dán văn bản. Khi phát hiện phần cần hình hoặc công thức, giao diện đánh dấu để giáo viên bổ sung. |
| Tạo đề theo ma trận | Hệ thống chọn từ ngân hàng cá nhân theo các ô đã khai báo, trả đề nháp và liệt kê ô còn thiếu. AI chỉ đề xuất bổ sung khi giáo viên yêu cầu. |
| Xuất tài liệu | Giáo viên yêu cầu DOCX hoặc PDF từ phiên bản đã lưu. Đề được kiểm tra trước khi xếp hàng xuất. Kết quả có tệp đề và tệp đáp án hoặc hướng dẫn chấm riêng. |
| Xóa tài liệu hoặc gỡ nội dung công khai | Giáo viên xóa tệp hoặc bản nháp thuộc workspace của mình. Quản trị viên gỡ học liệu hoặc hướng dẫn khỏi khu vực công khai. Hệ thống ngừng cấp quyền tải qua ứng dụng đối với tài nguyên đã xóa hoặc đã gỡ. |

### 4.5. Quy tắc nội dung và nhất quán

- **Giáo án.** Giáo viên nhập môn, lớp, chủ đề, số tiết và mục tiêu. Mẫu đầy đủ bao gồm mục tiêu, chuẩn bị, hoạt động dạy học, luyện tập và vận dụng. Mẫu THCS tham chiếu Công văn 5512. Giáo viên tham gia thử nghiệm xem lại mẫu Ngữ văn và Tiếng Anh trước khi phát hành. [Tài liệu tham chiếu của Bộ GD&ĐT](https://moet.gov.vn/content/tintuc/lists/news/Attachments/8392/3-tai-lieu-huong-dan-mon-ngu-van.pdf)
- **Ma trận.** Mỗi ô thuộc một chủ đề, một dạng câu và một trong bốn mức nhận biết, thông hiểu, vận dụng, vận dụng cao. Ô có số câu và điểm mục tiêu. Đề có thể phối hợp trắc nghiệm và tự luận. Câu trắc nghiệm có đáp án hợp lệ. Câu tự luận có hướng dẫn chấm.
- **Kiểm tra đề.** Máy chủ so sánh số câu và điểm theo từng ô, tổng điểm đề và mức độ đầy đủ của đáp án hoặc hướng dẫn chấm. Bản nháp có thể được lưu trong lúc còn sai lệch. Khi yêu cầu xuất, giáo viên thấy những ô hoặc câu cần sửa. Bản xuất chính thức yêu cầu đề khớp ma trận và các câu AI trong đề đã được giáo viên duyệt.
- **Kết quả AI.** Mỗi công cụ có phiên bản prompt và cấu trúc đầu ra riêng. Tiến trình nền kiểm tra cấu trúc trước khi lưu kết quả. Giáo viên chịu trách nhiệm rà soát nội dung câu hỏi, đáp án và tính phù hợp với bài dạy. Yêu cầu hoàn thành trong lúc bản nháp đã được sửa chỉ cung cấp kết quả để người dùng xem, giữ phần đã chỉnh.
- **Xử lý lại và hạn mức.** Một tác vụ AI thành công ghi nhận tối đa một kết quả và một lượt sử dụng. Việc lưu kết quả, ghi nhận hạn mức và hoàn tất trạng thái phải nhất quán khi có lỗi hoặc hai tiến trình nhận cùng công việc. Tác vụ thất bại giữ nguyên đầu vào của giáo viên và giải phóng phần hạn mức đã giữ.
- **Tệp và dữ liệu gửi AI.** Máy chủ kiểm tra loại và kích thước tệp trước khi đưa vào xử lý. Nội dung trích từ tệp được xem là dữ liệu đầu vào. Giáo viên được nhắc loại bỏ thông tin nhận dạng học sinh trước khi tải lên. Khóa AI ở máy chủ. Tác vụ chỉ chuyển nội dung cần thiết cho nhà cung cấp AI và nhật ký xử lý chỉ ghi trạng thái cùng mã lỗi.

### 4.6. Giao diện, hiệu năng và vị trí quảng cáo

- **Máy tính.** Menu bên dẫn đến hai công cụ, tài liệu cá nhân và kho học liệu. Biểu mẫu hoặc ma trận có thể đặt cạnh bản nháp để đối chiếu.
- **Điện thoại.** Các bước xếp theo chiều dọc. Mỗi chủ đề trong ma trận là một thẻ. Luồng chính dùng được ở 360 và 390 px, với nhãn trường rõ ràng, thao tác được bằng bàn phím và không cuộn ngang toàn trang.
- **Bản địa hóa.** Tiếng Việt là mặc định. Nhãn, hướng dẫn và lỗi có bản tiếng Việt và tiếng Anh. Đổi giao diện giữ bản nháp và bước đang làm. Khi tạo tài liệu mới, ngôn ngữ AI mặc định theo giao diện và có thể chọn riêng. Nội dung do giáo viên nhập và học liệu giữ ngôn ngữ gốc.
- **Hiệu năng.** Trang công khai có thể dùng bộ nhớ đệm dùng chung. Phản hồi chứa tài liệu cá nhân phải tuân theo quyền của phiên và tránh bộ nhớ đệm dùng chung. Nhập tệp, AI và xuất tệp chạy nền để giao diện tiếp tục phản hồi trong lúc chờ.
- **Quảng cáo.** Chỉ cấu hình vị trí trong bố cục trang học liệu và hướng dẫn công khai. Khi tắt, vị trí thu gọn. Khi được bật ở đợt mở rộng, kích thước vùng hiển thị được xác định trước. Kích hoạt phụ thuộc vào mạng quảng cáo và cấu hình đồng ý tương ứng.

## 5. Kiểm thử và nghiệm thu

Ưu tiên kiểm thử từ trình duyệt qua các luồng mà khách, giáo viên và quản trị viên thực sự dùng. Kiểm tra tại ranh giới ứng dụng và tiến trình nền cho trường hợp trùng yêu cầu hoặc xử lý đồng thời. Dùng đầu ra AI cố định để tái hiện lỗi trong kiểm thử tự động và dùng giáo viên thử nghiệm để đánh giá chất lượng nội dung thật. Workspace hiện có tài liệu thiết kế và yêu cầu, nên các tình huống dưới đây là bộ tiêu chí kiểm thử ban đầu.

| Khu vực | Tiêu chí nghiệm thu |
| --- | --- |
| Tài khoản và quyền | Đăng nhập bằng email đã xác minh hoặc Google và hoàn thành hồ sơ. Tài khoản B bị từ chối khi đọc, sửa, xóa, theo dõi tác vụ hay yêu cầu tải tài liệu riêng của A. Khách chỉ mở được nội dung công khai đã xuất bản. |
| Giáo án | Tạo được dàn ý và giáo án đầy đủ, chỉnh và mở lại bản nháp, xuất DOCX/PDF. Mẫu hiển thị nguồn và phiên bản. Giáo viên thử nghiệm ở hai môn xác nhận mẫu và đầu ra đủ để tiếp tục biên tập. |
| Nhập câu hỏi | Tệp mẫu DOCX/PDF có văn bản tạo danh sách chờ duyệt. Câu được chọn xuất hiện trong ngân hàng sau khi lưu. PDF scan hiển thị cách dán văn bản. Tệp không phù hợp trả lý do xử lý được. |
| Ma trận và xuất đề | Các đề mẫu khớp số câu, tổng điểm, đáp án hoặc hướng dẫn chấm. Khi chỉnh làm lệch ma trận hoặc còn câu AI chờ duyệt, lưu nháp vẫn hoạt động. Sau khi sửa và duyệt, đề và đáp án tải thành tệp riêng. DOCX/PDF mở được và hiển thị đúng dấu tiếng Việt. |
| Lưu, lỗi và hạn mức | Tải lại trang thấy trạng thái tác vụ. Lỗi AI hoặc lỗi lưu giữ phần đã nhập. Hai yêu cầu gửi cùng lúc với cùng mã chỉ cho một kết quả và một lượt khi thành công. Xóa tài liệu khi tác vụ đang chạy không làm tài liệu xuất hiện trở lại. |
| Song ngữ và responsive | Chạy trọn hai luồng ở 360, 390 và 1280 px với cả hai ngôn ngữ. Dùng được bàn phím, tránh cuộn ngang toàn trang. Đổi giao diện trong lúc chỉnh sửa giữ nguyên nội dung. Tiếng Anh có thể được chọn làm đầu ra từ giao diện tiếng Việt. |
| Kho học liệu và quảng cáo | Xuất bản và gỡ nội dung tác động đến khả năng xem và tải qua trang công khai. Khi vị trí quảng cáo tắt, trang không dành khoảng trống cho vị trí đó. |
| Hiệu năng | Trang công khai hướng tới LCP ≤ 2,5 giây, INP ≤ 200 mili giây và CLS ≤ 0,1 ở phân vị 75, đánh giá riêng trên máy tính và điện thoại khi có đủ dữ liệu thực tế. Kiểm tra trong môi trường thử nghiệm để phát hiện hồi quy trước khi phát hành. [Web Vitals](https://web.dev/articles/vitals) |

## 6. Phạm vi các đợt mở rộng

- **Tài khoản và doanh thu.** Đăng nhập số điện thoại, gói VIP, thanh toán tự động và tích hợp mạng quảng cáo.
- **Công cụ chuyên môn.** Viết và chấm sáng kiến kinh nghiệm hoặc nghiên cứu khoa học, chấm bài tập và bài thi học sinh, trò chơi và ứng dụng trợ giảng tương tác. OCR và nhập có bảo toàn bố cục hoặc thành phần đa phương tiện cũng thuộc đợt mở rộng.
- **Học liệu và cộng đồng.** Đóng góp học liệu từ cộng đồng, diễn đàn với bài đăng, bình luận và lượt thích, chuyên mục tin tức.
- **Lớp học.** Tạo phòng Zoom/Google Meet, quản lý lớp và tiến độ học sinh. Chấm bài và theo dõi tiến độ cần đặc tả riêng về dữ liệu học sinh và bước giáo viên xác nhận kết quả.

## 7. Ghi chú và quyết định còn mở

| Quyết định | Căn cứ để chốt |
| --- | --- |
| Nhà cung cấp và mô hình AI | Chất lượng trên bộ mẫu Ngữ văn và Tiếng Anh, chi phí và điều kiện xử lý dữ liệu |
| Hạ tầng chạy tiến trình nền | Khả năng xử lý nhập và xuất tệp, giới hạn thời gian, tải đồng thời và chi phí vận hành |
| Hạn mức AI và tệp | Chi phí đo được, dung lượng và nhu cầu của giáo viên thử nghiệm. Cấu hình phải cho phép điều chỉnh hạn mức theo tài khoản. |
| Mẫu nghiệp vụ cụ thể | Giáo viên thử nghiệm xác nhận phiên bản mẫu, dữ liệu mẫu và tài liệu tham chiếu áp dụng cho từng môn. |
