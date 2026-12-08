"use client";

import { message } from "../../../lib/i18n";

import { useActionState, useEffect, useRef, useState } from "react";
import type { Cell, ExamDraft, ExamQuestion } from "../../../lib/exams";
import { validateExam } from "../../../lib/exams";
import { saveExam, type SaveExamState } from "./actions";
import actions from "../../ui/actions.module.css";
import controls from "../../ui/form-controls.module.css";
import notices from "../../ui/notices.module.css";
import { Select } from "../../ui/select";
import surfaces from "../../ui/surfaces.module.css";
import styles from "./exam-form.module.css";

const initial: SaveExamState = { error: null, version: null };
const newCell = (topic = ""): Cell => ({ topic, kind: "multiple_choice", difficulty: "recognition", count: 1, points: 1 });
const difficulties = ["recognition", "comprehension", "application", "advanced_application"] as const;

export function ExamForm({
  editing,
  en,
  topics,
  pendingAiBatch,
  onStateSync,
}: {
  editing: ExamDraft | null;
  en: boolean;
  topics: string[];
  pendingAiBatch?: { nonce: number; items: ExamQuestion[] } | null;
  onStateSync?: (cells: Cell[], questions: ExamQuestion[], dirty: boolean, version: number) => void;
}) {
  const [state, submit, pending] = useActionState(saveExam, initial);
  const [title, setTitle] = useState(editing?.title ?? "");
  const [cells, setCells] = useState<Cell[]>(editing?.matrix ?? [newCell(topics[0])]);
  const [questions, setQuestions] = useState<ExamQuestion[]>(editing?.questions ?? []);
  const [dirty, setDirty] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const revision = useRef(0);
  const submitted = useRef(0);
  const lastBatchNonce = useRef(0);
  const submitAfterBatch = useRef(false);
  const version = state.version ?? editing?.version ?? 0;
  const checks = validateExam(cells, questions);
  const updateCell = (index: number, change: Partial<Cell>) => {
    setCells(current => current.map((cell, i) => i === index ? { ...cell, ...change } : cell));
    revision.current += 1;
    setDirty(true);
  };
  const updateQuestion = (index: number, change: Partial<ExamQuestion>) => {
    setQuestions(current => current.map((question, i) => i === index ? { ...question, ...change } : question));
    revision.current += 1;
    setDirty(true);
  };

  useEffect(() => {
    onStateSync?.(cells, questions, dirty, version);
  }, [cells, questions, dirty, version, onStateSync]);

  useEffect(() => {
    if (!pendingAiBatch || pendingAiBatch.nonce === lastBatchNonce.current || pendingAiBatch.items.length === 0) return;
    lastBatchNonce.current = pendingAiBatch.nonce;
    setQuestions(current => {
      const seen = new Set(current.map(item => item.id));
      const added = pendingAiBatch.items.filter(item => !seen.has(item.id));
      return added.length > 0 ? [...current, ...added] : current;
    });
    revision.current += 1;
    setDirty(true);
    submitAfterBatch.current = true;
  }, [pendingAiBatch]);

  useEffect(() => {
    if (!submitAfterBatch.current || pending) return;
    submitAfterBatch.current = false;
    formRef.current?.requestSubmit();
  }, [questions, pending]);

  useEffect(() => {
    if (!dirty || !editing || pending || state.error) return;
    const timer = setTimeout(() => formRef.current?.requestSubmit(), 1200);
    return () => clearTimeout(timer);
  }, [dirty, editing, pending, title, cells, questions, state.error]);
  useEffect(() => {
    if (state.error === null && state.version !== null) {
      if (revision.current === submitted.current) {
        setDirty(false);
        if (state.questions) setQuestions(state.questions);
      }
    }
  }, [state]);

  return <form ref={formRef} className={`${surfaces.panel} ${styles.form}`} action={submit} onSubmit={() => { submitted.current = revision.current; }} id="exam-editor" aria-labelledby="exam-editor-heading">
    <h2 id="exam-editor-heading" className={styles.heading}>{editing ? (message(en ? "en" : "vi", "workspace.exams.exam-form.edit_exam")) : (message(en ? "en" : "vi", "workspace.exams.exam-form.new_exam"))}</h2>
    <input type="hidden" name="lang" value={en ? "en" : "vi"} />
    <input type="hidden" name="id" value={editing?.id ?? ""} />
    <input type="hidden" name="version" value={version} />
    <input type="hidden" name="matrix" value={JSON.stringify(cells)} />
    <input type="hidden" name="questions" value={JSON.stringify(questions)} />
    {state.error && <p role="alert" className={`${notices.notice} ${notices.error}`}>
      {state.error === "conflict" ? (message(en ? "en" : "vi", "workspace.exams.exam-form.this_draft_changed_elsewhere_your_edits_remain_here_reload"))
        : state.error === "invalid" ? (message(en ? "en" : "vi", "workspace.exams.exam-form.check_the_title_matrix_and_answers"))
          : message(en ? "en" : "vi", "workspace.exams.exam-form.could_not_save_this_draft")}
    </p>}
    {editing && !dirty && !state.error && <p role="status" className={`${notices.notice} ${notices.success}`}>{message(en ? "en" : "vi", "workspace.exams.exam-form.saved")}</p>}
    <label className={styles.field}>{message(en ? "en" : "vi", "workspace.exams.exam-form.exam_title")}
      <input className={controls.control} name="title" maxLength={160} required value={title}
        onChange={event => { setTitle(event.target.value); revision.current += 1; setDirty(true); }} />
    </label>
    <h3 className={styles.subheading}>{message(en ? "en" : "vi", "workspace.exams.exam-form.matrix_cells")}</h3>
    {cells.map((cell, index) => <fieldset className={`${surfaces.card} ${styles.cell}`} key={index}>
      <legend>{message(en ? "en" : "vi", "workspace.exams.exam-form.cell", { value1: index + 1 })}</legend>
      <label className={styles.field}>{message(en ? "en" : "vi", "workspace.exams.exam-form.topic")}
        <input className={controls.control} list="exam-topics" required maxLength={160} value={cell.topic}
          onChange={event => updateCell(index, { topic: event.target.value })} />
      </label>
      <label className={styles.field}>{message(en ? "en" : "vi", "workspace.exams.exam-form.question_type")}
        <Select value={cell.kind} onChange={event => updateCell(index, { kind: event.target.value as Cell["kind"] })}>
          <option value="multiple_choice">{message(en ? "en" : "vi", "workspace.exams.exam-form.multiple_choice")}</option><option value="essay">{message(en ? "en" : "vi", "workspace.exams.exam-form.essay")}</option>
        </Select>
      </label>
      <label className={styles.field}>{message(en ? "en" : "vi", "workspace.exams.exam-form.difficulty")}
        <Select value={cell.difficulty} onChange={event => updateCell(index, { difficulty: event.target.value as Cell["difficulty"] })}>
          {difficulties.map((item, i) => <option value={item} key={item}>{[message(en ? "en" : "vi", "workspace.exams.exam-form.recognition"), message(en ? "en" : "vi", "workspace.exams.exam-form.comprehension"), message(en ? "en" : "vi", "workspace.exams.exam-form.application"), message(en ? "en" : "vi", "workspace.exams.exam-form.advanced_application")][i]}</option>)}
        </Select>
      </label>
      <div className={styles.twoFields}>
        <label className={styles.field}>{message(en ? "en" : "vi", "workspace.exams.exam-form.questions")}
          <input className={controls.control} type="number" min={1} max={100} step={1} value={cell.count}
            onChange={event => updateCell(index, { count: Number(event.target.value) })} /></label>
        <label className={styles.field}>{message(en ? "en" : "vi", "workspace.exams.exam-form.target_points")}
          <input className={controls.control} type="number" min={0.01} max={100} step={0.01} value={cell.points}
            onChange={event => updateCell(index, { points: Number(event.target.value) })} /></label>
      </div>
      <p className={checks[index].actual !== cell.count || checks[index].actualPoints !== cell.points ? styles.mismatch : styles.match}>
        {message(en ? "en" : "vi", "workspace.exams.exam-form.questions_points", { value1: checks[index].actual, value2: cell.count, value3: checks[index].actualPoints, value4: cell.points })}
      </p>
      <button className={actions.secondary} type="button" disabled={cells.length === 1} onClick={() => { setCells(current => current.filter((_, i) => i !== index)); revision.current += 1; setDirty(true); }}>
        {message(en ? "en" : "vi", "workspace.exams.exam-form.remove_cell")}
      </button>
    </fieldset>)}
    <datalist id="exam-topics">{topics.map(topic => <option key={topic} value={topic} />)}</datalist>
    <button type="button" className={actions.secondary} onClick={() => { setCells(current => [...current, newCell(topics[0])]); revision.current += 1; setDirty(true); }}>
      {message(en ? "en" : "vi", "workspace.exams.exam-form.add_cell")}
    </button>
    <h3 className={styles.subheading}>{message(en ? "en" : "vi", "workspace.exams.exam-form.selected_questions")}</h3>
    {questions.length === 0 && <p>{message(en ? "en" : "vi", "workspace.exams.exam-form.save_the_matrix_to_select_questions_from_your_bank")}</p>}
    {questions.map((question, index) => <fieldset className={`${surfaces.card} ${styles.cell}`} key={question.id}>
      <legend>{message(en ? "en" : "vi", "workspace.exams.exam-form.question", { value1: index + 1 })}</legend>
      {question.source === "ai" && <span className={surfaces.aiLabel}>{message(en ? "en" : "vi", "workspace.exams.ai.ai_source_badge")}</span>}
      <p>{question.topic} · {question.kind === "essay" ? (message(en ? "en" : "vi", "workspace.exams.exam-form.essay")) : (message(en ? "en" : "vi", "workspace.exams.exam-form.multiple_choice"))}</p>
      <label className={styles.field}>{message(en ? "en" : "vi", "workspace.exams.exam-form.question_2")}
        <textarea className={controls.control} rows={3} maxLength={10000} value={question.prompt} onChange={event => updateQuestion(index, { prompt: event.target.value })} />
      </label>
      {question.kind === "multiple_choice" ? <>
        {question.options?.map((option, optionIndex) => <label className={styles.field} key={optionIndex}>{String.fromCharCode(65 + optionIndex)}
          <input className={controls.control} maxLength={1000} value={option} onChange={event => updateQuestion(index, { options: question.options!.map((old, i) => i === optionIndex ? event.target.value : old) })} />
        </label>)}
        <label className={styles.field}>{message(en ? "en" : "vi", "workspace.exams.exam-form.correct_answer")}
          <Select value={question.answer_index ?? 0} onChange={event => updateQuestion(index, { answer_index: Number(event.target.value) })}>
            {question.options?.map((_, i) => <option key={i} value={i}>{String.fromCharCode(65 + i)}</option>)}
          </Select></label>
      </> : <label className={styles.field}>{message(en ? "en" : "vi", "workspace.exams.exam-form.grading_guide")}
        <textarea className={controls.control} rows={3} value={question.grading_guide ?? ""} onChange={event => updateQuestion(index, { grading_guide: event.target.value })} />
      </label>}
      <label className={styles.field}>{message(en ? "en" : "vi", "workspace.exams.exam-form.points")}
        <input className={controls.control} type="number" min={0} max={100} step="any" value={question.points}
          onChange={event => updateQuestion(index, { points: Number(event.target.value) })} /></label>
      <button type="button" className={actions.secondary} onClick={() => {
        setQuestions(current => current.filter((_, i) => i !== index));
        revision.current += 1;
        setDirty(true);
      }}>
        {message(en ? "en" : "vi", "workspace.exams.exam-form.remove_question")}
      </button>
    </fieldset>)}
    <p className={styles.total}>{message(en ? "en" : "vi", "workspace.exams.exam-form.target_total")}: {cells.reduce((sum, cell) => sum + cell.points, 0)} · {message(en ? "en" : "vi", "workspace.exams.exam-form.current")}: {questions.reduce((sum, question) => sum + question.points, 0)}</p>
    <button className={actions.primary} disabled={pending}>{pending ? (message(en ? "en" : "vi", "workspace.exams.exam-form.saving")) : message(en ? "en" : "vi", "workspace.exams.exam-form.save_exam_draft")}</button>
  </form>;
}
