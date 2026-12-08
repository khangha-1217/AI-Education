import type { Question } from "./questions";

export type Cell = {
  topic: string;
  kind: Question["kind"];
  difficulty: Question["difficulty"];
  count: number;
  points: number;
};
export type ExamQuestion = Question & {
  bank_id: string | null;
  cell: number;
  points: number;
  source?: "bank" | "ai";
  ai_approved?: boolean;
  suggestion_job_id?: string | null;
};
export type ExamDraft = {
  id: string; title: string; matrix: Cell[]; questions: ExamQuestion[]; version: number;
};
export type CellCheck = { index: number; expected: number; actual: number; targetPoints: number; actualPoints: number };
export type ExamCellIssue = {
  cellIndex: number;
  topic: string;
  expectedCount: number;
  actualCount: number;
  expectedPoints: number;
  actualPoints: number;
};
export type ExamQuestionIssueReason = "prompt" | "options" | "answer" | "grading_guide" | "points" | "ai_approval";
export type ExamQuestionIssue = {
  questionIndex: number;
  questionId: string;
  reasons: ExamQuestionIssueReason[];
};
export type ExamExportReadiness = {
  ready: boolean;
  targetTotalPoints: number;
  actualTotalPoints: number;
  totalPointsMatch: boolean;
  cellIssues: ExamCellIssue[];
  questionIssues: ExamQuestionIssue[];
};

const kinds = new Set(["multiple_choice", "essay"]);
const difficulties = new Set(["recognition", "comprehension", "application", "advanced_application"]);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseMatrix(value: unknown): Cell[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 60) return null;
  const cells: Cell[] = [];
  const keys = new Set<string>();
  for (const raw of value) {
    if (!raw || typeof raw !== "object") return null;
    const item = raw as Record<string, unknown>;
    const topic = typeof item.topic === "string" ? item.topic.trim() : "";
    if (!topic || topic.length > 160 || !kinds.has(String(item.kind)) ||
      !difficulties.has(String(item.difficulty)) ||
      !Number.isInteger(item.count) || Number(item.count) < 1 || Number(item.count) > 100 ||
      typeof item.points !== "number" || !Number.isFinite(item.points) || item.points <= 0 || item.points > 100 ||
      Math.abs(Math.round(item.points * 100) - item.points * 100) > 1e-8) return null;
    const key = `${topic.toLocaleLowerCase()}\u0000${item.kind}\u0000${item.difficulty}`;
    if (keys.has(key)) return null;
    keys.add(key);
    cells.push({ topic, kind: item.kind as Cell["kind"], difficulty: item.difficulty as Cell["difficulty"], count: Number(item.count), points: item.points });
  }
  return cells;
}

export function allocateQuestions(cells: Cell[], bank: Question[]): ExamQuestion[] {
  const used = new Set<string>();
  return cells.flatMap((cell, index) => {
    const matches = bank.filter(q => !used.has(q.id) && q.topic.toLocaleLowerCase() === cell.topic.toLocaleLowerCase() && q.kind === cell.kind && q.difficulty === cell.difficulty).slice(0, cell.count);
    matches.forEach(q => used.add(q.id));
    return matches.map(q => ({ ...q, bank_id: q.id, cell: index, points: cell.points / cell.count }));
  });
}

export function validateExam(cells: Cell[], questions: ExamQuestion[]): CellCheck[] {
  return cells.map((cell, index) => {
    const selected = questions.filter(q => q.cell === index);
    return { index, expected: cell.count, actual: selected.length, targetPoints: cell.points,
      actualPoints: Math.round(selected.reduce((sum, q) => sum + q.points, 0) * 100) / 100 };
  });
}

export function validExamQuestions(value: unknown, cells: Cell[]): value is ExamQuestion[] {
  if (!Array.isArray(value) || value.length > 300) return false;
  const seen = new Set<string>();
  return value.every((raw) => {
    if (!raw || typeof raw !== "object") return false;
    const q = raw as ExamQuestion;
    const cell = cells[q.cell];
    if (!cell || typeof q.id !== "string" ||
      (q.bank_id !== null && typeof q.bank_id !== "string") ||
      typeof q.topic !== "string" ||
      !uuid.test(q.id) ||
      (q.bank_id !== null ? !uuid.test(q.bank_id) : q.source !== "ai" || q.ai_approved !== true) ||
      (q.source !== undefined && q.source !== "bank" && q.source !== "ai") ||
      (q.source === "ai" && q.ai_approved !== true) ||
      (q.suggestion_job_id !== undefined && q.suggestion_job_id !== null && (typeof q.suggestion_job_id !== "string" || !uuid.test(q.suggestion_job_id))) ||
      seen.has(q.id) ||
      q.topic.toLocaleLowerCase() !== cell.topic.toLocaleLowerCase() || q.kind !== cell.kind || q.difficulty !== cell.difficulty ||
      typeof q.prompt !== "string" || !q.prompt.trim() || q.prompt.length > 10000 ||
      typeof q.points !== "number" || !Number.isFinite(q.points) || q.points <= 0 || q.points > 100) return false;
    seen.add(q.id);
    if (q.kind === "essay") return q.options === null && q.answer_index === null && typeof q.grading_guide === "string" && q.grading_guide.trim().length > 0 && q.grading_guide.length <= 10000;
    return Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= 4 &&
      q.options.every(option => typeof option === "string" && option.trim().length > 0 && option.length <= 1000) &&
      Number.isInteger(q.answer_index) && q.answer_index! >= 0 && q.answer_index! < q.options.length && q.grading_guide === null;
  });
}

