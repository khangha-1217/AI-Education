"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ExportFileRole, ExportFormat } from "../../../lib/document-export";
import {
  checkExamExportReadiness,
  type Cell,
  type ExamQuestion,
  type ExamQuestionIssueReason,
} from "../../../lib/exams";
import { message } from "../../../lib/i18n";
import {
  deleteExamExportFile,
  requestExamExport,
  retryExamExport,
  type ExamExportRequestState,
  type ExamExportRetryState,
} from "./actions";
import actions from "../../ui/actions.module.css";
import notices from "../../ui/notices.module.css";
import { Select } from "../../ui/select";
import surfaces from "../../ui/surfaces.module.css";
import styles from "./exam-export.module.css";

export type ExamExportJob = {
  id: string;
  format: ExportFormat;
  target_version: number;
  status: "queued" | "running" | "succeeded" | "failed";
  error_code: string | null;
};

export type ExamExportFile = {
  id: string;
  role: ExportFileRole;
  format: ExportFormat;
  target_version: number;
  filename: string;
  file_size: number;
};

const initialRequest: ExamExportRequestState = { error: null, jobId: null };
const initialRetry: ExamExportRetryState = { error: null, retriedAt: null };

function reasonLabel(lang: "vi" | "en", reason: ExamQuestionIssueReason): string {
  if (reason === "prompt") return message(lang, "workspace.exams.export.issue_prompt");
  if (reason === "options") return message(lang, "workspace.exams.export.issue_options");
  if (reason === "answer") return message(lang, "workspace.exams.export.issue_answer");
  if (reason === "grading_guide") return message(lang, "workspace.exams.export.issue_grading_guide");
  if (reason === "points") return message(lang, "workspace.exams.export.issue_points");
  return message(lang, "workspace.exams.export.issue_ai_approval");
}

