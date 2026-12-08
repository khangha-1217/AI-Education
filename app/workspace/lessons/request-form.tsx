"use client";

import { message } from "../../../lib/i18n";

import { useActionState, useState } from "react";
import type { AIProvider } from "../../../lib/ai-credentials";
import type { LessonMode, TemplateSection } from "../../../lib/lessons";
import { requestLesson, type RequestState } from "./actions";
import actions from "../../ui/actions.module.css";
import controls from "../../ui/form-controls.module.css";
import notices from "../../ui/notices.module.css";
import { Select } from "../../ui/select";
import surfaces from "../../ui/surfaces.module.css";
import styles from "./request-form.module.css";

type Template = { code: string; mode: LessonMode; source: string; version: number; sections: TemplateSection[] };
type Existing = { id: string; mode: LessonMode; subject: string; grade: string; topic: string; periods: number;
  objectives: string; output_language: "vi" | "en" };
const initial: RequestState = { error: null, draftId: null };

export function LessonRequestForm({ en, requestId: initialId, templates, configured, quotaReady, editing }: {
  en: boolean; requestId: string; templates: Template[];
  configured: Array<{ provider: AIProvider; model: string }>; quotaReady: boolean; editing: Existing | null;
}) {
  const [state, submit, pending] = useActionState(requestLesson, initial);
  const [mode, setMode] = useState<LessonMode>(editing?.mode ?? "outline");
  const [provider, setProvider] = useState<AIProvider | "">(configured[0]?.provider ?? "");
  const [requestId, setRequestId] = useState(initialId);
  const [ignorePrior, setIgnorePrior] = useState(false);
  const [values, setValues] = useState({ subject: editing?.subject ?? "", grade: editing?.grade ?? "", topic: editing?.topic ?? "",
    periods: editing?.periods ?? 1, objectives: editing?.objectives ?? "", outputLanguage: editing?.output_language ?? (en ? "en" : "vi") });
  const template = templates.find(item => item.mode === mode);
  const selected = configured.find(item => item.provider === provider);
  const change = (key: keyof typeof values, value: string | number) => {
    setValues(current => ({ ...current, [key]: value }));
    if ((state.draftId || editing) && !ignorePrior) { setIgnorePrior(true); setRequestId(crypto.randomUUID()); }
  };
  return <form className={`${surfaces.panel} ${styles.form}`} action={submit} aria-labelledby="lesson-request-heading">
    <h2 className={styles.heading} id="lesson-request-heading">{message(en ? "en" : "vi", "workspace.lessons.request-form.create_a_lesson_plan")}</h2>
    <span className={surfaces.aiLabel}>{message(en ? "en" : "vi", "workspace.lessons.request-form.ai_draft_teacher_review")}</span>
    <input type="hidden" name="lang" value={en ? "en" : "vi"} />
    <input type="hidden" name="request_id" value={requestId} />
    <input type="hidden" name="draft_id" value={ignorePrior ? "" : state.draftId ?? editing?.id ?? ""} />
    <input type="hidden" name="template_code" value={template?.code ?? ""} />
    <input type="hidden" name="template_version" value={template?.version ?? 0} />
    <input type="hidden" name="model" value={selected?.model ?? ""} />
    {state.error && <p role="alert" className={`${notices.notice} ${notices.error}`}>
      {state.error === "quota_config" ? (message(en ? "en" : "vi", "workspace.lessons.request-form.monthly_ai_limit_is_not_configured"))
        : state.error === "quota" ? (message(en ? "en" : "vi", "workspace.lessons.request-form.monthly_ai_limit_reached"))
          : state.error === "credential" ? (message(en ? "en" : "vi", "workspace.lessons.request-form.configure_a_provider_key_and_model_first"))
            : state.error === "conflict" ? (message(en ? "en" : "vi", "workspace.lessons.request-form.this_request_code_is_already_used_with_different_input"))
              : state.error === "invalid" ? (message(en ? "en" : "vi", "workspace.lessons.request-form.check_the_lesson_details"))
                : message(en ? "en" : "vi", "workspace.lessons.request-form.could_not_queue_the_task_your_input_remains_here")}
    </p>}
    {state.draftId && <a className={actions.text} href={`/workspace/lessons?id=${state.draftId}&lang=${en ? "en" : "vi"}`}>
      {message(en ? "en" : "vi", "workspace.lessons.request-form.open_saved_draft")}
    </a>}
    <label className={styles.field}>{message(en ? "en" : "vi", "workspace.lessons.request-form.plan_mode")}
      <Select name="mode" value={mode} onChange={event => { setMode(event.target.value as LessonMode); if (state.draftId || editing) { setIgnorePrior(true); setRequestId(crypto.randomUUID()); } }}>
        <option value="outline">{message(en ? "en" : "vi", "workspace.lessons.request-form.outline")}</option><option value="full">{message(en ? "en" : "vi", "workspace.lessons.request-form.full_lesson_plan")}</option>
      </Select>
    </label>
    {template && <p className={`${surfaces.preview} ${styles.source}`}>{message(en ? "en" : "vi", "workspace.lessons.request-form.template_source")}: {template.source} {message(en ? "en" : "vi", "common.version_prefix")}{template.version}</p>}
    <label className={styles.field}>{message(en ? "en" : "vi", "workspace.lessons.request-form.subject")}
      <input className={controls.control} name="subject" maxLength={160} required value={values.subject} onChange={event => change("subject", event.target.value)} />
    </label>
    <label className={styles.field}>{message(en ? "en" : "vi", "workspace.lessons.request-form.grade")}
      <input className={controls.control} name="grade" maxLength={80} required value={values.grade} onChange={event => change("grade", event.target.value)} />
    </label>
    <label className={styles.field}>{message(en ? "en" : "vi", "workspace.lessons.request-form.topic")}
      <input className={controls.control} name="topic" maxLength={300} required value={values.topic} onChange={event => change("topic", event.target.value)} />
    </label>
    <label className={styles.field}>{message(en ? "en" : "vi", "workspace.lessons.request-form.periods")}
      <input className={controls.control} name="periods" type="number" min={1} max={30} step={1} required value={values.periods} onChange={event => change("periods", Number(event.target.value))} />
    </label>
    <label className={styles.field}>{message(en ? "en" : "vi", "workspace.lessons.request-form.objectives")}
      <textarea className={controls.control} name="objectives" rows={4} maxLength={10000} required value={values.objectives} onChange={event => change("objectives", event.target.value)} />
    </label>
    <label className={styles.field}>{message(en ? "en" : "vi", "workspace.lessons.request-form.output_language")}
      <Select name="output_language" value={values.outputLanguage} onChange={event => change("outputLanguage", event.target.value)}>
        <option value="vi">{message(en ? "en" : "vi", "common.language_vietnamese")}</option><option value="en">{message(en ? "en" : "vi", "common.language_english")}</option>
      </Select>
    </label>
    <label className={styles.field}>{message(en ? "en" : "vi", "workspace.lessons.request-form.ai_provider")}
      <Select name="provider" value={provider} onChange={event => { setProvider(event.target.value as AIProvider); setRequestId(crypto.randomUUID()); }}>
        {configured.length === 0 && <option value="">{message(en ? "en" : "vi", "workspace.lessons.request-form.configure_a_key_first")}</option>}
        {configured.map(item => <option value={item.provider} key={item.provider}>{item.provider === "meta" ? message(en ? "en" : "vi", "providers.meta_muse") : item.provider === "llama" ? message(en ? "en" : "vi", "providers.meta_llama") : item.provider} · {item.model}</option>)}
      </Select>
    </label>
    <a className={actions.text} href={`/workspace/ai-settings?lang=${en ? "en" : "vi"}`}>{message(en ? "en" : "vi", "workspace.lessons.request-form.manage_provider_keys")}</a>
    <button className={actions.primary} disabled={pending || !quotaReady || !selected || !template}>
      {pending ? (message(en ? "en" : "vi", "workspace.lessons.request-form.queuing")) : message(en ? "en" : "vi", "workspace.lessons.request-form.generate_draft")}
    </button>
  </form>;
}
