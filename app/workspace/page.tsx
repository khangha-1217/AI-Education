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
            Giáo dục AI
          </a>
          <nav className={actions.navigation} aria-label={en ? "Workspace navigation" : "Điều hướng workspace"}>
            <a className={actions.navLink} href="/">{en ? "Home" : "Trang chủ"}</a>
            {profile && <a className={actions.navLink} href="#documents">{en ? "Documents" : "Tài liệu"}</a>}
            {profile && <a className={actions.navLink} href={"/workspace/questions?lang=" + (en ? "en" : "vi")}>{en ? "Question bank" : "Ngân hàng câu hỏi"}</a>}
            <a className={actions.navLink} href={"/library?lang=" + (en ? "en" : "vi")}>{en ? "Resources" : "Học liệu"}</a>
            {administrator && <a className={actions.navLink} href={"/library/admin?lang=" + (en ? "en" : "vi")}>{en ? "Manage content" : "Quản lý nội dung"}</a>}
          </nav>
        </div>
        <h1 className={styles.title}>
          {profile
            ? en
              ? "Your workspace"
              : "Không gian của bạn"
            : en
              ? "Complete your profile"
              : "Hoàn thiện hồ sơ"}
        </h1>
        <div className={`${styles.layout} ${profile ? styles.ready : styles.setup}`}>
          {profile && (
            <section className={`${surfaces.panel} ${styles.documents}`} id="documents">
              <h2 className={styles.sectionTitle}>{en ? "Documents" : "Tài liệu"}</h2>
              <p>{en ? "Create and manage questions for your tests." : "Tạo và quản lý câu hỏi cho đề kiểm tra."}</p>
              <a className={actions.primary} href={"/workspace/questions?lang=" + (en ? "en" : "vi")}>
                {en ? "Open question bank" : "Mở ngân hàng câu hỏi"}
              </a>
            </section>
          )}
          <div className={styles.settings}>
            <form className={`${surfaces.panel} ${styles.profileForm}`} action={saveProfile}>
              {profile && <h2 className={styles.sectionTitle}>{en ? "Profile" : "Hồ sơ"}</h2>}
              <label className={styles.field}>
                {en ? "Display name" : "Tên hiển thị"}
                <input
                  className={controls.control}
                  name="name"
                  defaultValue={profile?.display_name}
                  maxLength={100}
                  required
                />
              </label>
              <label className={styles.field}>
                {en ? "Language" : "Ngôn ngữ"}
                <Select name="lang" defaultValue={en ? "en" : "vi"}>
                  <option value="vi">Tiếng Việt</option>
                  <option value="en">English</option>
                </Select>
              </label>
              {params.status === "error" && (
                <p className={`${notices.notice} ${notices.error}`} role="alert">
                  {en ? "Could not save your profile." : "Chưa lưu được hồ sơ."}
                </p>
              )}
              <button className={actions.primary}>{en ? "Save profile" : "Lưu hồ sơ"}</button>
            </form>
            <form className={styles.signOut} action={signOut}>
              <input type="hidden" name="lang" value={en ? "en" : "vi"} />
              {params.status === "logout" && (
                <p className={`${notices.notice} ${notices.error}`} role="alert">
                  {en
                    ? "Could not sign out. Please try again."
                    : "Chưa đăng xuất được. Vui lòng thử lại."}
                </p>
              )}
              <button className={actions.secondary}>{en ? "Sign out" : "Đăng xuất"}</button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
