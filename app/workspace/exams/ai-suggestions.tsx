"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { AIProvider } from "../../../lib/ai-credentials";
import type { Cell, ExamQuestion } from "../../../lib/exams";
import {
  findMissingCells,
  suggestionMatchesCell,
  type ExamOutputLanguage,
  type ExamSuggestion,
  type ExamSuggestionJob,
} from "../../../lib/exam-suggestions";
import { message } from "../../../lib/i18n";
import {
  discardExamSuggestionAction,
  requestExamSuggestions,
  retryExamSuggestions,
  saveApprovedSuggestionsToBank,
  type RequestSuggestionState,
  type RetrySuggestionState,
  type SaveBankState,
} from "./actions";
import actions from "../../ui/actions.module.css";
import controls from "../../ui/form-controls.module.css";
import notices from "../../ui/notices.module.css";
import { Select } from "../../ui/select";
import surfaces from "../../ui/surfaces.module.css";
import styles from "./ai-suggestions.module.css";

type EditableSuggestion = ExamSuggestion & {
  approved: boolean;
  draftOptions: [string, string, string, string];
};

const initialRequestState: RequestSuggestionState = { error: null, jobId: null };
const initialRetryState: RetrySuggestionState = { error: null, retriedAt: null };
const initialBankState: SaveBankState = { error: null, savedIds: null, savedCount: 0 };

function toEditable(item: ExamSuggestion): EditableSuggestion {
  const opts = item.options ?? [];
  return {
    ...item,
    approved: false,
    draftOptions: [opts[0] ?? "", opts[1] ?? "", opts[2] ?? "", opts[3] ?? ""],
  };
}

function compactOptions(draftOptions: [string, string, string, string]): string[] {
  return draftOptions.map(o => o.trim()).filter(Boolean);
}

function difficultyLabel(en: boolean, difficulty: Cell["difficulty"]): string {
  const lang = en ? "en" : "vi";
  if (difficulty === "recognition") return message(lang, "workspace.exams.exam-form.recognition");
  if (difficulty === "comprehension") return message(lang, "workspace.exams.exam-form.comprehension");
  if (difficulty === "application") return message(lang, "workspace.exams.exam-form.application");
  return message(lang, "workspace.exams.exam-form.advanced_application");
}

function kindLabel(en: boolean, kind: Cell["kind"]): string {
  const lang = en ? "en" : "vi";
  return kind === "essay"
    ? message(lang, "workspace.exams.exam-form.essay")
    : message(lang, "workspace.exams.exam-form.multiple_choice");
}

function providerLabel(en: boolean, provider: AIProvider): string {
  const lang = en ? "en" : "vi";
  if (provider === "meta") return message(lang, "providers.meta_muse");
  if (provider === "llama") return message(lang, "providers.meta_llama");
  return provider;
}

