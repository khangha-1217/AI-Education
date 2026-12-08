import { message } from "../../lib/i18n";
import { redirect } from "next/navigation";
import { database } from "../../lib/supabase";
import { saveProfile, signOut } from "../auth/actions";
import { isAdmin } from "../../lib/publications";
import actions from "../ui/actions.module.css";
import controls from "../ui/form-controls.module.css";
import notices from "../ui/notices.module.css";
import { Select } from "../ui/select";
import surfaces from "../ui/surfaces.module.css";
import styles from "./workspace.module.css";
export default async function Workspace({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; status?: string }>;
}) {
  const params = await searchParams;
  const db = await database();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/auth?lang=" + (params.lang === "en" ? "en" : "vi"));
  const { data: profile, error } = await db
    .from("workspaces")
    .select("display_name,language")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (error) throw error;
  const en = (profile?.language ?? params.lang) === "en";
  const administrator = await isAdmin();
  return (
    <main className={styles.main} lang={en ? "en" : "vi"}>
      <div className={styles.content}>
        <div className={styles.bar}>
          <a className={styles.brand} href="/">
            <span className={styles.brandIcon} aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2v20M2 12h20M5 5l14 14M19 5 5 19" />
              </svg>
            </span>
            {message(en ? "en" : "vi", "common.brand")}</a>
          <nav className={actions.navigation} aria-label={message(en ? "en" : "vi", "workspace.page.workspace_navigation")}>
            <a className={actions.navLink} href="/">{message(en ? "en" : "vi", "workspace.page.home")}</a>
            {profile && <a className={actions.navLink} href="#documents">{message(en ? "en" : "vi", "workspace.page.documents")}</a>}
            {profile && <a className={actions.navLink} href={"/workspace/questions?lang=" + (en ? "en" : "vi")}>{message(en ? "en" : "vi", "workspace.page.question_bank")}</a>}
            {profile && <a className={actions.navLink} href={"/workspace/lessons?lang=" + (en ? "en" : "vi")}>{message(en ? "en" : "vi", "workspace.page.lesson_plans")}</a>}
            {profile && <a className={actions.navLink} href={"/workspace/exams?lang=" + (en ? "en" : "vi")}>{message(en ? "en" : "vi", "workspace.page.exam_matrix")}</a>}
            {profile && <a className={actions.navLink} href={"/workspace/ai-settings?lang=" + (en ? "en" : "vi")}>{message(en ? "en" : "vi", "workspace.page.ai_settings")}</a>}
            <a className={actions.navLink} href={"/library?lang=" + (en ? "en" : "vi")}>{message(en ? "en" : "vi", "workspace.page.resources")}</a>
            {administrator && <a className={actions.navLink} href={"/library/admin?lang=" + (en ? "en" : "vi")}>{message(en ? "en" : "vi", "workspace.page.manage_content")}</a>}
          </nav>
        </div>
        <h1 className={styles.title}>
          {profile
            ? message(en ? "en" : "vi", "workspace.page.your_workspace")
            : message(en ? "en" : "vi", "workspace.page.complete_your_profile")}
        </h1>
        <div className={`${styles.layout} ${profile ? styles.ready : styles.setup}`}>
          {profile && (
            <section className={`${surfaces.panel} ${styles.documents}`} id="documents">
              <h2 className={styles.sectionTitle}>{message(en ? "en" : "vi", "workspace.page.documents")}</h2>
              <p>{message(en ? "en" : "vi", "workspace.page.no_documents_yet_create_and_manage_questions_for_your")}</p>
              <a className={actions.primary} href={"/workspace/questions?lang=" + (en ? "en" : "vi")}>
                {message(en ? "en" : "vi", "workspace.page.open_question_bank")}
              </a>
            </section>
          )}
          <div className={styles.settings}>
            <form className={`${surfaces.panel} ${styles.profileForm}`} action={saveProfile}>
              {profile && <h2 className={styles.sectionTitle}>{message(en ? "en" : "vi", "workspace.page.profile")}</h2>}
              <label className={styles.field}>
                {message(en ? "en" : "vi", "workspace.page.display_name")}
                <input
                  className={controls.control}
                  name="name"
                  defaultValue={profile?.display_name}
                  maxLength={100}
                  required
                />
              </label>
              <label className={styles.field}>
                {message(en ? "en" : "vi", "workspace.page.language")}
                <Select name="lang" defaultValue={en ? "en" : "vi"}>
                  <option value="vi">{message(en ? "en" : "vi", "common.language_vietnamese")}</option>
                  <option value="en">{message(en ? "en" : "vi", "common.language_english")}</option>
                </Select>
              </label>
              {params.status === "error" && (
                <p className={`${notices.notice} ${notices.error}`} role="alert">
                  {message(en ? "en" : "vi", "workspace.page.could_not_save_your_profile")}
                </p>
              )}
              <button className={actions.primary}>{message(en ? "en" : "vi", "workspace.page.save_profile")}</button>
            </form>
            <form className={styles.signOut} action={signOut}>
              <input type="hidden" name="lang" value={en ? "en" : "vi"} />
              {params.status === "logout" && (
                <p className={`${notices.notice} ${notices.error}`} role="alert">
                  {message(en ? "en" : "vi", "workspace.page.could_not_sign_out_please_try_again")}
                </p>
              )}
              <button className={actions.secondary}>{message(en ? "en" : "vi", "workspace.page.sign_out")}</button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
