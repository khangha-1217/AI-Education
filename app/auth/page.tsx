import { message } from "../../lib/i18n";
import Link from "next/link";
import { authenticate } from "./actions";
import actions from "../ui/actions.module.css";
import { CredentialInput } from "./credential-input";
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
          {message(en ? "en" : "vi", "common.brand")}</Link>
        <Link
          className={actions.text}
          href={{
            pathname: "/auth",
            query: { lang: en ? "vi" : "en", status },
          }}
        >
          {message(en ? "en" : "vi", "auth.page.switch_language")}
        </Link>
      </div>
      <section className={`${surfaces.panel} ${styles.panel}`}>
        <h1 className={styles.title}>{message(en ? "en" : "vi", "auth.page.teacher_sign_in")}</h1>
        {status && (
          <p className={`${notices.notice} ${status === "verify" ? notices.info : notices.error} ${styles.notice}`} role="status">
            {status === "verify"
              ? message(en ? "en" : "vi", "auth.page.check_your_email_to_verify_your_account")
              : message(en ? "en" : "vi", "auth.page.sign_in_failed_please_try_again")}
          </p>
        )}
        <div className={styles.form}>
          <form className={styles.form} action={authenticate}>
            <input type="hidden" name="lang" value={en ? "en" : "vi"} />
            <label className={styles.field}>
              {message(en ? "en" : "vi", "common.email")}
              <CredentialInput name="email" language={en ? "en" : "vi"} />
            </label>
            <label className={styles.field}>
              {message(en ? "en" : "vi", "auth.page.password")}
              <CredentialInput name="password" language={en ? "en" : "vi"} />
            </label>
            <button className={`${actions.primary} ${styles.submit}`} name="method" value="signin">
              {message(en ? "en" : "vi", "auth.page.sign_in")}
            </button>
            <button className={`${actions.secondary} ${styles.submit}`} name="method" value="signup">
              {message(en ? "en" : "vi", "auth.page.create_account")}
            </button>
          </form>
          <form className={styles.form} action={authenticate}>
            <input type="hidden" name="lang" value={en ? "en" : "vi"} />
            <button
              className={`${actions.secondary} ${styles.submit}`}
              formNoValidate
              name="method"
              value="google"
            >
              {message(en ? "en" : "vi", "auth.page.continue_with_google")}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
