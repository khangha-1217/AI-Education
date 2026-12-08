"use client";

import { message } from "../../../../lib/i18n";

import { useActionState, useState } from "react";
import type { ImportedCandidate } from "../../../../lib/import-questions";
import { confirmQuestionImport, type ReviewState } from "./actions";
import actions from "../../../ui/actions.module.css";
import controls from "../../../ui/form-controls.module.css";
import notices from "../../../ui/notices.module.css";
import { Select } from "../../../ui/select";
import surfaces from "../../../ui/surfaces.module.css";
import styles from "./review.module.css";

const initial: ReviewState = { error: null, saved: false };
const difficulties = ["recognition", "comprehension", "application", "advanced_application"] as const;

export function ImportReview({ en, jobId, candidates }: { en: boolean; jobId: string; candidates: ImportedCandidate[] }) {
  const [state, submit, pending] = useActionState(confirmQuestionImport, initial);
  const [items, setItems] = useState(candidates);
  const [tooLarge, setTooLarge] = useState(false);
  const update = (index: number, change: Partial<ImportedCandidate>) =>
    setItems(current => current.map((item, i) => i === index ? { ...item, ...change } : item));
  const selected = items.filter(item => item.selected);
  return <form action={submit} className={styles.form} aria-labelledby="candidate-heading"
    onSubmit={event => { if (JSON.stringify(selected).length > 700000) { event.preventDefault(); setTooLarge(true); } }}>
    <h3 id="candidate-heading" className={styles.heading}>{message(en ? "en" : "vi", "workspace.questions.import.review.review_extracted_questions")}</h3>
    <p>{message(en ? "en" : "vi", "workspace.questions.import.review.check_every_question_topic_difficulty_and_answer_before_saving")}</p>
    <input type="hidden" name="lang" value={en ? "en" : "vi"} />
    <input type="hidden" name="job_id" value={jobId} />
    <input type="hidden" name="candidates" value={JSON.stringify(selected)} />
    {(state.error || tooLarge) && <p role="alert" className={`${notices.notice} ${notices.error}`}>
      {tooLarge ? (message(en ? "en" : "vi", "workspace.questions.import.review.review_text_is_too_large_split_the_source_file"))
        : state.error === "invalid" ? (message(en ? "en" : "vi", "workspace.questions.import.review.select_at_least_one_question_and_complete_its_topic"))
          : state.error === "conflict" ? (message(en ? "en" : "vi", "workspace.questions.import.review.this_import_changed_reload_before_saving"))
            : message(en ? "en" : "vi", "workspace.questions.import.review.could_not_save_the_selected_questions_your_edits_remain")}
    </p>}
    {items.length === 0 && <p>{message(en ? "en" : "vi", "workspace.questions.import.review.no_questions_were_detected_try_a_file_with_numbered")}</p>}
    {items.map((item, index) => <fieldset className={`${surfaces.card} ${styles.candidate}`} key={item.id}>
      <legend>{message(en ? "en" : "vi", "workspace.questions.import.review.question", { value1: item.id })}</legend>
      <label className={controls.checkbox}><input type="checkbox" checked={item.selected}
        onChange={event => update(index, { selected: event.target.checked })} />{message(en ? "en" : "vi", "workspace.questions.import.review.include_in_bank")}</label>
      <div className={styles.fields} aria-disabled={!item.selected}>
        <label className={styles.field}>{message(en ? "en" : "vi", "workspace.questions.import.review.topic")}
          <input className={controls.control} maxLength={160} required={item.selected} disabled={!item.selected}
            value={item.topic} onChange={event => update(index, { topic: event.target.value })} />
        </label>
        <label className={styles.field}>{message(en ? "en" : "vi", "workspace.questions.import.review.question_type")}
          <Select disabled={!item.selected} value={item.kind} onChange={event => update(index, { kind: event.target.value as ImportedCandidate["kind"], answer_index: null })}>
            <option value="multiple_choice">{message(en ? "en" : "vi", "workspace.questions.import.review.multiple_choice")}</option>
            <option value="essay">{message(en ? "en" : "vi", "workspace.questions.import.review.essay")}</option>
          </Select>
        </label>
        <label className={styles.field}>{message(en ? "en" : "vi", "workspace.questions.import.review.difficulty")}
          <Select disabled={!item.selected} value={item.difficulty} onChange={event => update(index, { difficulty: event.target.value as ImportedCandidate["difficulty"] })}>
            {difficulties.map((difficulty, i) => <option value={difficulty} key={difficulty}>
              {[message(en ? "en" : "vi", "workspace.questions.import.review.recognition"), message(en ? "en" : "vi", "workspace.questions.import.review.comprehension"), message(en ? "en" : "vi", "workspace.questions.import.review.application"), message(en ? "en" : "vi", "workspace.questions.import.review.advanced_application")][i]}
            </option>)}
          </Select>
        </label>
        <label className={styles.field}>{message(en ? "en" : "vi", "workspace.questions.import.review.question_2")}
          <textarea className={controls.control} rows={4} maxLength={10000} required={item.selected} disabled={!item.selected}
            value={item.prompt} onChange={event => update(index, { prompt: event.target.value })} />
        </label>
        {item.kind === "multiple_choice" ? <>
          {[0, 1, 2, 3].map(optionIndex => <label className={styles.field} key={optionIndex}>{String.fromCharCode(65 + optionIndex)}
            <input className={controls.control} maxLength={1000} required={item.selected && optionIndex < 2} disabled={!item.selected}
              value={item.options[optionIndex] ?? ""} onChange={event => update(index, {
                options: Array.from({ length: 4 }, (_, i) => i === optionIndex ? event.target.value : item.options[i] ?? ""),
              })} />
          </label>)}
          <label className={styles.field}>{message(en ? "en" : "vi", "workspace.questions.import.review.correct_answer")}
            <Select disabled={!item.selected} required={item.selected} value={item.answer_index ?? ""}
              onChange={event => update(index, { answer_index: event.target.value === "" ? null : Number(event.target.value) })}>
              <option value="">{message(en ? "en" : "vi", "workspace.questions.import.review.choose_answer")}</option>
              {[0, 1, 2, 3].map(optionIndex => <option key={optionIndex} value={optionIndex}>{String.fromCharCode(65 + optionIndex)}</option>)}
            </Select>
          </label>
        </> : <label className={styles.field}>{message(en ? "en" : "vi", "workspace.questions.import.review.grading_guide")}
          <textarea className={controls.control} rows={4} maxLength={10000} required={item.selected} disabled={!item.selected}
            value={item.grading_guide} onChange={event => update(index, { grading_guide: event.target.value })} />
        </label>}
      </div>
    </fieldset>)}
    <p>{message(en ? "en" : "vi", "workspace.questions.import.review.selected", { value1: selected.length })}</p>
    <button className={actions.primary} disabled={pending || selected.length === 0}>
      {pending ? (message(en ? "en" : "vi", "workspace.questions.import.review.saving")) : message(en ? "en" : "vi", "workspace.questions.import.review.save_selected_questions")}
    </button>
  </form>;
}
