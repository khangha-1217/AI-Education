import { redirect } from "next/navigation";
import { database } from "../../lib/supabase";
import { saveProfile, signOut } from "../auth/actions";
import { isAdmin } from "../../lib/publications";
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
    <main className="account workspace" lang={en ? "en" : "vi"}>
      <div className="accountBar">
        <a className="brand" href="/">
          <span className="brandIcon" aria-hidden="true">
            ✦
          </span>{" "}
          Giáo dục AI
        </a>
        <nav aria-label={en ? "Workspace navigation" : "Điều hướng workspace"}>
          <a href="/">{en ? "Home" : "Trang chủ"}</a>
          {profile && <a href="#documents">{en ? "Documents" : "Tài liệu"}</a>}
          {profile && <a href={"/workspace/questions?lang=" + (en ? "en" : "vi")}>{en ? "Question bank" : "Ngân hàng câu hỏi"}</a>}
          <a href={"/library?lang=" + (en ? "en" : "vi")}>{en ? "Resources" : "Học liệu"}</a>
          {administrator && <a href={"/library/admin?lang=" + (en ? "en" : "vi")}>{en ? "Manage content" : "Quản lý nội dung"}</a>}
        </nav>
      </div>
      <h1>
        {profile
          ? en
            ? "Your workspace"
            : "Không gian của bạn"
          : en
            ? "Complete your profile"
            : "Hoàn thiện hồ sơ"}
      </h1>
      {params.status === "error" && (
        <p role="alert">
          {en ? "Could not save your profile." : "Chưa lưu được hồ sơ."}
        </p>
      )}
      <div className="workspaceGrid">
        <form className="panel" action={saveProfile}>
          {profile && <h2>{en ? "Profile" : "Hồ sơ"}</h2>}
          <label>
            {en ? "Display name" : "Tên hiển thị"}
            <input
              name="name"
              defaultValue={profile?.display_name}
              maxLength={100}
              required
            />
          </label>
          <label>
            {en ? "Language" : "Ngôn ngữ"}
            <select name="lang" defaultValue={en ? "en" : "vi"}>
              <option value="vi">Tiếng Việt</option>
              <option value="en">English</option>
            </select>
          </label>
          <button>{en ? "Save profile" : "Lưu hồ sơ"}</button>
        </form>
        {profile && (
          <section className="panel" id="documents">
            <h2>{en ? "Documents" : "Tài liệu"}</h2>
            <p>{en ? "Create and manage questions for your tests." : "Tạo và quản lý câu hỏi cho đề kiểm tra."}</p>
            <a className="textLink" href={"/workspace/questions?lang=" + (en ? "en" : "vi")}>
              {en ? "Open question bank" : "Mở ngân hàng câu hỏi"}
            </a>
          </section>
        )}
      </div>
      <form action={signOut}>
        <input type="hidden" name="lang" value={en ? "en" : "vi"} />
        {params.status === "logout" && (
          <p role="alert">
            {en
              ? "Could not sign out. Please try again."
              : "Chưa đăng xuất được. Vui lòng thử lại."}
          </p>
        )}
        <button className="secondary">{en ? "Sign out" : "Đăng xuất"}</button>
      </form>
    </main>
  );
}
