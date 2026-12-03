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
  const [kind, setKind] = useState<Question["kind"]>(editing?.kind ?? "multiple_choice");
  return (
    <form className="panel" action={action}>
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
        <input name="topic" required maxLength={160} defaultValue={editing?.topic ?? ""} />
      </label>
      <label>{en ? "Question type" : "Dạng câu hỏi"}
        <select name="kind" value={kind} onChange={(event) => setKind(event.target.value as Question["kind"])}>
          <option value="multiple_choice">{en ? "Multiple choice" : "Trắc nghiệm"}</option>
          <option value="essay">{en ? "Essay" : "Tự luận"}</option>
        </select>
      </label>
      <label>{en ? "Difficulty" : "Mức độ"}
        <select name="difficulty" defaultValue={editing?.difficulty ?? "recognition"}>
          <option value="recognition">{en ? "Recognition" : "Nhận biết"}</option>
          <option value="comprehension">{en ? "Comprehension" : "Thông hiểu"}</option>
          <option value="application">{en ? "Application" : "Vận dụng"}</option>
          <option value="advanced_application">{en ? "Advanced application" : "Vận dụng cao"}</option>
        </select>
      </label>
      <label>{en ? "Question" : "Nội dung câu hỏi"}
        <textarea name="prompt" rows={5} required maxLength={10000} defaultValue={editing?.prompt ?? ""} />
      </label>
      <fieldset className="questionOptions" hidden={kind !== "multiple_choice"} disabled={kind !== "multiple_choice"}>
          <legend>{en ? "Options (at least two; leave blanks at the end)" : "Phương án (ít nhất hai; để trống các ô cuối)"}</legend>
          {Array.from({ length: 4 }, (_, index) => (
            <label key={index}>
              {String.fromCharCode(65 + index)}
              <input name={`option_${index}`} maxLength={1000} required={index < 2} defaultValue={editing?.options?.[index] ?? ""} />
            </label>
          ))}
          <label>{en ? "Correct answer" : "Đáp án đúng"}
            <select name="answer_index" defaultValue={editing?.answer_index ?? 0}>
              {[0, 1, 2, 3].map((index) => (
                <option key={index} value={index}>{String.fromCharCode(65 + index)}</option>
              ))}
            </select>
          </label>
      </fieldset>
      <fieldset className="questionOptions" hidden={kind !== "essay"} disabled={kind !== "essay"}>
        <label>{en ? "Grading guide" : "Hướng dẫn chấm"}
          <textarea name="grading_guide" rows={5} required maxLength={10000} defaultValue={editing?.grading_guide ?? ""} />
        </label>
      </fieldset>
      <button disabled={pending}>{pending ? (en ? "Saving…" : "Đang lưu…") : (en ? "Save question" : "Lưu câu hỏi")}</button>
    </form>
  );
}
