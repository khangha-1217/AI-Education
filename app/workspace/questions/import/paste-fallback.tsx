"use client";

import { message } from "../../../../lib/i18n";

import { useActionState, useState } from "react";
import { pasteQuestionText, type PasteState } from "./actions";
import actions from "../../../ui/actions.module.css";
import controls from "../../../ui/form-controls.module.css";
import notices from "../../../ui/notices.module.css";
import styles from "./paste-fallback.module.css";

const initial: PasteState = { error: null };
export function PasteFallback({ en, sourceId, jobId }: { en: boolean; sourceId: string; jobId: string }) {
  const [state, submit, pending] = useActionState(pasteQuestionText, initial);
  const [text, setText] = useState("");
  return <form action={submit} className={styles.form}>
    <input type="hidden" name="source_id" value={sourceId} />
    <input type="hidden" name="job_id" value={jobId} />
    <input type="hidden" name="lang" value={en ? "en" : "vi"} />
    {state.error && <p role="alert" className={`${notices.notice} ${notices.error}`}>
      {state.error === "invalid" ? (message(en ? "en" : "vi", "workspace.questions.import.paste-fallback.paste_numbered_questions_then_try_again"))
        : message(en ? "en" : "vi", "workspace.questions.import.paste-fallback.could_not_prepare_pasted_questions")}
    </p>}
    <label className={styles.field}>{message(en ? "en" : "vi", "workspace.questions.import.paste-fallback.paste_question_text")}
      <textarea className={controls.control} name="text" rows={8} maxLength={100000} required value={text}
        onChange={event => setText(event.target.value)} />
    </label>
    <button className={actions.secondary} disabled={pending}>{pending ? (message(en ? "en" : "vi", "workspace.questions.import.paste-fallback.preparing")) : message(en ? "en" : "vi", "workspace.questions.import.paste-fallback.review_pasted_questions")}</button>
  </form>;
}