export function ExamAISuggestions({
  en,
  draftId,
  draftVersion,
  liveCells,
  liveQuestions,
  dirty,
  configured,
  quotaReady,
  initialRequestId,
  job,
  onApplyApproved,
}: {
  en: boolean;
  draftId: string | null;
  draftVersion: number;
  liveCells: Cell[];
  liveQuestions: ExamQuestion[];
  dirty: boolean;
  configured: Array<{ provider: AIProvider; model: string }>;
  quotaReady: boolean;
  initialRequestId: string;
  job: ExamSuggestionJob | null;
  onApplyApproved: (approvedQuestions: ExamQuestion[]) => void;
}) {
  const lang = en ? "en" : "vi";
  const router = useRouter();
  const [requestState, submitRequest, requestPending] = useActionState(requestExamSuggestions, initialRequestState);
  const [retryState, submitRetry, retryPending] = useActionState(retryExamSuggestions, initialRetryState);
  const [bankState, submitBank, bankPending] = useActionState(saveApprovedSuggestionsToBank, initialBankState);

  const [outputLanguage, setOutputLanguage] = useState<ExamOutputLanguage>(lang);
  const [provider, setProvider] = useState<AIProvider | "">(configured[0]?.provider ?? "");
  const [requestId, setRequestId] = useState(initialRequestId);

  const [suggestions, setSuggestions] = useState<EditableSuggestion[]>(() =>
    job?.status === "succeeded" && Array.isArray(job.result) ? job.result.map(toEditable) : [],
  );
  const [discardedIds, setDiscardedIds] = useState<string[]>(() => job?.review?.discardedIds ?? []);
  const [appliedIds, setAppliedIds] = useState<string[]>(() => job?.review?.appliedIds ?? []);
  const [savedIds, setSavedIds] = useState<Record<string, string>>(() => job?.review?.savedIds ?? {});
  const [discardingId, setDiscardingId] = useState<string | null>(null);
  const [discardError, setDiscardError] = useState(false);

  const loadedJobSignature = useRef<string>(
    job ? `${job.id}:${job.status}:${job.result?.length ?? 0}` : "",
  );

  // Sync newly completed job results without clobbering active teacher suggestion edits.
  useEffect(() => {
    const signature = job ? `${job.id}:${job.status}:${job.result?.length ?? 0}` : "";
    if (signature !== loadedJobSignature.current) {
      loadedJobSignature.current = signature;
      setSuggestions(job?.status === "succeeded" && Array.isArray(job.result) ? job.result.map(toEditable) : []);
      setDiscardedIds(job?.review?.discardedIds ?? []);
      setAppliedIds(job?.review?.appliedIds ?? []);
      setSavedIds(job?.review?.savedIds ?? {});
    } else if (job?.review) {
      setDiscardedIds(current => [...new Set([...current, ...(job.review.discardedIds ?? [])])]);
      setAppliedIds(current => [...new Set([...current, ...(job.review.appliedIds ?? [])])]);
      setSavedIds(current => ({ ...current, ...(job.review.savedIds ?? {}) }));
    }
  }, [job]);

  useEffect(() => {
    if (bankState.error === null && bankState.savedIds) {
      setSavedIds(current => ({ ...current, ...bankState.savedIds }));
    }
  }, [bankState]);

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

  const liveMissingCells = useMemo(() => findMissingCells(liveCells, liveQuestions), [liveCells, liveQuestions]);
  const selectedProvider = configured.find(item => item.provider === provider);
  const isJobActive = job?.status === "queued" || job?.status === "running";

  const activeSuggestions = suggestions.filter(item => !discardedIds.includes(item.id));
  const approvedSuggestions = activeSuggestions.filter(item => item.approved);

  const compatibleApprovedToApply = approvedSuggestions.filter(item => {
    if (appliedIds.includes(item.id)) return false;
    if (!suggestionMatchesCell(item, liveCells)) return false;
    if (liveQuestions.some(q => q.id === item.id)) return false;
    if (!item.prompt.trim()) return false;
    if (item.kind === "multiple_choice") {
      const opts = compactOptions(item.draftOptions);
      if (opts.length < 2 || item.answer_index === null || item.answer_index < 0 || item.answer_index >= opts.length) {
        return false;
      }
    } else if (!item.grading_guide?.trim()) {
      return false;
    }
    return Number.isFinite(item.points) && item.points > 0 && item.points <= 100;
  });

  const approvedForBankPayload = approvedSuggestions
    .filter(item => !Object.hasOwn(savedIds, item.id))
    .map(item => {
      if (item.kind === "multiple_choice") {
        const opts = compactOptions(item.draftOptions);
        return {
          suggestion_id: item.id,
          approved: true,
          topic: item.topic,
          kind: item.kind,
          difficulty: item.difficulty,
          prompt: item.prompt,
          options: opts,
          answer_index: item.answer_index,
          grading_guide: null,
        };
      }
      return {
        suggestion_id: item.id,
        approved: true,
        topic: item.topic,
        kind: item.kind,
        difficulty: item.difficulty,
        prompt: item.prompt,
        options: null,
        answer_index: null,
        grading_guide: item.grading_guide,
      };
    });

  const updateSuggestion = (id: string, change: Partial<EditableSuggestion>) => {
    setSuggestions(current => current.map(item => (item.id === id ? { ...item, ...change } : item)));
  };

  const handleDiscard = async (suggestionId: string) => {
    if (!job) return;
    setDiscardError(false);
    setDiscardingId(suggestionId);
    const result = await discardExamSuggestionAction(job.id, suggestionId);
    setDiscardingId(null);
    if (result.error) {
      setDiscardError(true);
      return;
    }
    setDiscardedIds(current => [...new Set([...current, suggestionId])]);
  };

  const handleAddApprovedToExam = () => {
    if (!job || compatibleApprovedToApply.length === 0) return;
    const built: ExamQuestion[] = compatibleApprovedToApply.map(item => ({
      id: item.id,
      bank_id: savedIds[item.id] ?? null,
      cell: item.cell,
      points: item.points,
      topic: liveCells[item.cell]?.topic ?? item.topic,
      kind: item.kind,
      difficulty: item.difficulty,
      prompt: item.prompt.trim(),
      options: item.kind === "multiple_choice" ? compactOptions(item.draftOptions) : null,
      answer_index: item.kind === "multiple_choice" ? item.answer_index : null,
      grading_guide: item.kind === "essay" ? (item.grading_guide ?? "").trim() : null,
      source: "ai",
      ai_approved: true,
      suggestion_job_id: job.id,
    }));
    onApplyApproved(built);
  };

  const jobStatusNotice = (() => {
    if (!job) return null;
    if (job.status === "queued") return { role: "status" as const, tone: notices.info, text: message(lang, "workspace.exams.ai.status_queued") };
    if (job.status === "running") return { role: "status" as const, tone: notices.info, text: message(lang, "workspace.exams.ai.status_running") };
    if (job.status === "succeeded") return { role: "status" as const, tone: notices.success, text: message(lang, "workspace.exams.ai.status_succeeded") };
    const text =
      job.error_code === "authentication" ? message(lang, "workspace.exams.ai.status_auth_error")
        : job.error_code === "rate_limit" ? message(lang, "workspace.exams.ai.status_rate_limit")
          : job.error_code === "invalid_response" ? message(lang, "workspace.exams.ai.status_invalid_response")
            : message(lang, "workspace.exams.ai.status_failed");
    return { role: "alert" as const, tone: notices.error, text };
  })();

  const requestErrorText =
    requestState.error === "quota_config" ? message(lang, "workspace.exams.ai.error_quota_config")
      : requestState.error === "quota" ? message(lang, "workspace.exams.ai.error_quota")
        : requestState.error === "credential" ? message(lang, "workspace.exams.ai.error_credential")
          : requestState.error === "conflict" ? message(lang, "workspace.exams.ai.error_conflict")
            : requestState.error === "no_missing_cells" ? message(lang, "workspace.exams.ai.error_no_missing")
              : requestState.error === "too_many_missing" ? message(lang, "workspace.exams.ai.error_too_many")
                : requestState.error ? message(lang, "workspace.exams.ai.error_save") : null;

  return (
    <section
      className={`${surfaces.panel} ${styles.panel}`}
      id="exam-ai-suggestions"
      aria-labelledby="exam-ai-heading"
    >
      <div className={styles.header}>
        <h2 id="exam-ai-heading" className={styles.heading}>
          {message(lang, "workspace.exams.ai.heading")}
        </h2>
        <span className={surfaces.aiLabel}>
          {message(lang, "workspace.exams.ai.ai_draft_teacher_review")}
        </span>
      </div>

      {!draftId && (
        <p role="status" className={`${notices.notice} ${notices.info}`}>
          {message(lang, "workspace.exams.ai.save_draft_first")}
        </p>
      )}

      {draftId && !quotaReady && (
        <p role="status" className={`${notices.notice} ${notices.info}`}>
          {message(lang, "workspace.exams.ai.quota_not_configured")}
        </p>
      )}

      {draftId && (
        <>
          {liveMissingCells.length === 0 ? (
            <p role="status" className={`${notices.notice} ${notices.success}`}>
              {message(lang, "workspace.exams.ai.all_cells_sufficient")}
            </p>
          ) : (
            <div>
              <h3 className={styles.subheading}>{message(lang, "workspace.exams.ai.missing_cells_summary")}</h3>
              <ul className={styles.missingList}>
                {liveMissingCells.map(cell => (
                  <li key={cell.cell}>
                    {message(lang, "workspace.exams.ai.missing_cell_item", {
                      value1: cell.cell + 1,
                      value2: cell.topic,
                      value3: kindLabel(en, cell.kind),
                      value4: difficultyLabel(en, cell.difficulty),
                      value5: cell.missingCount,
                    })}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {dirty && liveMissingCells.length > 0 && (
            <p role="status" className={`${notices.notice} ${notices.info}`}>
              {message(lang, "workspace.exams.ai.save_changes_before_request")}
            </p>
          )}

          <form className={styles.form} action={submitRequest}>
            <input type="hidden" name="lang" value={lang} />
            <input type="hidden" name="draft_id" value={draftId} />
            <input type="hidden" name="request_id" value={requestId} />
            <input type="hidden" name="model" value={selectedProvider?.model ?? ""} />

            {requestErrorText && (
              <p role="alert" className={`${notices.notice} ${notices.error}`}>
                {requestErrorText}
              </p>
            )}

            <div className={styles.twoFields}>
              <label className={styles.field}>
                {message(lang, "workspace.exams.ai.output_language")}
                <Select
                  name="output_language"
                  value={outputLanguage}
                  onChange={event => {
                    setOutputLanguage(event.target.value as ExamOutputLanguage);
                    setRequestId(crypto.randomUUID());
                  }}
                >
                  <option value="vi">{message(lang, "common.language_vietnamese")}</option>
                  <option value="en">{message(lang, "common.language_english")}</option>
                </Select>
              </label>

              <label className={styles.field}>
                {message(lang, "workspace.exams.ai.ai_provider")}
                <Select
                  name="provider"
                  value={provider}
                  onChange={event => {
                    setProvider(event.target.value as AIProvider);
                    setRequestId(crypto.randomUUID());
                  }}
                >
                  {configured.length === 0 && (
                    <option value="">{message(lang, "workspace.exams.ai.configure_a_key_first")}</option>
                  )}
                  {configured.map(item => (
                    <option value={item.provider} key={item.provider}>
                      {providerLabel(en, item.provider)} · {item.model}
                    </option>
                  ))}
                </Select>
              </label>
            </div>

            <div className={styles.actions}>
              <button
                className={actions.primary}
                disabled={
                  requestPending ||
                  !quotaReady ||
                  !selectedProvider ||
                  liveMissingCells.length === 0 ||
                  dirty ||
                  isJobActive
                }
              >
                {requestPending
                  ? message(lang, "workspace.exams.ai.queuing")
                  : message(lang, "workspace.exams.ai.request_suggestions")}
              </button>
              <a className={actions.text} href={`/workspace/ai-settings?lang=${lang}`}>
                {message(lang, "workspace.exams.ai.manage_provider_keys")}
              </a>
            </div>
          </form>

          {!jobStatusNotice ? (
            <p className={styles.meta}>{message(lang, "workspace.exams.ai.status_none")}</p>
          ) : (
            <p role={jobStatusNotice.role} className={`${notices.notice} ${jobStatusNotice.tone}`}>
              {jobStatusNotice.text}
            </p>
          )}

          {job?.status === "failed" && ["temporary", "rate_limit"].includes(job.error_code ?? "") && (
            <form action={submitRetry} className={styles.form}>
              <input type="hidden" name="lang" value={lang} />
              <input type="hidden" name="id" value={draftId} />
              <input type="hidden" name="job_id" value={job.id} />
              {retryState.error && (
                <p role="alert" className={`${notices.notice} ${notices.error}`}>
                  {retryState.error === "quota"
                    ? message(lang, "workspace.exams.ai.error_quota")
                    : retryState.error === "quota_config"
                      ? message(lang, "workspace.exams.ai.error_quota_config")
                      : message(lang, "workspace.exams.ai.error_save")}
                </p>
              )}
              <div className={styles.actions}>
                <button className={actions.secondary} disabled={retryPending}>
                  {retryPending
                    ? message(lang, "workspace.exams.ai.retrying")
                    : message(lang, "workspace.exams.ai.retry_task")}
                </button>
              </div>
            </form>
          )}

          {job?.status === "succeeded" && (
            <div className={styles.form} lang={job.payload.outputLanguage}>
              {(job.draft_version !== draftVersion || dirty) && (
                <p role="status" className={`${notices.notice} ${notices.info}`}>
                  {message(lang, "workspace.exams.ai.late_result_notice")}
                </p>
              )}

              {discardError && (
                <p role="alert" className={`${notices.notice} ${notices.error}`}>
                  {message(lang, "workspace.exams.ai.discard_error")}
                </p>
              )}

              {bankState.error && (
                <p role="alert" className={`${notices.notice} ${notices.error}`}>
                  {message(lang, "workspace.exams.ai.save_bank_error")}
                </p>
              )}

              {bankState.error === null && bankState.savedCount > 0 && (
                <p role="status" className={`${notices.notice} ${notices.success}`}>
                  {message(lang, "workspace.exams.ai.saved_to_bank_success", { value1: bankState.savedCount })}
                </p>
              )}

              {activeSuggestions.length === 0 ? (
                <p className={styles.meta}>{message(lang, "workspace.exams.ai.all_suggestions_reviewed")}</p>
              ) : (
                <>
                  {activeSuggestions.map((item, index) => {
                    const isApplied = liveQuestions.some(q => q.id === item.id) || appliedIds.includes(item.id);
                    const isSavedToBank = Object.hasOwn(savedIds, item.id);
                    const cellMatches = suggestionMatchesCell(item, liveCells);
                    const compactedOptions = compactOptions(item.draftOptions);
                    const visibleOptionsCount = Math.max(2, compactedOptions.length);
                    const promptInvalid = item.approved && !item.prompt.trim();
                    const optionsInvalid = item.approved && item.kind === "multiple_choice" && compactedOptions.length < 2;
                    const guideInvalid = item.approved && item.kind === "essay" && !(item.grading_guide ?? "").trim();
                    const pointsInvalid = item.approved && (!Number.isFinite(item.points) || item.points <= 0 || item.points > 100);
                    return (
                      <fieldset className={`${surfaces.card} ${styles.suggestionCard}`} key={item.id}>
                        <legend>
                          {message(lang, "workspace.exams.ai.suggestion_heading", { value1: index + 1 })}
                        </legend>
                        <div className={styles.badges}>
                          <span className={surfaces.aiLabel}>
                            {item.approved
                              ? message(lang, "workspace.exams.ai.badge_approved")
                              : message(lang, "workspace.exams.ai.badge_pending")}
                          </span>
                          {isApplied && (
                            <span className={surfaces.learningLabel}>
                              {message(lang, "workspace.exams.ai.badge_applied")}
                            </span>
                          )}
                          {isSavedToBank && (
                            <span className={surfaces.learningLabel}>
                              {message(lang, "workspace.exams.ai.badge_saved_bank")}
                            </span>
                          )}
                        </div>
                        <p className={styles.meta}>
                          {message(lang, "workspace.exams.exam-form.cell", { value1: item.cell + 1 })} · {item.topic} · {kindLabel(en, item.kind)} · {difficultyLabel(en, item.difficulty)}
                        </p>
                        {!cellMatches && (
                          <p role="status" className={`${notices.notice} ${notices.info}`}>
                            {message(lang, "workspace.exams.ai.cell_mismatch")}
                          </p>
                        )}
                        <label className={styles.field}>
                          {message(lang, "workspace.exams.exam-form.question_2")}
                          <textarea
                            className={controls.control}
                            rows={3}
                            maxLength={10000}
                            aria-invalid={promptInvalid || undefined}
                            value={item.prompt}
                            onChange={event => updateSuggestion(item.id, { prompt: event.target.value })}
                          />
                        </label>
                        {item.kind === "multiple_choice" ? (
                          <>
                            {[0, 1, 2, 3].map(optionIndex => (
                              <label className={styles.field} key={optionIndex}>
                                {message(lang, "workspace.exams.ai.option_label", { value1: String.fromCharCode(65 + optionIndex) })}
                                <input
                                  className={controls.control}
                                  maxLength={1000}
                                  aria-invalid={(optionsInvalid && optionIndex < 2) || undefined}
                                  value={item.draftOptions[optionIndex]}
                                  onChange={event => {
                                    const next: [string, string, string, string] = [...item.draftOptions] as [string, string, string, string];
                                    next[optionIndex] = event.target.value;
                                    const compacted = compactOptions(next);
                                    const nextAnswer = item.answer_index !== null && item.answer_index >= compacted.length
                                      ? Math.max(0, compacted.length - 1)
                                      : item.answer_index;
                                    updateSuggestion(item.id, { draftOptions: next, answer_index: nextAnswer });
                                  }}
                                />
                              </label>
                            ))}
                            <label className={styles.field}>
                              {message(lang, "workspace.exams.exam-form.correct_answer")}
                              <Select
                                value={item.answer_index ?? 0}
                                onChange={event => updateSuggestion(item.id, { answer_index: Number(event.target.value) })}
                              >
                                {Array.from({ length: visibleOptionsCount }, (_, i) => (
                                  <option key={i} value={i}>{String.fromCharCode(65 + i)}</option>
                                ))}
                              </Select>
                            </label>
                          </>
                        ) : (
                          <label className={styles.field}>
                            {message(lang, "workspace.exams.exam-form.grading_guide")}
                            <textarea
                              className={controls.control}
                              rows={3}
                              maxLength={10000}
                              aria-invalid={guideInvalid || undefined}
                              value={item.grading_guide ?? ""}
                              onChange={event => updateSuggestion(item.id, { grading_guide: event.target.value })}
                            />
                          </label>
                        )}
                        <label className={styles.field}>
                          {message(lang, "workspace.exams.exam-form.points")}
                          <input
                            className={controls.control}
                            type="number"
                            min={0.001}
                            max={100}
                            step="any"
                            aria-invalid={pointsInvalid || undefined}
                            value={item.points}
                            onChange={event => updateSuggestion(item.id, { points: Number(event.target.value) })}
                          />
                        </label>
                        <div className={styles.actions}>
                          <button
                            type="button"
                            className={item.approved ? actions.secondary : actions.primary}
                            onClick={() => updateSuggestion(item.id, { approved: !item.approved })}
                          >
                            {item.approved
                              ? message(lang, "workspace.exams.ai.unapprove")
                              : message(lang, "workspace.exams.ai.approve")}
                          </button>
                          <button
                            type="button"
                            className={actions.secondary}
                            disabled={discardingId === item.id}
                            onClick={() => handleDiscard(item.id)}
                          >
                            {discardingId === item.id
                              ? message(lang, "workspace.exams.ai.discarding")
                              : message(lang, "workspace.exams.ai.discard")}
                          </button>
                        </div>
                      </fieldset>
                    );
                  })}

                  <p className={styles.summary}>
                    {message(lang, "workspace.exams.ai.approved_count", { value1: approvedSuggestions.length })}
                  </p>

                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={actions.primary}
                      disabled={compatibleApprovedToApply.length === 0}
                      onClick={handleAddApprovedToExam}
                    >
                      {message(lang, "workspace.exams.ai.add_approved_to_exam")}
                    </button>

                    <form action={submitBank}>
                      <input type="hidden" name="lang" value={lang} />
                      <input type="hidden" name="job_id" value={job.id} />
                      <input type="hidden" name="questions" value={JSON.stringify(approvedForBankPayload)} />
                      <button
                        className={actions.secondary}
                        disabled={bankPending || approvedForBankPayload.length === 0}
                      >
                        {bankPending
                          ? message(lang, "workspace.exams.ai.saving_to_bank")
                          : message(lang, "workspace.exams.ai.save_approved_to_bank")}
                      </button>
                    </form>
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
