import Link from "next/link";
import { database } from "../../lib/supabase";
import type { Publication } from "../../lib/publications";
import { AdPlacement } from "./ad-placement";

export default async function Library({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const { lang } = await searchParams;
  const en = lang === "en";
  const db = await database();
  const { data, error } = await db
    .from("publications")
    .select("id,kind,language,title,body,file_name,file_path,published")
    .eq("published", true)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  const items = (data ?? []) as Publication[];
  return (
    <main className="account workspace" lang={en ? "en" : "vi"}>
      <div className="accountBar">
        <Link className="brand" href="/">
          ✦ Giáo dục AI
        </Link>
        <Link href={"/library?lang=" + (en ? "vi" : "en")}>
          {en ? "Tiếng Việt" : "English"}
        </Link>
      </div>
      <h1>{en ? "Resources and guides" : "Học liệu và hướng dẫn"}</h1>
      <AdPlacement language={en ? "en" : "vi"} />
      <div className="cards">
        {items.map((item) => (
          <article className="card" key={item.id}>
            <span className="eyebrow">
              {item.kind === "guide"
                ? en
                  ? "Guide"
                  : "Hướng dẫn"
                : en
                  ? "Resource"
                  : "Học liệu"}{" "}
              · {item.language.toUpperCase()}
            </span>
            <h2>
              <Link
                href={"/library/" + item.id + "?lang=" + (en ? "en" : "vi")}
              >
                {item.title}
              </Link>
            </h2>
            <p>{item.body.slice(0, 180)}</p>
          </article>
        ))}
      </div>
      {items.length === 0 && (
        <p>
          {en ? "No published content yet." : "Chưa có nội dung được xuất bản."}
        </p>
      )}
    </main>
  );
}
