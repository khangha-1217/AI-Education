# AI Education

Không gian hỗ trợ giáo viên soạn giáo án, tạo đề kiểm tra, quản lý ngân hàng câu hỏi cá nhân và xem học liệu. Giáo viên có thể rà soát, chỉnh sửa nội dung AI tạo ra trước khi sử dụng.

Giao diện hỗ trợ tiếng Việt và tiếng Anh. Nội dung giao diện được lưu trong [`locales/vi.properties`](locales/vi.properties) và [`locales/en.properties`](locales/en.properties). Xem bản tiếng Anh tại [`README.en.md`](README.en.md).

## Tính năng

- Tạo dàn ý hoặc bản nháp giáo án đầy đủ với nhà cung cấp và model AI đã chọn.
- Chỉnh sửa, lưu và xuất giáo án ra tệp Word (`.docx`) hoặc PDF qua hàng đợi và liên kết tải riêng; tác vụ tạo nội dung AI được xếp hàng và áp dụng hạn mức theo tháng cho từng giáo viên.
- Lưu khóa AI riêng của giáo viên dưới dạng mã hóa trên máy chủ.
- Nhập câu hỏi từ DOCX và PDF có lớp văn bản; rà soát kết quả rồi chọn câu để thêm vào ngân hàng cá nhân.
- Lập ma trận đề từ câu hỏi đã lưu, yêu cầu AI gợi ý câu cho các ô còn thiếu theo ngôn ngữ đầu ra riêng, rà soát/duyệt trước khi đưa vào đề hoặc lưu tùy chọn vào ngân hàng, chỉnh sửa bản nháp đề, kiểm tra độ khớp ma trận và xuất hai tệp đề và đáp án/hướng dẫn chấm (DOCX/PDF).
- Xem học liệu và hướng dẫn công khai; quản trị viên có thể đăng và quản lý nội dung.
- Đăng nhập bằng email hoặc Google OAuth.

Để dùng công cụ AI, mỗi giáo viên cần tự cấu hình khóa API của nhà cung cấp được hỗ trợ. Hệ thống không cấp hạn mức mặc định; quản trị viên cấu hình số lượt mỗi tháng cho từng tài khoản.

## Công nghệ

- Next.js 16 App Router, React 19 và TypeScript
- CSS Modules và CSS custom properties cho hệ thống giao diện dùng chung
- Supabase Auth, PostgreSQL, Row Level Security, Storage và `pgmq`
- Worker Node.js xử lý tạo giáo án, gợi ý câu hỏi cho ma trận đề và trích xuất câu hỏi
- Mammoth, PDF.js và JSZip để xử lý tài liệu

## Bắt đầu nhanh

### Yêu cầu

- Node.js tương thích với các phiên bản dependency của dự án
- npm
- Một dự án Supabase để dùng xác thực và lưu trữ dữ liệu

### Cài đặt

```bash
git clone <repository-url>
cd <repository-directory>
npm install
```

Sao chép `.env.example` thành `.env.local` và điền tối thiểu các giá trị sau:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<supabase-publishable-key>
APP_ORIGIN=http://localhost:3000
```

Giữ thông tin bí mật trong `.env.local`; không commit chúng hoặc đưa khóa service role vào biến `NEXT_PUBLIC_`. Các cấu hình bổ sung cho AI và worker được mô tả bên dưới.

### Cấu hình Supabase

Chạy các migration SQL theo thứ tự trong dự án Supabase, theo hướng dẫn tại [`supabase/README.md`](supabase/README.md). Những tính năng sau phụ thuộc schema được tạo ở các migration trước. Nếu cần đăng nhập email hoặc Google, hãy cấu hình xác nhận email, Google OAuth và callback của ứng dụng tại `/auth/callback`.

Để dùng tính năng tạo giáo án bằng AI hoặc nhập tài liệu:

1. Tạo `AI_CREDENTIAL_ENCRYPTION_KEY` ngẫu nhiên, bí mật, dài 32 byte và mã hóa base64. Giữ cùng một giá trị cho ứng dụng web và các worker; nếu mất khóa, các khóa API giáo viên đã lưu sẽ không đọc được.
2. Chỉ cấu hình `SUPABASE_SERVICE_ROLE_KEY` cho các tiến trình worker riêng tư.
3. Áp dụng migration `006` đến `013` theo tài liệu. Hàng đợi dùng extension Supabase `pgmq`.
4. Thêm bản ghi hạn mức riêng cho từng giáo viên trong `ai_quota_limits`; hệ thống không tự tạo hạn mức tháng. Có ví dụ SQL trong `supabase/README.md`.
5. Có thể đặt `LLAMA_API_BASE_URL` thành URL HTTPS `/v1` đáng tin cậy cho dịch vụ Llama tự host tương thích OpenAI.

Giáo viên thêm khóa nhà cung cấp của mình tại `/workspace/ai-settings`. Không đưa khóa nhà cung cấp hoặc khóa service role vào mã nguồn, ticket hay tin nhắn.

### Chạy trên máy cá nhân

```bash
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000). Hãy dùng `localhost` xuyên suốt quá trình đăng nhập và kiểm thử; đổi qua lại giữa `localhost` và `127.0.0.1` có thể làm lỗi OAuth và cookie phiên.

