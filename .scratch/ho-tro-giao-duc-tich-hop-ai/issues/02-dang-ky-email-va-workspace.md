# 02: Đăng ký email và mở workspace

**What to build:** Giáo viên đăng ký bằng email, xác minh, điền hồ sơ ngắn rồi vào workspace cá nhân. Workspace là điểm vào cho các luồng tài liệu, lịch sử và công cụ được triển khai trong các ticket sau.

**Blocked by:** [01 — Trang giới thiệu song ngữ](01-trang-gioi-thieu-song-ngu.md)

**Status:** ready-for-agent

[Đặc tả kỹ thuật](../spec.md)

## Tiêu chí nghiệm thu

- [ ] Luồng đăng ký, xác minh email, đăng nhập và thoát tài khoản chạy được. Trạng thái xác minh và lỗi có phản hồi bằng tiếng Việt và tiếng Anh.
- [ ] Sau khi xác minh và hoàn thành hồ sơ, giáo viên thấy workspace của mình. Đăng nhập lại mở đúng workspace và giữ hồ sơ đã lưu.
- [ ] Mỗi workspace có một chủ sở hữu. Khách và tài khoản khác bị từ chối khi truy cập workspace của giáo viên dù truy cập trực tiếp. Quyền được kiểm tra ở máy chủ và ở bản ghi PostgreSQL.
- [ ] Workspace có điều hướng phù hợp cho PC và mobile, trạng thái tài liệu trống và thiết lập ngôn ngữ giao diện.
- [ ] Kiểm thử luồng đăng ký và quyền truy cập qua trình duyệt với khách và hai tài khoản.
