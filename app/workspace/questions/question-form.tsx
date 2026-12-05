"use client";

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
      <h2 className={styles.heading} id="editor-heading" ref={headingRef} tabIndex={-1}>{editing ? (en ? "Edit question" : "Sửa câu hỏi") : (en ? "New question" : "Câu hỏi mới")}</h2>
      <a className={`${actions.text} ${styles.narrowLink}`} href="#question-list-heading">{en ? "Back to list" : "Về danh sách"}</a>
      <input type="hidden" name="id" value={editing?.id ?? ""} />
      <input type="hidden" name="lang" value={en ? "en" : "vi"} />
      {state.error && (
        <p className={`${notices.notice} ${notices.error}`} role="alert">
          {state.error === "invalid"
            ? en ? "Check the topic, question and answer fields." : "Kiểm tra chủ đề, câu hỏi và đáp án."
            : state.error === "missing"
              ? en ? "This question is no longer available." : "Câu hỏi này không còn tồn tại."
              : en ? "Could not save. Please try again." : "Chưa lưu được. Vui lòng thử lại."}
        </p>
      )}
      <label className={styles.field}>{en ? "Topic" : "Chủ đề"}
        <input className={controls.control} name="topic" required maxLength={160} value={values.topic}
          onChange={(event) => setValues({ ...values, topic: event.target.value })} />
      </label>
      <label className={styles.field}>{en ? "Question type" : "Dạng câu hỏi"}
        <Select name="kind" value={values.kind}
          onChange={(event) => setValues({ ...values, kind: event.target.value as Question["kind"] })}>
          <option value="multiple_choice">{en ? "Multiple choice" : "Trắc nghiệm"}</option>
          <option value="essay">{en ? "Essay" : "Tự luận"}</option>
        </Select>
      </label>
      <label className={styles.field}>{en ? "Difficulty" : "Mức độ"}
        <Select name="difficulty" value={values.difficulty}
          onChange={(event) => setValues({ ...values, difficulty: event.target.value as Question["difficulty"] })}>
          <option value="recognition">{en ? "Recognition" : "Nhận biết"}</option>
          <option value="comprehension">{en ? "Comprehension" : "Thông hiểu"}</option>
          <option value="application">{en ? "Application" : "Vận dụng"}</option>
          <option value="advanced_application">{en ? "Advanced application" : "Vận dụng cao"}</option>
        </Select>
      </label>
      <label className={styles.field}>{en ? "Question" : "Nội dung câu hỏi"}
        <textarea className={controls.control} name="prompt" rows={5} required maxLength={10000} value={values.prompt}
          onChange={(event) => setValues({ ...values, prompt: event.target.value })} />
      </label>
      <fieldset className={styles.options} hidden={values.kind !== "multiple_choice"} disabled={values.kind !== "multiple_choice"}>
          <legend>{en ? "Options (at least two; leave blanks at the end)" : "Phương án (ít nhất hai; để trống các ô cuối)"}</legend>
          {Array.from({ length: 4 }, (_, index) => (
            <label className={styles.field} key={index}>
              {String.fromCharCode(65 + index)}
              <input className={controls.control} name={`option_${index}`} maxLength={1000} required={index < 2} value={values.options[index]}
                onChange={(event) => setValues({ ...values, options: values.options.map((option, optionIndex) => optionIndex === index ? event.target.value : option) })} />
            </label>
          ))}
          <label className={styles.field}>{en ? "Correct answer" : "Đáp án đúng"}
            <Select name="answer_index" value={values.answerIndex}
              onChange={(event) => setValues({ ...values, answerIndex: Number(event.target.value) })}>
              {[0, 1, 2, 3].map((index) => (
                <option key={index} value={index}>{String.fromCharCode(65 + index)}</option>
              ))}
            </Select>
          </label>
      </fieldset>
      <fieldset className={styles.options} hidden={values.kind !== "essay"} disabled={values.kind !== "essay"}>
        <label className={styles.field}>{en ? "Grading guide" : "Hướng dẫn chấm"}
          <textarea className={controls.control} name="grading_guide" rows={5} required maxLength={10000} value={values.gradingGuide}
            onChange={(event) => setValues({ ...values, gradingGuide: event.target.value })} />
        </label>
      </fieldset>
      <button className={actions.primary} disabled={pending}>{pending ? (en ? "Saving…" : "Đang lưu…") : (en ? "Save question" : "Lưu câu hỏi")}</button>
    </form>
  );
}
