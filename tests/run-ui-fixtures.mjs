import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";

const files = readdirSync("tests")
  .filter(name => name.endsWith(".test.mjs"))
  .map(name => `tests/${name}`);

const result = spawnSync(process.execPath, ["--test", "--test-concurrency=1", ...files], {
  stdio: "inherit",
  env: {
    ...process.env,
    LIBRARY_FIXTURE_TEST: "1",
    LIBRARY_DETAIL_FIXTURE_TEST: "1",
    WORKSPACE_FIXTURE_TEST: "1",
    QUESTION_FIXTURE_TEST: "1",
    ADMIN_FIXTURE_TEST: "1",
    EXAM_FIXTURE_TEST: "1",
    EXAM_AI_FIXTURE_TEST: "1",
    EXAM_EXPORT_FIXTURE_TEST: "1",
    LESSON_FIXTURE_TEST: "1",
    LESSON_EXPORT_FIXTURE_TEST: "1",
    IMPORT_FIXTURE_TEST: "1",
  },
});

process.exitCode = result.status ?? 1;
