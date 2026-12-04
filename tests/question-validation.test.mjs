import assert from "node:assert/strict";
import test from "node:test";
import { parseQuestion } from "../lib/questions.ts";

function form(values) {
  return Object.entries(values).reduce((data, [key, value]) => {
    data.append(key, String(value));
    return data;
  }, new FormData());
}

test("question input requires a valid answer or marking guide", () => {
  const common = { topic: "Grammar", prompt: "Choose one", difficulty: "recognition" };
  assert.deepEqual(parseQuestion(form({ ...common, kind: "multiple_choice", option_0: "A", option_1: "B", answer_index: 1 })), {
    topic: "Grammar", prompt: "Choose one", difficulty: "recognition", kind: "multiple_choice",
    options: ["A", "B"], answer_index: 1, grading_guide: null,
  });
  assert.equal(parseQuestion(form({ ...common, kind: "multiple_choice", option_0: "A", option_1: "B", answer_index: 2 })), null);
  assert.equal(parseQuestion(form({ ...common, kind: "multiple_choice", option_0: "A", option_2: "C", answer_index: 2 })), null);
  assert.equal(parseQuestion(form({ ...common, kind: "essay" })), null);
  assert.equal(parseQuestion(form({ ...common, kind: "essay", grading_guide: "  " })), null);
  assert.equal(parseQuestion(form({ ...common, kind: "essay", grading_guide: "Use rubric" }))?.grading_guide, "Use rubric");
});
