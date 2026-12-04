import type { Metadata } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "./style.css";
import "./design-tokens.css";

export const metadata: Metadata = {
  title: "Giáo dục AI",
  description: "Công cụ hỗ trợ giáo viên soạn giáo án và tạo đề kiểm tra.",
};

export default function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
