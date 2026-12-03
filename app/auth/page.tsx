import Link from "next/link";
import { authenticate } from "./actions";
export default async function Auth({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; status?: string }>;
}) {
  const { lang, status } = await searchParams;
  const en = lang === "en";
  return (
    <main className="account" lang={en ? "en" : "vi"}>
      <div className="accountBar">
        <Link className="brand" href="/">
          <span className="brandIcon" aria-hidden="true">
            ✦
          </span>{" "}
          Giáo dục AI
        </Link>
        <Link
          className="textLink"
          href={{
            pathname: "/auth",
            query: { lang: en ? "vi" : "en", status },
          }}
        >
          {en ? "Tiếng Việt" : "English"}
        </Link>
      </div>
      <section className="panel">
        <h1>{en ? "Teacher sign-in" : "Đăng nhập cho giáo viên"}</h1>
        {status && (
          <p role="status">
            {status === "verify"
              ? en
                ? "Check your email to verify your account."
                : "Hãy kiểm tra email để xác minh tài khoản."
              : en
                ? "Sign-in failed. Please try again."
                : "Đăng nhập chưa thành công. Vui lòng thử lại."}
          </p>
        )}
        <form action={authenticate}>
          <input type="hidden" name="lang" value={en ? "en" : "vi"} />
          <label>
            Email
            <input required type="email" name="email" autoComplete="email" />
          </label>
          <label>
            {en ? "Password" : "Mật khẩu"}
            <input
              required
              type="password"
              name="password"
              autoComplete="current-password"
            />
          </label>
          <button name="method" value="signin">
            {en ? "Sign in" : "Đăng nhập"}
          </button>
          <button className="secondary" name="method" value="signup">
            {en ? "Create account" : "Tạo tài khoản"}
          </button>
          <button
            className="secondary googleButton"
            formNoValidate
            name="method"
            value="google"
          >
            {en ? "Continue with Google" : "Tiếp tục với Google"}
          </button>
        </form>
      </section>
    </main>
  );
}