Để chạy các tính năng nền, mở mỗi worker trong một terminal riêng:

```bash
npm run worker:lessons
npm run worker:exams
npm run worker:exports
npm run worker:imports
```

Worker đọc `.env.local` ở thư mục gốc của repository. Chỉ chạy worker cần thiết cho tính năng đang kiểm thử.

## Cách sử dụng

1. Tạo tài khoản bằng email hoặc Google, sau đó hoàn tất hồ sơ workspace.
2. Nếu dùng tính năng tạo giáo án, hãy thêm khóa nhà cung cấp AI và chọn model trong phần Cấu hình AI.
3. Tạo dàn ý hoặc giáo án đầy đủ, sau đó rà soát, chỉnh sửa và lưu nội dung.
4. Nhập DOCX hoặc PDF có lớp văn bản từ Ngân hàng câu hỏi, rà soát câu được trích xuất rồi chọn câu muốn lưu.
5. Lập ma trận đề từ ngân hàng câu hỏi và lưu bản nháp đề.
6. Xem học liệu trong thư viện công khai. Quản trị viên quản lý nội dung tại `/library/admin`.

PDF dạng ảnh không có lớp văn bản không thể tự trích xuất; luồng nhập có phương án dán văn bản. Giáo viên cần rà soát nội dung giáo dục do AI tạo trước khi sử dụng.

## Cấu trúc dự án

```text
app/                    Các route, trang, thành phần giao diện và style Next.js
  auth/                 Đăng nhập email và Google
  library/              Học liệu công khai và quản trị nội dung
  workspace/            Công cụ giáo viên: giáo án, câu hỏi, đề, cấu hình AI
  ui/                   Thành phần dùng chung cho biểu mẫu, nút, thông báo, bề mặt
lib/                    Supabase client và logic nghiệp vụ
locales/                Nội dung giao diện tiếng Việt và tiếng Anh
scripts/                Worker nền và loader cho file properties
supabase/migrations/    Migration schema, chính sách và hàng đợi
tests/                  Kiểm thử đơn vị, tích hợp và trình duyệt
```

Khi chỉnh sửa giao diện, dùng `design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md` làm nguồn chuẩn trực quan. Xem [`locales/README.md`](locales/README.md) để biết cách cập nhật nội dung giao diện.

## Lệnh phát triển

```bash
npm run typecheck       # Kiểm tra TypeScript
npm run test:ui         # Chạy bộ kiểm thử giao diện và logic
npm run build           # Tạo bản build production
npm run start           # Chạy bản build production
```

Một số kiểm thử trình duyệt cần ứng dụng đang chạy và Chrome. Xem các file test để biết biến môi trường tùy chọn.

## Đóng góp

Trước khi thay đổi ứng dụng, hãy đọc [`AGENTS.md`](AGENTS.md) và [`CODING_STANDARDS.md`](CODING_STANDARDS.md). Giữ nguyên hành vi và hợp đồng API hiện có, tuân theo hệ thống thiết kế khi sửa giao diện, và ghi thay đổi cơ sở dữ liệu bằng migration theo thứ tự. Khi tạo pull request, mô tả rõ thay đổi và các bước kiểm tra đã chạy.

Khi sửa nội dung giao diện, cập nhật cả hai file ngôn ngữ với cùng bộ khóa và placeholder tương ứng. Xem [`locales/README.md`](locales/README.md).

## Giấy phép

Hiện repository chưa có file giấy phép. Cho đến khi giấy phép được bổ sung, mọi quyền thuộc chủ sở hữu bản quyền; vui lòng liên hệ chủ dự án trước khi phân phối lại hoặc tái sử dụng repository này.
