"use client";

import { message } from "../../../lib/i18n";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import notices from "../../ui/notices.module.css";

export function JobStatus({ en, status, errorCode }: {
  en: boolean; status: "queued" | "running" | "succeeded" | "failed" | null; errorCode: string | null;
}) {
  const router = useRouter();
  useEffect(() => {
    if (status !== "queued" && status !== "running") return;
    const timer = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(timer);
  }, [router, status]);
  if (!status) return <p>{message(en ? "en" : "vi", "workspace.lessons.job-status.no_generation_task_for_this_draft")}</p>;
  const label = status === "queued" ? (message(en ? "en" : "vi", "workspace.lessons.job-status.waiting_in_queue"))
    : status === "running" ? (message(en ? "en" : "vi", "workspace.lessons.job-status.generating"))
      : status === "succeeded" ? (message(en ? "en" : "vi", "workspace.lessons.job-status.generated"))
        : errorCode === "authentication" ? (message(en ? "en" : "vi", "workspace.lessons.job-status.api_key_was_rejected_update_it_in_ai_settings"))
          : errorCode === "rate_limit" ? (message(en ? "en" : "vi", "workspace.lessons.job-status.provider_returned_http_429_check_your_api_quota_or"))
            : errorCode === "invalid_response" ? (message(en ? "en" : "vi", "workspace.lessons.job-status.the_ai_result_did_not_match_the_lesson_template"))
              : message(en ? "en" : "vi", "workspace.lessons.job-status.generation_failed_you_can_retry_if_the_problem_is");
  return <p role={status === "failed" ? "alert" : "status"}
    className={`${notices.notice} ${status === "failed" ? notices.error : status === "succeeded" ? notices.success : notices.info}`}>
    {label}
  </p>;
}
