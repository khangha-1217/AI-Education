"use client";

import { message } from "../../../../lib/i18n";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import notices from "../../../ui/notices.module.css";

export function ImportStatus({ en, status, errorCode }: {
  en: boolean; status: "queued" | "running" | "succeeded" | "failed" | "reviewed" | null; errorCode: string | null;
}) {
  const router = useRouter();
  useEffect(() => {
    if (status !== "queued" && status !== "running") return;
    const timer = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(timer);
  }, [router, status]);
  if (!status) return <p>{message(en ? "en" : "vi", "workspace.questions.import.status.upload_incomplete_or_extraction_not_queued_yet")}</p>;
  const label = status === "queued" ? (message(en ? "en" : "vi", "workspace.questions.import.status.waiting_to_extract"))
    : status === "running" ? (message(en ? "en" : "vi", "workspace.questions.import.status.extracting"))
      : status === "succeeded" ? (message(en ? "en" : "vi", "workspace.questions.import.status.ready_for_review"))
        : status === "reviewed" ? (message(en ? "en" : "vi", "workspace.questions.import.status.questions_saved"))
          : errorCode === "scan" ? (message(en ? "en" : "vi", "workspace.questions.import.status.this_pdf_has_no_text_layer_paste_the_question"))
            : errorCode === "no_questions" ? (message(en ? "en" : "vi", "workspace.questions.import.status.no_numbered_questions_were_found_paste_structured_question_text"))
              : errorCode === "size" ? (message(en ? "en" : "vi", "workspace.questions.import.status.the_file_or_extracted_content_is_too_large"))
                : errorCode === "unsupported" ? (message(en ? "en" : "vi", "workspace.questions.import.status.this_file_format_is_unsupported_or_damaged"))
                  : message(en ? "en" : "vi", "workspace.questions.import.status.extraction_failed_you_can_retry_if_the_problem_is");
  return <p role={status === "failed" ? "alert" : "status"}
    className={`${notices.notice} ${status === "failed" ? notices.error : status === "succeeded" || status === "reviewed" ? notices.success : notices.info}`}>
    {label}
  </p>;
}
