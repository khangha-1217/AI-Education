"use client";

import { useCallback, useRef, useState } from "react";
import type { AIProvider } from "../../../lib/ai-credentials";
import type { Cell, ExamDraft, ExamQuestion } from "../../../lib/exams";
import type { ExamSuggestionJob } from "../../../lib/exam-suggestions";
import { ExamAISuggestions } from "./ai-suggestions";
import { ExamExport, type ExamExportFile, type ExamExportJob } from "./exam-export";
import { ExamForm } from "./exam-form";
import styles from "./exams.module.css";

export function ExamWorkbench({
  editing,
  en,
  topics,
  configured,
  quotaReady,
  requestId,
  exportRequestId,
  exportStatus,
  job,
  exportJob,
  exportFiles,
}: {
  editing: ExamDraft | null;
  en: boolean;
  topics: string[];
  configured: Array<{ provider: AIProvider; model: string }>;
  quotaReady: boolean;
  requestId: string;
  exportRequestId: string;
  exportStatus?: string;
  job: ExamSuggestionJob | null;
  exportJob: ExamExportJob | null;
  exportFiles: ExamExportFile[];
}) {
  const [liveCells, setLiveCells] = useState<Cell[]>(
    editing?.matrix ?? [{ topic: topics[0] ?? "", kind: "multiple_choice", difficulty: "recognition", count: 1, points: 1 }],
  );
  const [liveQuestions, setLiveQuestions] = useState<ExamQuestion[]>(editing?.questions ?? []);
  const [dirty, setDirty] = useState(false);
  const [liveVersion, setLiveVersion] = useState(editing?.version ?? 0);
  const [pendingAiBatch, setPendingAiBatch] = useState<{ nonce: number; items: ExamQuestion[] } | null>(null);
  const batchCounter = useRef(0);

  const handleStateSync = useCallback(
    (cells: Cell[], questions: ExamQuestion[], isDirty: boolean, version: number) => {
      setLiveCells(cells);
      setLiveQuestions(questions);
      setDirty(isDirty);
      setLiveVersion(version);
    },
    [],
  );

  return (
    <div className={styles.work}>
      <ExamForm
        editing={editing}
        en={en}
        topics={topics}
        pendingAiBatch={pendingAiBatch}
        onStateSync={handleStateSync}
      />
      <ExamAISuggestions
        en={en}
        draftId={editing?.id ?? null}
        draftVersion={liveVersion}
        liveCells={liveCells}
        liveQuestions={liveQuestions}
        dirty={dirty}
        configured={configured}
        quotaReady={quotaReady}
        initialRequestId={requestId}
        job={job}
        onApplyApproved={items => {
          batchCounter.current += 1;
          setPendingAiBatch({ nonce: batchCounter.current, items });
        }}
      />
      <ExamExport
        en={en}
        draftId={editing?.id ?? null}
        draftVersion={liveVersion}
        liveCells={liveCells}
        liveQuestions={liveQuestions}
        dirty={dirty}
        initialRequestId={exportRequestId}
        exportStatus={exportStatus}
        job={exportJob}
        files={exportFiles}
      />
    </div>
  );
}
