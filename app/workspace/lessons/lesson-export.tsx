"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { ExportFormat } from "../../../lib/document-export";
import { message } from "../../../lib/i18n";
import {
  deleteLessonExportFile,
  requestLessonExport,
  retryLessonExport,
  type ExportRequestState,
  type ExportRetryState,
} from "./actions";
import actions from "../../ui/actions.module.css";
import notices from "../../ui/notices.module.css";
import { Select } from "../../ui/select";
import surfaces from "../../ui/surfaces.module.css";
import styles from "./lesson-export.module.css";

export type LessonExportJob = {
  id: string;
  format: ExportFormat;
  target_version: number;
  status: "queued" | "running" | "succeeded" | "failed";
  error_code: string | null;
};

export type LessonExportFile = {
  id: string;
  format: ExportFormat;
  target_version: number;
  filename: string;
  file_size: number;
};

const initialRequest: ExportRequestState = { error: null, jobId: null };
const initialRetry: ExportRetryState = { error: null, retriedAt: null };

export function LessonExport({
  en,
  draftId,
  draftVersion,
  dirty,
  hasSections,
  initialRequestId,
  exportStatus,
  job,
  files,
}: {
  en: boolean;
  draftId: string;
  draftVersion: number;
  dirty: boolean;
  hasSections: boolean;
  initialRequestId: string;
  exportStatus?: string;
  job: LessonExportJob | null;
  files: LessonExportFile[];
}) {
  const lang = en ? "en" : "vi";
  const router = useRouter();
  const [requestState, submitRequest, requestPending] = useActionState(requestLessonExport, initialRequest);
  const [retryState, submitRetry, retryPending] = useActionState(retryLessonExport, initialRetry);
  const [format, setFormat] = useState<ExportFormat>("docx");
  const [requestId, setRequestId] = useState(initialRequestId);

  useEffect(() => {
    if (requestState.error === null && requestState.jobId) {
      setRequestId(crypto.randomUUID());
      router.refresh();
    } else if (requestState.error === "conflict") {
      setRequestId(crypto.randomUUID());
    }
  }, [requestState, router]);

  useEffect(() => {
    if (retryState.error === null && retryState.retriedAt) {
      router.refresh();
    }
  }, [retryState, router]);

  useEffect(() => {
    if (!job || (job.status !== "queued" && job.status !== "running")) return;
    const timer = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(timer);
  }, [job, router]);

  const isActive = job?.status === "queued" || job?.status === "running";

  const jobNotice = (() => {
    if (!job) return null;
    if (job.status === "queued") return { role: "status" as const, tone: notices.info, text: message(lang, "workspace.lessons.export.status_queued") };
    if (job.status === "running") return { role: "status" as const, tone: notices.info, text: message(lang, "workspace.lessons.export.status_running") };
    if (job.status === "succeeded") return { role: "status" as const, tone: notices.success, text: message(lang, "workspace.lessons.export.status_succeeded") };
    const text = job.error_code === "configuration"
      ? message(lang, "workspace.lessons.export.status_failed_config")
      : message(lang, "workspace.lessons.export.status_failed");
    return { role: "alert" as const, tone: notices.error, text };
  })();

  const requestErrorText =
    requestState.error === "empty" ? message(lang, "workspace.lessons.export.error_empty")
      : requestState.error === "conflict" ? message(lang, "workspace.lessons.export.error_conflict")
        : requestState.error ? message(lang, "workspace.lessons.export.error_save") : null;

  return (
    <section className={`${surfaces.panel} ${styles.panel}`} id="lesson-export" aria-labelledby="lesson-export-heading">
      <h2 id="lesson-export-heading" className={styles.heading}>
        {message(lang, "workspace.lessons.export.heading")}
      </h2>

      {exportStatus === "deleted" && (
        <p role="status" className={`${notices.notice} ${notices.success}`}>
          {message(lang, "workspace.lessons.export.file_deleted")}
        </p>
      )}
      {exportStatus === "error" && (
        <p role="alert" className={`${notices.notice} ${notices.error}`}>
          {message(lang, "workspace.lessons.export.file_delete_error")}
        </p>
      )}

      {!hasSections && (
        <p role="status" className={`${notices.notice} ${notices.info}`}>
          {message(lang, "workspace.lessons.export.empty_draft")}
        </p>
      )}

      {dirty && hasSections && (
        <p role="status" className={`${notices.notice} ${notices.info}`}>
          {message(lang, "workspace.lessons.export.save_changes_first")}
        </p>
      )}

      <form className={styles.form} action={submitRequest}>
        <input type="hidden" name="lang" value={lang} />
        <input type="hidden" name="draft_id" value={draftId} />
        <input type="hidden" name="draft_version" value={draftVersion} />
        <input type="hidden" name="request_id" value={requestId} />

        {requestErrorText && (
          <p role="alert" className={`${notices.notice} ${notices.error}`}>
            {requestErrorText}
          </p>
        )}

        <label className={styles.field}>
          {message(lang, "workspace.lessons.export.format")}
          <Select
            name="format"
            value={format}
            onChange={event => {
              setFormat(event.target.value as ExportFormat);
              setRequestId(crypto.randomUUID());
            }}
          >
            <option value="docx">{message(lang, "workspace.lessons.export.format_docx")}</option>
            <option value="pdf">{message(lang, "workspace.lessons.export.format_pdf")}</option>
          </Select>
        </label>

        <div className={styles.actions}>
          <button
            className={actions.primary}
            disabled={requestPending || dirty || !hasSections || isActive}
          >
            {requestPending
              ? message(lang, "workspace.lessons.export.queuing")
              : message(lang, "workspace.lessons.export.export_file")}
          </button>
        </div>
      </form>

      {!jobNotice ? (
        <p className={styles.meta}>{message(lang, "workspace.lessons.export.status_none")}</p>
      ) : (
        <p role={jobNotice.role} className={`${notices.notice} ${jobNotice.tone}`}>
          {jobNotice.text}
        </p>
      )}

      {job?.status === "failed" && job.error_code === "temporary" && (
        <form action={submitRetry} className={styles.form}>
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="id" value={draftId} />
          <input type="hidden" name="job_id" value={job.id} />
          {retryState.error && (
            <p role="alert" className={`${notices.notice} ${notices.error}`}>
              {message(lang, "workspace.lessons.export.error_save")}
            </p>
          )}
          <div className={styles.actions}>
            <button className={actions.secondary} disabled={retryPending}>
              {retryPending
                ? message(lang, "workspace.lessons.export.retrying")
                : message(lang, "workspace.lessons.export.retry_export")}
            </button>
          </div>
        </form>
      )}

      <h3 className={styles.subheading}>{message(lang, "workspace.lessons.export.files_heading")}</h3>
      {files.length === 0 ? (
        <p className={styles.meta}>{message(lang, "workspace.lessons.export.no_files_yet")}</p>
      ) : (
        files.map(file => (
          <article className={surfaces.row} key={file.id}>
            <h4 className={styles.fileTitle}>{file.filename}</h4>
            <p className={styles.meta}>
              {message(lang, "workspace.lessons.export.file_meta", {
                value1: file.format.toUpperCase(),
                value2: file.target_version,
                value3: Math.max(1, Math.ceil(file.file_size / 1024)),
              })}
            </p>
            <div className={styles.actions}>
              <a className={actions.text} href={`/workspace/exports/${file.id}/download`}>
                {message(lang, "workspace.lessons.export.download")}
              </a>
              <form action={deleteLessonExportFile}>
                <input type="hidden" name="lang" value={lang} />
                <input type="hidden" name="draft_id" value={draftId} />
                <input type="hidden" name="file_id" value={file.id} />
                <button className={actions.secondary}>
                  {message(lang, "workspace.lessons.export.delete_file")}
                </button>
              </form>
            </div>
          </article>
        ))
      )}
    </section>
  );
}
