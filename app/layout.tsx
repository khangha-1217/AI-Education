import type { Metadata } from "next";
import { message } from "../lib/i18n";
import "@fontsource-variable/plus-jakarta-sans";
import "./style.css";
import "./design-tokens.css";

export const metadata: Metadata = {
  title: message("vi", "metadata.title"),
  description: message("vi", "metadata.description"),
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
