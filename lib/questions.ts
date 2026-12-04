export type Question = {
  id: string;
  topic: string;
  kind: "multiple_choice" | "essay";
  difficulty:
    | "recognition"
    | "comprehension"
    | "application"
    | "advanced_application";
  prompt: string;
  options: string[] | null;
  answer_index: number | null;
  grading_guide: string | null;
};

export type QuestionInput = Omit<Question, "id">;

const difficulties = new Set<Question["difficulty"]>([
  "recognition",
  "comprehension",
  "application",
  "advanced_application",
]);

export function parseQuestion(form: FormData): QuestionInput | null {
  const topic = String(form.get("topic") ?? "").trim();
  const prompt = String(form.get("prompt") ?? "").trim();
  const kind = form.get("kind");
  const difficulty = form.get("difficulty");
  if (
    topic.length < 1 || topic.length > 160 ||
    prompt.length < 1 || prompt.length > 10000 ||
    (kind !== "multiple_choice" && kind !== "essay") ||
    !difficulties.has(difficulty as Question["difficulty"])
  ) return null;

  if (kind === "essay") {
    const gradingGuide = String(form.get("grading_guide") ?? "").trim();
    if (gradingGuide.length < 1 || gradingGuide.length > 10000) return null;
    return {
      topic, prompt, kind, difficulty: difficulty as Question["difficulty"],
      options: null, answer_index: null, grading_guide: gradingGuide,
    };
  }

  const rawOptions = Array.from({ length: 4 }, (_, index) =>
    String(form.get(`option_${index}`) ?? "").trim(),
  );
  const options = rawOptions.filter(Boolean);
  const answer = Number(form.get("answer_index"));
  if (
    options.length < 2 || options.some((value) => value.length > 1000) ||
    !form.has("answer_index") || !Number.isInteger(answer) || answer < 0 || answer >= rawOptions.length ||
    !rawOptions[answer] || rawOptions.slice(0, answer).some((value) => !value)
  ) return null;
  // Blank options are allowed only at the end, so the answer index stays stable.
  if (rawOptions.slice(options.length).some(Boolean)) return null;
  return {
    topic, prompt, kind, difficulty: difficulty as Question["difficulty"],
    options, answer_index: answer, grading_guide: null,
  };
}
