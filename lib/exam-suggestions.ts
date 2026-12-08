import { randomUUID } from "node:crypto";
import type { Cell, ExamQuestion } from "./exams";
import type { Question, QuestionInput } from "./questions";

export const EXAM_SUGGESTION_PROMPT_VERSION = 1;
export const EXAM_SUGGESTION_SCHEMA_VERSION = 1;
export const MAX_SUGGESTIONS_PER_REQUEST = 50;

export type ExamOutputLanguage = "vi" | "en";

export type MissingCell = {
  cell: number;
  topic: string;
  kind: Question["kind"];
  difficulty: Question["difficulty"];
  missingCount: number;
  pointsPerQuestion: number;
};

export type ExamSuggestionPayload = {
  title: string;
  outputLanguage: ExamOutputLanguage;
  missingCells: MissingCell[];
};

export type ExamSuggestion = {
  id: string;
  cell: number;
  topic: string;
  kind: Question["kind"];
  difficulty: Question["difficulty"];
  prompt: string;
  options: string[] | null;
  answer_index: number | null;
  grading_guide: string | null;
  points: number;
};

export type ExamSuggestionReview = {
  appliedIds: string[];
  discardedIds: string[];
  savedIds: Record<string, string>;
};

export type ExamSuggestionJob = {
  id: string;
  draft_id: string | null;
  draft_version: number;
  request_id: string;
  payload: ExamSuggestionPayload;
  provider: string;
  model: string;
  prompt_version: number;
  output_schema_version: number;
  status: "queued" | "running" | "succeeded" | "failed";
  error_code: string | null;
  result: ExamSuggestion[] | null;
  review: ExamSuggestionReview;
};

const kinds = new Set<Question["kind"]>(["multiple_choice", "essay"]);
const difficulties = new Set<Question["difficulty"]>([
  "recognition",
  "comprehension",
  "application",
  "advanced_application",
]);

export function findMissingCells(cells: Cell[], questions: ExamQuestion[]): MissingCell[] {
  const missing: MissingCell[] = [];
  for (let index = 0; index < cells.length; index++) {
    const cell = cells[index];
    const actual = questions.filter(q => q.cell === index).length;
    if (actual < cell.count) {
      missing.push({
        cell: index,
        topic: cell.topic,
        kind: cell.kind,
        difficulty: cell.difficulty,
        missingCount: cell.count - actual,
        pointsPerQuestion: cell.points / cell.count,
      });
    }
  }
  return missing;
}

export function examSuggestionPrompt(outputLanguage: ExamOutputLanguage): string {
  const locale = outputLanguage === "en" ? "English" : "Vietnamese";
  const example = {
    suggestions: [
      {
        cell: 0,
        topic: "Grammar",
        kind: "multiple_choice",
        difficulty: "recognition",
        prompt: "...",
        options: ["...", "...", "...", "..."],
        answer_index: 0,
        grading_guide: null,
      },
    ],
  };
  return [
    `You draft editable school exam questions to fill missing matrix cells. Prompt version ${EXAM_SUGGESTION_PROMPT_VERSION}. Output schema version ${EXAM_SUGGESTION_SCHEMA_VERSION}.`,
    `Write every question prompt, multiple-choice option, and essay grading guide in ${locale}.`,
    `Generate the exact missingCount of questions for each entry in missingCells, matching its cell index, topic, kind ("multiple_choice" or "essay"), and difficulty ("recognition", "comprehension", "application", or "advanced_application").`,
    `For multiple_choice, include 2 to 4 non-empty options, a valid 0-based integer answer_index, and grading_guide: null.`,
    `For essay, set options: null, answer_index: null, and provide a substantive grading_guide.`,
    `Return one JSON object only matching this structure: ${JSON.stringify(example)}. Do not include markdown fences or commentary.`,
  ].join(" ");
}

export function normalizeQuestionFields(raw: unknown): QuestionInput | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const item = raw as Record<string, unknown>;
  const topic = typeof item.topic === "string" ? item.topic.trim() : "";
  const prompt = typeof item.prompt === "string" ? item.prompt.trim() : "";
  const kind = item.kind;
  const difficulty = item.difficulty;
  if (
    topic.length < 1 || topic.length > 160 ||
    prompt.length < 1 || prompt.length > 10000 ||
    !kinds.has(kind as Question["kind"]) ||
    !difficulties.has(difficulty as Question["difficulty"])
  ) return null;

  if (kind === "essay") {
    if (item.options !== null && item.options !== undefined) return null;
    if (item.answer_index !== null && item.answer_index !== undefined) return null;
    const guide = typeof item.grading_guide === "string" ? item.grading_guide.trim() : "";
    if (guide.length < 1 || guide.length > 10000) return null;
    return {
      topic,
      kind: "essay",
      difficulty: difficulty as Question["difficulty"],
      prompt,
      options: null,
      answer_index: null,
      grading_guide: guide,
    };
  }

  if (item.grading_guide !== null && item.grading_guide !== undefined) return null;
  if (!Array.isArray(item.options) || item.options.length < 2 || item.options.length > 4) return null;
  const options = item.options.map(opt => (typeof opt === "string" ? opt.trim() : ""));
  if (options.some(opt => opt.length < 1 || opt.length > 1000)) return null;
  const answerIndex = item.answer_index;
  if (typeof answerIndex !== "number" || !Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= options.length) {
    return null;
  }
  return {
    topic,
    kind: "multiple_choice",
    difficulty: difficulty as Question["difficulty"],
    prompt,
    options,
    answer_index: answerIndex,
    grading_guide: null,
  };
}

