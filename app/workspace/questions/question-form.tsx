"use client";

import { message } from "../../../lib/i18n";

import { useActionState, useEffect, useRef, useState } from "react";
import type { Question } from "../../../lib/questions";
import { saveQuestion, type SaveState } from "./actions";
import actions from "../../ui/actions.module.css";
import controls from "../../ui/form-controls.module.css";
import notices from "../../ui/notices.module.css";
import { Select } from "../../ui/select";
import surfaces from "../../ui/surfaces.module.css";
import styles from "./question-form.module.css";

const initialState: SaveState = { error: null };

export function QuestionForm({
  editing,
  en,
}: {
  editing: Question | null;
  en: boolean;
}) {
  const [state, action, pending] = useActionState(saveQuestion, initialState);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (window.location.hash === "#editor-heading" && window.matchMedia("(max-width: 63.999rem)").matches) {
      headingRef.current?.focus();
    }
  }, [editing?.id]);
  const [values, setValues] = useState(() => ({
    topic: editing?.topic ?? "",
    kind: editing?.kind ?? "multiple_choice" as Question["kind"],
    difficulty: editing?.difficulty ?? "recognition" as Question["difficulty"],
    prompt: editing?.prompt ?? "",
    options: Array.from({ length: 4 }, (_, index) => editing?.options?.[index] ?? ""),
    answerIndex: editing?.answer_index ?? 0,
    gradingGuide: editing?.grading_guide ?? "",
  }));
  return (
    <form className={`${surfaces.panel} ${styles.form}`} action={action} onReset={(event) => event.preventDefault()} aria-labelledby="editor-heading">
      <h2 className={styles.heading} id="editor-heading" ref={headingRef} tabIndex={-1}>{editing ? (message(en ? "en" : "vi", "workspace.questions.question-form.edit_question")) : (message(en ? "en" : "vi", "workspace.questions.question-form.new_question"))}</h2>
      <a className={`${actions.text} ${styles.narrowLink}`} href="#question-list-heading">{message(en ? "en" : "vi", "workspace.questions.question-form.back_to_list")}</a>
      <input type="hidden" name="id" value={editing?.id ?? ""} />
      <input type="hidden" name="lang" value={en ? "en" : "vi"} />
      {state.error && (
        <p className={`${notices.notice} ${notices.error}`} role="alert">
          {state.error === "invalid"
            ? message(en ? "en" : "vi", "workspace.questions.question-form.check_the_topic_question_and_answer_fields")
            : state.error === "missing"
              ? message(en ? "en" : "vi", "workspace.questions.question-form.this_question_is_no_longer_available")
              : message(en ? "en" : "vi", "workspace.questions.question-form.could_not_save_please_try_again")}
        </p>
      )}
      <label className={styles.field}>{message(en ? "en" : "vi", "workspace.questions.question-form.topic")}
        <input className={controls.control} name="topic" required maxLength={160} value={values.topic}
          onChange={(event) => setValues({ ...values, topic: event.target.value })} />
      </label>
      <label className={styles.field}>{message(en ? "en" : "vi", "workspace.questions.question-form.question_type")}
        <Select name="kind" value={values.kind}
          onChange={(event) => setValues({ ...values, kind: event.target.value as Question["kind"] })}>
          <option value="multiple_choice">{message(en ? "en" : "vi", "workspace.questions.question-form.multiple_choice")}</option>
          <option value="essay">{message(en ? "en" : "vi", "workspace.questions.question-form.essay")}</option>
        </Select>
      </label>
      <label className={styles.field}>{message(en ? "en" : "vi", "workspace.questions.question-form.difficulty")}
        <Select name="difficulty" value={values.difficulty}
          onChange={(event) => setValues({ ...values, difficulty: event.target.value as Question["difficulty"] })}>
          <option value="recognition">{message(en ? "en" : "vi", "workspace.questions.question-form.recognition")}</option>
          <option value="comprehension">{message(en ? "en" : "vi", "workspace.questions.question-form.comprehension")}</option>
          <option value="application">{message(en ? "en" : "vi", "workspace.questions.question-form.application")}</option>
          <option value="advanced_application">{message(en ? "en" : "vi", "workspace.questions.question-form.advanced_application")}</option>
        </Select>
      </label>
      <label className={styles.field}>{message(en ? "en" : "vi", "workspace.questions.question-form.question")}
        <textarea className={controls.control} name="prompt" rows={5} required maxLength={10000} value={values.prompt}
          onChange={(event) => setValues({ ...values, prompt: event.target.value })} />
      </label>
      <fieldset className={styles.options} hidden={values.kind !== "multiple_choice"} disabled={values.kind !== "multiple_choice"}>
          <legend>{message(en ? "en" : "vi", "workspace.questions.question-form.options_at_least_two_leave_blanks_at_the_end")}</legend>
          {Array.from({ length: 4 }, (_, index) => (
            <label className={styles.field} key={index}>
              {String.fromCharCode(65 + index)}
              <input className={controls.control} name={`option_${index}`} maxLength={1000} required={index < 2} value={values.options[index]}
                onChange={(event) => setValues({ ...values, options: values.options.map((option, optionIndex) => optionIndex === index ? event.target.value : option) })} />
            </label>
          ))}
          <label className={styles.field}>{message(en ? "en" : "vi", "workspace.questions.question-form.correct_answer")}
            <Select name="answer_index" value={values.answerIndex}
              onChange={(event) => setValues({ ...values, answerIndex: Number(event.target.value) })}>
              {[0, 1, 2, 3].map((index) => (
                <option key={index} value={index}>{String.fromCharCode(65 + index)}</option>
              ))}
            </Select>
          </label>
      </fieldset>
      <fieldset className={styles.options} hidden={values.kind !== "essay"} disabled={values.kind !== "essay"}>
        <label className={styles.field}>{message(en ? "en" : "vi", "workspace.questions.question-form.grading_guide")}
          <textarea className={controls.control} name="grading_guide" rows={5} required maxLength={10000} value={values.gradingGuide}
            onChange={(event) => setValues({ ...values, gradingGuide: event.target.value })} />
        </label>
      </fieldset>
      <button className={actions.primary} disabled={pending}>{pending ? (message(en ? "en" : "vi", "workspace.questions.question-form.saving")) : (message(en ? "en" : "vi", "workspace.questions.question-form.save_question"))}</button>
    </form>
  );
}
