"use client";

import { message } from "../../../lib/i18n";

import { useActionState, useEffect, useRef, useState } from "react";
import type { LessonSection, TemplateSection } from "../../../lib/lessons";
import { saveLesson, type EditorState } from "./actions";
import actions from "../../ui/actions.module.css";
import controls from "../../ui/form-controls.module.css";
import notices from "../../ui/notices.module.css";
import surfaces from "../../ui/surfaces.module.css";
import styles from "./lesson-editor.module.css";

type Draft = { id: string; topic: string; subject: string; grade: string; mode: string; output_language: "vi" | "en";
  template_code: string; template_version: number; sections: LessonSection[]; version: number };
type Template = { code: string; source: string; version: number; sections: TemplateSection[] };
const initial: EditorState = { error: null, version: null };

export function LessonEditor({
  en,
  draft,
  template,
  suggestion,
  onStateSync,
}: {
  en: boolean;
  draft: Draft;
  template: Template;
  suggestion: LessonSection[] | null;
  onStateSync?: (version: number, dirty: boolean, hasSections: boolean) => void;
}) {
  const [state, submit, pending] = useActionState(saveLesson, initial);
  const [sections, setSections] = useState<LessonSection[]>(() => draft.sections.length ? draft.sections : template.sections.map(item => ({
    key: item.key, title: item[draft.output_language], body: "",
  })));
  const [version, setVersion] = useState(draft.version);
  const [dirty, setDirty] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const revision = useRef(0);
  const submitted = useRef(0);

  useEffect(() => {
    const hasContent = (draft.sections.length > 0 || state.version !== null) && sections.some(section => section.body.trim().length > 0);
    onStateSync?.(version, dirty, hasContent);
  }, [version, dirty, draft.sections.length, state.version, sections, onStateSync]);

  useEffect(() => {
    if (!dirty && draft.version > version) {
      setVersion(draft.version);
      setSections(draft.sections.length ? draft.sections : template.sections.map(item => ({
        key: item.key, title: item[draft.output_language], body: "",
      })));
    }
  }, [draft.version, draft.sections, draft.output_language, template.sections, dirty, version]);
  useEffect(() => {
    if (!dirty || pending || state.error) return;
    const timer = setTimeout(() => formRef.current?.requestSubmit(), 1200);
    return () => clearTimeout(timer);
  }, [dirty, pending, state.error, sections]);
  useEffect(() => {
    if (state.error === null && state.version !== null) {
      setVersion(state.version);
      if (revision.current === submitted.current) setDirty(false);
    }
  }, [state]);
  const update = (index: number, change: Partial<LessonSection>) => {
    setSections(current => current.map((section, i) => i === index ? { ...section, ...change } : section));
    revision.current += 1;
    setDirty(true);
  };
  const hasSuggestion = suggestion && JSON.stringify(suggestion) !== JSON.stringify(sections);
  return <form ref={formRef} className={`${surfaces.panel} ${styles.form}`} action={submit}
    onSubmit={() => { submitted.current = revision.current; }} id="lesson-editor" aria-labelledby="lesson-editor-heading">
    <h2 className={styles.heading} id="lesson-editor-heading">{message(en ? "en" : "vi", "workspace.lessons.lesson-editor.edit_lesson_draft")}</h2>
    <p>{draft.subject} · {message(en ? "en" : "vi", "workspace.lessons.lesson-editor.grade")} {draft.grade} · {draft.topic}</p>
    <p>{message(en ? "en" : "vi", "workspace.lessons.lesson-editor.output_language")}: {message(draft.output_language, "workspace.lessons.lesson-editor.english")}</p>
    <p className={`${surfaces.preview} ${styles.source}`}>{message(en ? "en" : "vi", "workspace.lessons.lesson-editor.template_source")}: {template.source} {message(en ? "en" : "vi", "common.version_prefix")}{draft.template_version}</p>
    <input type="hidden" name="lang" value={en ? "en" : "vi"} />
    <input type="hidden" name="id" value={draft.id} />
    <input type="hidden" name="version" value={version} />
    <input type="hidden" name="sections" value={JSON.stringify(sections)} />
    {state.error && <p role="alert" className={`${notices.notice} ${notices.error}`}>
      {state.error === "conflict" ? (message(en ? "en" : "vi", "workspace.lessons.lesson-editor.this_draft_changed_elsewhere_your_edits_remain_here_reload"))
        : state.error === "invalid" ? (message(en ? "en" : "vi", "workspace.lessons.lesson-editor.check_the_lesson_sections"))
          : message(en ? "en" : "vi", "workspace.lessons.lesson-editor.could_not_save_this_draft_your_edits_remain_here")}
    </p>}
    {!state.error && (dirty
      ? <p role="status" className={`${notices.notice} ${notices.info}`}>{message(en ? "en" : "vi", "workspace.lessons.lesson-editor.changes_not_saved_yet")}</p>
      : draft.sections.length === 0 && state.version === null
        ? <p role="status" className={`${notices.notice} ${notices.info}`}>
          {message(en ? "en" : "vi", "workspace.lessons.lesson-editor.this_draft_exists_but_its_sections_are_empty_write")}
        </p>
        : <p role="status" className={`${notices.notice} ${notices.success}`}>{message(en ? "en" : "vi", "workspace.lessons.lesson-editor.saved")}</p>)}
    {hasSuggestion && <div className={surfaces.preview} lang={draft.output_language}>
      <h3 className={styles.subheading}>{message(en ? "en" : "vi", "workspace.lessons.lesson-editor.ai_result_arrived_after_your_edit")}</h3>
      <p>{message(en ? "en" : "vi", "workspace.lessons.lesson-editor.your_current_draft_remains_unchanged_review_the_result_before")}</p>
      <details><summary>{message(en ? "en" : "vi", "workspace.lessons.lesson-editor.review_ai_result")}</summary>
        {suggestion.map(item => <article key={item.key}><h4>{item.title}</h4><p className={styles.bodyText}>{item.body}</p></article>)}
      </details>
      <button type="button" className={actions.secondary} onClick={() => { setSections(suggestion); revision.current += 1; setDirty(true); }}>
        {message(en ? "en" : "vi", "workspace.lessons.lesson-editor.use_ai_result_in_editor")}
      </button>
    </div>}
    {sections.map((section, index) => <fieldset className={`${surfaces.card} ${styles.section}`} key={section.key} lang={draft.output_language}>
      <legend>{template.sections[index]?.[draft.output_language] ?? section.key}</legend>
      <label className={styles.field}>{message(en ? "en" : "vi", "workspace.lessons.lesson-editor.section_title")}
        <input className={controls.control} maxLength={160} required value={section.title} onChange={event => update(index, { title: event.target.value })} />
      </label>
      <label className={styles.field}>{message(en ? "en" : "vi", "workspace.lessons.lesson-editor.content")}
        <textarea className={controls.control} rows={6} maxLength={20000} value={section.body} onChange={event => update(index, { body: event.target.value })} />
      </label>
    </fieldset>)}
    <button className={actions.primary} disabled={pending}>{pending ? (message(en ? "en" : "vi", "workspace.lessons.lesson-editor.saving")) : message(en ? "en" : "vi", "workspace.lessons.lesson-editor.save_draft")}</button>
  </form>;
}
