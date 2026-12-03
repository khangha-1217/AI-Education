import { notFound } from "next/navigation";
import Link from "next/link";
import { database } from "../../../lib/supabase";
import type { Publication } from "../../../lib/publications";
import { AdPlacement } from "../ad-placement";

export default async function PublicationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const [{ id }, { lang }] = await Promise.all([params, searchParams]);
  const en = lang === "en";
  const db = await database();
  const { data } = await db
    .from("publications")
    .select("id,kind,language,title,body,file_name,file_path,published")
    .eq("id", id)
    .eq("published", true)
    .maybeSingle();
  if (!data) notFound();
  const item = data as Publication;
  return (
    <main className="account" lang={en ? "en" : "vi"}>
      <Link href={"/library?lang=" + (en ? "en" : "vi")}>
        {en ? "Resources and guides" : "Học liệu và hướng dẫn"}
      </Link>
      <article className="panel">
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
        <h1>{item.title}</h1>
        <p className="publicationBody">{item.body}</p>
        {item.file_path && (
          <a className="button" href={"/library/" + id + "/download"}>
            {en ? "Download" : "Tải học liệu"}
          </a>
        )}
      </article>
      <AdPlacement language={en ? "en" : "vi"} />
    </main>
  );
}
