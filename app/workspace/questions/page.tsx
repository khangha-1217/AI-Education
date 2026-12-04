import Link from "next/link";
import { redirect } from "next/navigation";
import { database } from "../../../lib/supabase";
import type { Question } from "../../../lib/questions";
import { deleteQuestion } from "./actions";
import { QuestionForm } from "./question-form";

export default async function QuestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; lang?: string; status?: string }>;
}) {
  const params = await searchParams;
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect(`/auth?lang=${params.lang === "en" ? "en" : "vi"}`);
  const { data: profile, error: profileError } = await db.from("workspaces")
    .select("language").eq("owner_id", user.id).maybeSingle();
  if (profileError) throw profileError;
  if (!profile) redirect("/workspace");

  const en = (params.lang ?? profile.language) === "en";
  const lang = en ? "en" : "vi";
  const { data, error } = await db.from("question_bank")
    .select("id,topic,kind,difficulty,prompt,options,answer_index,grading_guide")
    .eq("owner_id", user.id).order("updated_at", { ascending: false });
  if (error) throw error;
  const items = (data ?? []) as Question[];
  const editing = items.find((item) => item.id === params.id) ?? null;
  const status = params.status === "saved" ? (en ? "Question saved." : "Đã lưu câu hỏi.")
    : params.status === "deleted" ? (en ? "Question deleted." : "Đã xóa câu hỏi.")
    : null;

  return (
    <main className="account workspace" lang={lang}>
      <div className="accountBar">
        <Link href={`/workspace?lang=${lang}`}>{en ? "Workspace" : "Không gian làm việc"}</Link>
        <Link href={`/workspace/questions?lang=${en ? "vi" : "en"}${editing ? `&id=${editing.id}` : ""}`}>
          {en ? "Tiếng Việt" : "English"}
        </Link>
      </div>
      <h1>{en ? "Question bank" : "Ngân hàng câu hỏi"}</h1>
      {status && <p role="status">{status}</p>}
      {params.id && !editing && <p role="alert">{en ? "Question not found." : "Không tìm thấy câu hỏi."}</p>}
      {(params.status === "error" || params.status === "missing") && (
        <p role="alert">{en ? "Could not delete this question." : "Không thể xóa câu hỏi này."}</p>
      )}
      <div className="workspaceGrid">
        <QuestionForm key={editing?.id ?? "new"} editing={editing} en={en} />
        <section className="panel questionList">
          <div className="questionListHead">
            <h2>{en ? "Saved questions" : "Câu hỏi đã lưu"}</h2>
            {editing && <Link className="textLink" href={`/workspace/questions?lang=${lang}`}>
              {en ? "New question" : "Câu hỏi mới"}
            </Link>}
          </div>
          {items.length === 0 && <p>{en ? "No questions yet." : "Chưa có câu hỏi nào."}</p>}
          {items.map((item) => (
            <article className="adminItem" key={item.id}>
              <Link href={`/workspace/questions?id=${item.id}&lang=${lang}`}>{item.prompt}</Link>
              <p>{item.topic} · {item.kind === "essay" ? (en ? "Essay" : "Tự luận") : (en ? "Multiple choice" : "Trắc nghiệm")}</p>
              <form action={deleteQuestion}>
                <input type="hidden" name="id" value={item.id} />
                <input type="hidden" name="lang" value={lang} />
                <button className="secondary">{en ? "Delete" : "Xóa"}</button>
              </form>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