export function validExamDraftQuestions(value: unknown, cells: Cell[]): value is ExamQuestion[] {
  if (!Array.isArray(value) || value.length > 300) return false;
  const seen = new Set<string>();
  return value.every((raw) => {
    if (!raw || typeof raw !== "object") return false;
    const q = raw as ExamQuestion;
    const cell = cells[q.cell];
    if (!cell || typeof q.id !== "string" ||
      (q.bank_id !== null && typeof q.bank_id !== "string") ||
      typeof q.topic !== "string" ||
      !uuid.test(q.id) ||
      (q.bank_id !== null && !uuid.test(q.bank_id)) ||
      (q.source !== undefined && q.source !== "bank" && q.source !== "ai") ||
      (q.ai_approved !== undefined && typeof q.ai_approved !== "boolean") ||
      (q.suggestion_job_id !== undefined && q.suggestion_job_id !== null && (typeof q.suggestion_job_id !== "string" || !uuid.test(q.suggestion_job_id))) ||
      seen.has(q.id) ||
      q.topic.toLocaleLowerCase() !== cell.topic.toLocaleLowerCase() || q.kind !== cell.kind || q.difficulty !== cell.difficulty ||
      typeof q.prompt !== "string" || q.prompt.length > 10000 ||
      typeof q.points !== "number" || !Number.isFinite(q.points) || q.points < 0 || q.points > 100) return false;
    seen.add(q.id);
    if (q.kind === "essay") return q.options === null && q.answer_index === null && (q.grading_guide === null || (typeof q.grading_guide === "string" && q.grading_guide.length <= 10000));
    return Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= 4 &&
      q.options.every(option => typeof option === "string" && option.length <= 1000) &&
      (q.answer_index === null || (Number.isInteger(q.answer_index) && q.answer_index >= 0 && q.answer_index < q.options.length)) &&
      q.grading_guide === null;
  });
}

export type ExamExportPayload = {
  title: string;
  matrix: Cell[];
  questions: ExamQuestion[];
  version: number;
  language: "vi" | "en";
};

export function isExamExportPayload(value: unknown): value is ExamExportPayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  if (
    typeof item.title !== "string" || !item.title.trim() || item.title.length > 160 ||
    typeof item.version !== "number" || !Number.isInteger(item.version) || item.version < 1 ||
    (item.language !== "vi" && item.language !== "en")
  ) {
    return false;
  }
  const matrix = parseMatrix(item.matrix);
  if (!matrix || !validExamQuestions(item.questions, matrix)) return false;
  return checkExamExportReadiness(matrix, item.questions).ready;
}

export function checkExamExportReadiness(cells: Cell[], questions: ExamQuestion[]): ExamExportReadiness {
  const checks = validateExam(cells, questions);
  const cellIssues: ExamCellIssue[] = [];
  for (let i = 0; i < cells.length; i++) {
    const check = checks[i];
    const targetRounded = Math.round(check.targetPoints * 100) / 100;
    const actualRounded = Math.round(check.actualPoints * 100) / 100;
    if (check.actual !== check.expected || Math.abs(actualRounded - targetRounded) > 0.01) {
      cellIssues.push({
        cellIndex: i,
        topic: cells[i].topic,
        expectedCount: check.expected,
        actualCount: check.actual,
        expectedPoints: targetRounded,
        actualPoints: actualRounded,
      });
    }
  }

  const questionIssues: ExamQuestionIssue[] = [];
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const reasons: ExamQuestionIssueReason[] = [];
    if (typeof q.prompt !== "string" || !q.prompt.trim() || q.prompt.length > 10000) {
      reasons.push("prompt");
    }
    if (typeof q.points !== "number" || !Number.isFinite(q.points) || q.points <= 0 || q.points > 100) {
      reasons.push("points");
    }
    if (q.source === "ai" && q.ai_approved !== true) {
      reasons.push("ai_approval");
    }
    if (q.kind === "multiple_choice") {
      const validOpts = Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= 4 &&
        q.options.every(option => typeof option === "string" && option.trim().length > 0 && option.length <= 1000);
      if (!validOpts) reasons.push("options");
      if (!validOpts || !Number.isInteger(q.answer_index) || q.answer_index! < 0 || q.answer_index! >= q.options!.length) {
        reasons.push("answer");
      }
    } else if (typeof q.grading_guide !== "string" || !q.grading_guide.trim() || q.grading_guide.length > 10000) {
      reasons.push("grading_guide");
    }
    if (reasons.length > 0) {
      questionIssues.push({ questionIndex: i, questionId: q.id, reasons });
    }
  }

  const targetTotalPoints = Math.round(cells.reduce((sum, cell) => sum + cell.points, 0) * 100) / 100;
  const actualTotalPoints = Math.round(questions.reduce((sum, q) => sum + (Number.isFinite(q.points) ? q.points : 0), 0) * 100) / 100;
  const totalPointsMatch = cells.length > 0 && Math.abs(targetTotalPoints - actualTotalPoints) <= 0.01;
  const allQuestionsMapped = questions.every(q => Number.isInteger(q.cell) && q.cell >= 0 && q.cell < cells.length);

  return {
    ready:
      cells.length > 0 &&
      questions.length > 0 &&
      cellIssues.length === 0 &&
      questionIssues.length === 0 &&
      totalPointsMatch &&
      allQuestionsMapped,
    targetTotalPoints,
    actualTotalPoints,
    totalPointsMatch,
    cellIssues,
    questionIssues,
  };
}