export function parseProviderExamSuggestions(
  text: string,
  missingCells: MissingCell[],
  idGenerator: () => string = () => randomUUID(),
): ExamSuggestion[] | null {
  if (!Array.isArray(missingCells) || missingCells.length === 0) return null;
  const cellMap = new Map<number, MissingCell>();
  let totalExpected = 0;
  for (const cell of missingCells) {
    if (!Number.isInteger(cell.cell) || cell.cell < 0 || !Number.isInteger(cell.missingCount) || cell.missingCount < 1) {
      return null;
    }
    if (cellMap.has(cell.cell)) return null;
    cellMap.set(cell.cell, cell);
    totalExpected += cell.missingCount;
  }
  if (totalExpected < 1 || totalExpected > MAX_SUGGESTIONS_PER_REQUEST) return null;

  let candidate: unknown;
  try { candidate = JSON.parse(text); }
  catch { return null; }
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return null;
  const list = (candidate as { suggestions?: unknown }).suggestions;
  if (!Array.isArray(list) || list.length !== totalExpected) return null;

  const counts = new Map<number, number>();
  const suggestions: ExamSuggestion[] = [];
  for (const raw of list) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const item = raw as Record<string, unknown>;
    const cellIndex = item.cell;
    if (typeof cellIndex !== "number" || !Number.isInteger(cellIndex)) return null;
    const expected = cellMap.get(cellIndex);
    if (!expected) return null;
    const normalized = normalizeQuestionFields(item);
    if (!normalized) return null;
    if (
      normalized.topic.toLocaleLowerCase() !== expected.topic.toLocaleLowerCase() ||
      normalized.kind !== expected.kind ||
      normalized.difficulty !== expected.difficulty
    ) {
      return null;
    }
    const nextCount = (counts.get(cellIndex) ?? 0) + 1;
    if (nextCount > expected.missingCount) return null;
    counts.set(cellIndex, nextCount);
    suggestions.push({
      id: idGenerator(),
      cell: cellIndex,
      topic: expected.topic,
      kind: expected.kind,
      difficulty: expected.difficulty,
      prompt: normalized.prompt,
      options: normalized.options,
      answer_index: normalized.answer_index,
      grading_guide: normalized.grading_guide,
      points: expected.pointsPerQuestion,
    });
  }

  for (const [cellIndex, expected] of cellMap.entries()) {
    if ((counts.get(cellIndex) ?? 0) !== expected.missingCount) return null;
  }
  return suggestions;
}

export function suggestionMatchesCell(
  suggestion: Pick<ExamSuggestion, "cell" | "topic" | "kind" | "difficulty">,
  cells: Cell[],
): boolean {
  const cell = cells[suggestion.cell];
  if (!cell) return false;
  return (
    suggestion.topic.toLocaleLowerCase() === cell.topic.toLocaleLowerCase() &&
    suggestion.kind === cell.kind &&
    suggestion.difficulty === cell.difficulty
  );
}

export function isValidMissingCellsPayload(value: unknown): value is MissingCell[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 60) return false;
  let total = 0;
  const seen = new Set<number>();
  for (const raw of value) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
    const item = raw as MissingCell;
    if (
      !Number.isInteger(item.cell) || item.cell < 0 || seen.has(item.cell) ||
      typeof item.topic !== "string" || !item.topic.trim() || item.topic.length > 160 ||
      !kinds.has(item.kind) || !difficulties.has(item.difficulty) ||
      !Number.isInteger(item.missingCount) || item.missingCount < 1 || item.missingCount > 100 ||
      typeof item.pointsPerQuestion !== "number" || !Number.isFinite(item.pointsPerQuestion) ||
      item.pointsPerQuestion <= 0 || item.pointsPerQuestion > 100
    ) {
      return false;
    }
    seen.add(item.cell);
    total += item.missingCount;
  }
  return total >= 1 && total <= MAX_SUGGESTIONS_PER_REQUEST;
}
