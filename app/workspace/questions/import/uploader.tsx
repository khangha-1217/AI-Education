"use client";

import { message } from "../../../../lib/i18n";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";
import { beginQuestionImport, completeQuestionImport } from "./actions";
import actions from "../../../ui/actions.module.css";
import controls from "../../../ui/form-controls.module.css";
import notices from "../../../ui/notices.module.css";
import surfaces from "../../../ui/surfaces.module.css";
import styles from "./uploader.module.css";

export function ImportUploader({ en }: { en: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"invalid" | "upload" | "save" | null>(null);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("file");
    if (!(file instanceof File) || !file.size || file.size > 10 * 1024 * 1024) { setError("invalid"); return; }
    setBusy(true);
    setError(null);
    try {
      const start = await beginQuestionImport(file.name, file.size, file.type);
      if (start.error || !start.sourceId) { setError(start.error); return; }
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      if (!url || !key) { setError("save"); return; }
      const client = createBrowserClient(url, key);
      const contentType = start.kind === "pdf" ? "application/pdf"
        : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      const { error: uploadError } = await client.storage.from("question_sources")
        .upload(start.path, file, { contentType, upsert: false });
      if (uploadError) { setError("upload"); return; }
      const completed = await completeQuestionImport(start.sourceId, en ? "en" : "vi");
      if (completed.error) { setError(completed.error === "invalid" ? "invalid" : "save"); return; }
      router.push(`/workspace/questions/import?id=${start.sourceId}&lang=${en ? "en" : "vi"}`);
      router.refresh();
    } catch { setError("save"); }
    finally { setBusy(false); }
  };
  return <form className={`${surfaces.panel} ${styles.form}`} onSubmit={submit} aria-labelledby="import-upload-heading" aria-busy={busy}>
    <h2 className={styles.heading} id="import-upload-heading">{message(en ? "en" : "vi", "workspace.questions.import.uploader.upload_docx_or_pdf")}</h2>
    <p>{message(en ? "en" : "vi", "workspace.questions.import.uploader.maximum_10_mib_before_uploading_remove_student_names_ids")}</p>
    {error && <p role="alert" className={`${notices.notice} ${notices.error}`}>
      {error === "invalid" ? (message(en ? "en" : "vi", "workspace.questions.import.uploader.choose_a_valid_docx_or_pdf_file_under_10"))
        : error === "upload" ? (message(en ? "en" : "vi", "workspace.questions.import.uploader.upload_failed_the_file_remains_selected_try_again"))
          : message(en ? "en" : "vi", "workspace.questions.import.uploader.could_not_start_extraction_your_file_remains_selected")}
    </p>}
    <label className={styles.field}>{message(en ? "en" : "vi", "workspace.questions.import.uploader.source_file")}
      <input className={controls.control} type="file" name="file" accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" required />
    </label>
    <label className={controls.checkbox}>
      <input type="checkbox" required name="privacy" />
      {message(en ? "en" : "vi", "workspace.questions.import.uploader.i_removed_student_identifying_information")}
    </label>
    <button className={actions.primary} disabled={busy}>{busy ? (message(en ? "en" : "vi", "workspace.questions.import.uploader.uploading")) : message(en ? "en" : "vi", "workspace.questions.import.uploader.upload_and_extract")}</button>
  </form>;
}