export function ExamExport({
  en,
  draftId,
  draftVersion,
  liveCells,
  liveQuestions,
  dirty,
  initialRequestId,
  exportStatus,
  job,
  files,
}: {
  en: boolean;
  draftId: string | null;
  draftVersion: number;
  liveCells: Cell[];
  liveQuestions: ExamQuestion[];
  dirty: boolean;
  initialRequestId: string;
  exportStatus?: string;
  job: ExamExportJob | null;
  files: ExamExportFile[];
}) {
  const lang = en ? "en" : "vi";
  const router = useRouter();
  const [requestState, submitRequest, requestPending] = useActionState(requestExamExport, initialRequest);
  const [retryState, submitRetry, retryPending] = useActionState(retryExamExport, initialRetry);
  const [format, setFormat] = useState<ExportFormat>("docx");
  const [outputLanguage, setOutputLanguage] = useState<"vi" | "en">(lang);
  const [requestId, setRequestId] = useState(initialRequestId);

  const readiness = useMemo(
    () => checkExamExportReadiness(liveCells, liveQuestions),
    [liveCells, liveQuestions],
  );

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
    if (job.status === "queued") return { role: "status" as const, tone: notices.info, text: message(lang, "workspace.exams.export.status_queued") };
    if (job.status === "running") return { role: "status" as const, tone: notices.info, text: message(lang, "workspace.exams.export.status_running") };
    if (job.status === "succeeded") return { role: "status" as const, tone: notices.success, text: message(lang, "workspace.exams.export.status_succeeded") };
    const text = job.error_code === "configuration"
      ? message(lang, "workspace.exams.export.status_failed_config")
      : message(lang, "workspace.exams.export.status_failed");
    return { role: "alert" as const, tone: notices.error, text };
  })();

  const requestErrorText =
    requestState.error === "not_ready" ? message(lang, "workspace.exams.export.error_not_ready")
      : requestState.error === "conflict" ? message(lang, "workspace.exams.export.error_conflict")
        : requestState.error ? message(lang, "workspace.exams.export.error_save") : null;

  return (
    <section className={`${surfaces.panel} ${styles.panel}`} id="exam-export" aria-labelledby="exam-export-heading">
      <h2 id="exam-export-heading" className={styles.heading}>
        {message(lang, "workspace.exams.export.heading")}
      </h2>

      {!draftId && (
        <p role="status" className={`${notices.notice} ${notices.info}`}>
          {message(lang, "workspace.exams.export.save_draft_first")}
        </p>
      )}

      {draftId && (
        <>
          {exportStatus === "deleted" && (
            <p role="status" className={`${notices.notice} ${notices.success}`}>
              {message(lang, "workspace.exams.export.file_deleted")}
            </p>
          )}
          {exportStatus === "error" && (
            <p role="alert" className={`${notices.notice} ${notices.error}`}>
              {message(lang, "workspace.exams.export.file_delete_error")}
            </p>
          )}

          {!readiness.ready ? (
            <div role="status" className={`${notices.notice} ${notices.info}`}>
              <p>{message(lang, "workspace.exams.export.not_ready")}</p>
              <ul className={styles.issueList}>
                {liveQuestions.length === 0 && (
                  <li>{message(lang, "workspace.exams.export.no_questions")}</li>
                )}
                {readiness.cellIssues.map(issue => (
                  <li key={`cell-${issue.cellIndex}`}>
                    {message(lang, "workspace.exams.export.cell_issue", {
                      value1: issue.cellIndex + 1,
                      value2: issue.topic,
                      value3: issue.actualCount,
                      value4: issue.expectedCount,
                      value5: issue.actualPoints,
                      value6: issue.expectedPoints,
                    })}
                  </li>
                ))}
                {!readiness.totalPointsMatch && (
                  <li>
                    {message(lang, "workspace.exams.export.total_issue", {
                      value1: readiness.actualTotalPoints,
                      value2: readiness.targetTotalPoints,
                    })}
                  </li>
                )}
                {readiness.questionIssues.map(issue => (
                  <li key={`question-${issue.questionId}`}>
                    {message(lang, "workspace.exams.export.question_issue", {
                      value1: issue.questionIndex + 1,
                      value2: issue.reasons.map(r => reasonLabel(lang, r)).join(", "),
                    })}
                  </li>
                ))}
              </ul>
            </div>
          ) : dirty ? (
            <p role="status" className={`${notices.notice} ${notices.info}`}>
              {message(lang, "workspace.exams.export.save_changes_first")}
            </p>
          ) : (
            <p role="status" className={`${notices.notice} ${notices.success}`}>
              {message(lang, "workspace.exams.export.ready")}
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
              {message(lang, "workspace.exams.export.format")}
              <Select
                name="format"
                value={format}
                onChange={event => {
                  setFormat(event.target.value as ExportFormat);
                  setRequestId(crypto.randomUUID());
                }}
              >
                <option value="docx">{message(lang, "workspace.exams.export.format_docx")}</option>
                <option value="pdf">{message(lang, "workspace.exams.export.format_pdf")}</option>
              </Select>
            </label>

            <label className={styles.field}>
              {message(lang, "workspace.exams.export.document_language")}
              <Select
                name="output_language"
                value={outputLanguage}
                onChange={event => {
                  setOutputLanguage(event.target.value as "vi" | "en");
                  setRequestId(crypto.randomUUID());
                }}
              >
                <option value="vi">{message(lang, "common.language_vietnamese")}</option>
                <option value="en">{message(lang, "common.language_english")}</option>
              </Select>
            </label>

            <div className={styles.actions}>
              <button
                className={actions.primary}
                disabled={requestPending || !readiness.ready || dirty || isActive}
              >
                {requestPending
                  ? message(lang, "workspace.exams.export.queuing")
                  : message(lang, "workspace.exams.export.export_files")}
              </button>
            </div>
          </form>

          {!jobNotice ? (
            <p className={styles.meta}>{message(lang, "workspace.exams.export.status_none")}</p>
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
                  {message(lang, "workspace.exams.export.error_save")}
                </p>
              )}
              <div className={styles.actions}>
                <button className={actions.secondary} disabled={retryPending}>
                  {retryPending
                    ? message(lang, "workspace.exams.export.retrying")
                    : message(lang, "workspace.exams.export.retry_export")}
                </button>
              </div>
            </form>
          )}

          <h3 className={styles.subheading}>{message(lang, "workspace.exams.export.files_heading")}</h3>
          {files.length === 0 ? (
            <p className={styles.meta}>{message(lang, "workspace.exams.export.no_files_yet")}</p>
          ) : (
            files.map(file => (
              <article className={surfaces.row} key={file.id}>
                <div className={styles.badges}>
                  <span className={surfaces.learningLabel}>
                    {file.role === "answer_key"
                      ? message(lang, "workspace.exams.export.role_answer_key")
                      : message(lang, "workspace.exams.export.role_document")}
                  </span>
                </div>
                <h4 className={styles.fileTitle}>{file.filename}</h4>
                <p className={styles.meta}>
                  {message(lang, "workspace.exams.export.file_meta", {
                    value1: file.format.toUpperCase(),
                    value2: file.target_version,
                    value3: Math.max(1, Math.ceil(file.file_size / 1024)),
                  })}
                </p>
                <div className={styles.actions}>
                  <a className={actions.text} href={`/workspace/exports/${file.id}/download`}>
                    {message(lang, "workspace.exams.export.download")}
                  </a>
                  <form action={deleteExamExportFile}>
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="draft_id" value={draftId} />
                    <input type="hidden" name="file_id" value={file.id} />
                    <button className={actions.secondary}>
                      {message(lang, "workspace.exams.export.delete_file")}
                    </button>
                  </form>
                </div>
              </article>
            ))
          )}
        </>
      )}
    </section>
  );
}
