"use client";

import { useActionState, useState } from "react";
import type { Question } from "../../../lib/questions";
import { saveQuestion, type SaveState } from "./actions";

const initialState: SaveState = { error: null };

export function QuestionForm({
  editing,
  en,
}: {
  editing: Question | null;
  en: boolean;
}) {
  const [state, action, pending] = useActionState(saveQuestion, initialState);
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
    <form className="panel" action={action} onReset={(event) => event.preventDefault()}>
      <h2>{editing ? (en ? "Edit question" : "Sửa câu hỏi") : (en ? "New question" : "Câu hỏi mới")}</h2>
      <input type="hidden" name="id" value={editing?.id ?? ""} />
      <input type="hidden" name="lang" value={en ? "en" : "vi"} />
      {state.error && (
        <p role="alert">
          {state.error === "invalid"
            ? en ? "Check the topic, question and answer fields." : "Kiểm tra chủ đề, câu hỏi và đáp án."
            : state.error === "missing"
              ? en ? "This question is no longer available." : "Câu hỏi này không còn tồn tại."
              : en ? "Could not save. Please try again." : "Chưa lưu được. Vui lòng thử lại."}
        </p>
      )}
      <label>{en ? "Topic" : "Chủ đề"}
        <input name="topic" required maxLength={160} value={values.topic}
          onChange={(event) => setValues({ ...values, topic: event.target.value })} />
      </label>
      <label>{en ? "Question type" : "Dạng câu hỏi"}
        <select name="kind" value={values.kind}
          onChange={(event) => setValues({ ...values, kind: event.target.value as Question["kind"] })}>
          <option value="multiple_choice">{en ? "Multiple choice" : "Trắc nghiệm"}</option>
          <option value="essay">{en ? "Essay" : "Tự luận"}</option>
        </select>
      </label>
      <label>{en ? "Difficulty" : "Mức độ"}
        <select name="difficulty" value={values.difficulty}
          onChange={(event) => setValues({ ...values, difficulty: event.target.value as Question["difficulty"] })}>
          <option value="recognition">{en ? "Recognition" : "Nhận biết"}</option>
          <option value="comprehension">{en ? "Comprehension" : "Thông hiểu"}</option>
          <option value="application">{en ? "Application" : "Vận dụng"}</option>
          <option value="advanced_application">{en ? "Advanced application" : "Vận dụng cao"}</option>
        </select>
      </label>
      <label>{en ? "Question" : "Nội dung câu hỏi"}
        <textarea name="prompt" rows={5} required maxLength={10000} value={values.prompt}
          onChange={(event) => setValues({ ...values, prompt: event.target.value })} />
      </label>
      <fieldset className="questionOptions" hidden={values.kind !== "multiple_choice"} disabled={values.kind !== "multiple_choice"}>
          <legend>{en ? "Options (at least two; leave blanks at the end)" : "Phương án (ít nhất hai; để trống các ô cuối)"}</legend>
          {Array.from({ length: 4 }, (_, index) => (
            <label key={index}>
              {String.fromCharCode(65 + index)}
              <input name={`option_${index}`} maxLength={1000} required={index < 2} value={values.options[index]}
                onChange={(event) => setValues({ ...values, options: values.options.map((option, optionIndex) => optionIndex === index ? event.target.value : option) })} />
            </label>
          ))}
          <label>{en ? "Correct answer" : "Đáp án đúng"}
            <select name="answer_index" value={values.answerIndex}
              onChange={(event) => setValues({ ...values, answerIndex: Number(event.target.value) })}>
              {[0, 1, 2, 3].map((index) => (
                <option key={index} value={index}>{String.fromCharCode(65 + index)}</option>
              ))}
            </select>
          </label>
      </fieldset>
      <fieldset className="questionOptions" hidden={values.kind !== "essay"} disabled={values.kind !== "essay"}>
        <label>{en ? "Grading guide" : "Hướng dẫn chấm"}
          <textarea name="grading_guide" rows={5} required maxLength={10000} value={values.gradingGuide}
            onChange={(event) => setValues({ ...values, gradingGuide: event.target.value })} />
        </label>
      </fieldset>
      <button disabled={pending}>{pending ? (en ? "Saving…" : "Đang lưu…") : (en ? "Save question" : "Lưu câu hỏi")}</button>
    </form>
  );
}
