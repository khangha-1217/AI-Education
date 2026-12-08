import assert from "node:assert/strict";
import test from "node:test";
import { parseLessonInput, parseProviderLesson, parseLessonSections } from "../lib/lessons.ts";

const template = [{ key: "objectives", vi: "Mục tiêu", en: "Objectives" }, { key: "flow", vi: "Tiến trình", en: "Flow" }];
const sections = [{ key: "objectives", title: "Goals", body: "Explain fractions" }, { key: "flow", title: "Activities", body: "Practice" }];

test("lesson input requires independent output language and bounded fields", () => {
  const form = new FormData();
  for (const [key, value] of Object.entries({ mode: "outline", subject: "English", grade: "7", topic: "Grammar", periods: 2,
    objectives: "Recognize tense", output_language: "en", template_code: "outline-v1", template_version: 1 })) form.set(key, String(value));
  assert.equal(parseLessonInput(form)?.outputLanguage, "en");
  form.set("periods", "0");
  assert.equal(parseLessonInput(form), null);
});

test("provider output must match versioned template section keys", () => {
  assert.deepEqual(parseProviderLesson(JSON.stringify({ sections }), template), sections);
  assert.equal(parseProviderLesson("not JSON", template), null);
  assert.equal(parseLessonSections([{ ...sections[0], key: "other" }, sections[1]], template), null);
  assert.equal(parseLessonSections([{ ...sections[0], body: "" }, sections[1]], template), null);
});
