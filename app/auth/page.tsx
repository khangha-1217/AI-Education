import Link from "next/link";
import { authenticate } from "./actions";
import actions from "../ui/actions.module.css";
import controls from "../ui/form-controls.module.css";
import notices from "../ui/notices.module.css";
import surfaces from "../ui/surfaces.module.css";
import styles from "./auth.module.css";
export default async function Auth({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; status?: string }>;
}) {
  const { lang, status } = await searchParams;
  const en = lang === "en";
  return (
    <main className={styles.main} lang={en ? "en" : "vi"}>
      <div className={styles.bar}>
        <Link className={styles.brand} href="/">
          <span className={styles.brandIcon} aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2v20M2 12h20M5 5l14 14M19 5 5 19" />
            </svg>
          </span>{" "}
          Giáo dục AI
        </Link>
        <Link
          className={actions.text}
          href={{
            pathname: "/auth",
            query: { lang: en ? "vi" : "en", status },
          }}
        >
          {en ? "Tiếng Việt" : "English"}
        </Link>
      </div>
      <section className={`${surfaces.panel} ${styles.panel}`}>
        <h1 className={styles.title}>{en ? "Teacher sign-in" : "Đăng nhập cho giáo viên"}</h1>
        {status && (
          <p className={`${notices.notice} ${status === "verify" ? notices.info : notices.error} ${styles.notice}`} role="status">
            {status === "verify"
              ? en
                ? "Check your email to verify your account."
                : "Hãy kiểm tra email để xác minh tài khoản."
              : en
                ? "Sign-in failed. Please try again."
                : "Đăng nhập chưa thành công. Vui lòng thử lại."}
          </p>
        )}
        <form className={styles.form} action={authenticate}>
          <input type="hidden" name="lang" value={en ? "en" : "vi"} />
          <label className={styles.field}>
            Email
            <input className={controls.control} required type="email" name="email" autoComplete="email" />
          </label>
          <label className={styles.field}>
            {en ? "Password" : "Mật khẩu"}
            <input
              className={controls.control}
              required
              type="password"
              name="password"
              autoComplete="current-password"
            />
          </label>
          <button className={`${actions.primary} ${styles.submit}`} name="method" value="signin">
            {en ? "Sign in" : "Đăng nhập"}
          </button>
          <button className={`${actions.secondary} ${styles.submit}`} name="method" value="signup">
            {en ? "Create account" : "Tạo tài khoản"}
          </button>
          <button
            className={`${actions.secondary} ${styles.submit}`}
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
