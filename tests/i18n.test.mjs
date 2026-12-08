import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import ts from "typescript";
import properties from "../lib/properties.cjs";
import loader from "../scripts/properties-loader.cjs";

const source = language => readFileSync(new URL(`../locales/${language}.properties`, import.meta.url), "utf8");
const dictionaries = Object.fromEntries(["vi", "en"].map(lang => [lang, properties.parseProperties(source(lang))]));

test("UI catalogs have matching keys and interpolation parameters", () => {
  assert.deepEqual(Object.keys(dictionaries.vi).sort(), Object.keys(dictionaries.en).sort());
  const parameters = text => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
  for (const key of Object.keys(dictionaries.vi)) {
    assert.ok(dictionaries.vi[key].trim(), `Empty Vietnamese message: ${key}`);
    assert.ok(dictionaries.en[key].trim(), `Empty English message: ${key}`);
    assert.deepEqual(parameters(dictionaries.vi[key]), parameters(dictionaries.en[key]), key);
  }
});

test("properties preserve Unicode, spaces, equals signs and escaped newlines", () => {
  assert.deepEqual({ ...properties.parseProperties("# Comment\r\nlabel=Tiếng Việt\r\nvalue= a=b \r\nlines=a\\nb\r\n") }, {
    label: "Tiếng Việt", value: " a=b ", lines: "a\nb",
  });
  assert.throws(() => properties.parseProperties("key=a\nkey=b"), /Duplicate/);
  assert.throws(() => properties.parseProperties("broken entry"), /Invalid/);
});

test("runtime lookup and bundler loader render both languages and dynamic counts", async () => {
  const compiled = ts.transpile(readFileSync(new URL("../lib/i18n.ts", import.meta.url), "utf8"), { module: ts.ModuleKind.ESNext });
  const moduleSource = compiled.replace(/import (vi|en) from "\.\.\/locales\/\w+\.properties";/g,
    (_, lang) => `const ${lang} = ${JSON.stringify(dictionaries[lang])};`);
  const { message } = await import("data:text/javascript;base64," + Buffer.from(moduleSource).toString("base64"));
  assert.equal(message("vi", "auth.page.sign_in"), "Đăng nhập");
  assert.equal(message("en", "auth.page.sign_in"), "Sign in");
  assert.equal(message("en", "workspace.exams.page.questions", { value1: 3 }), "3 questions");
  assert.equal(message("vi", "workspace.exams.page.questions", { value1: 3 }), "3 câu hỏi");
  assert.throws(() => message("en", "missing.key"), /Missing en message/);
  const loaded = await import("data:text/javascript;base64," + Buffer.from(loader(source("vi"))).toString("base64"));
  assert.deepEqual(loaded.default, { ...dictionaries.vi });
});

test("every UI message reference exists in both catalogs", () => {
  function files(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory()
      ? files(join(dir, entry.name)) : entry.name.endsWith(".tsx") ? [join(dir, entry.name)] : []);
  }
  for (const file of files("app")) {
    const ast = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    function visit(node) {
      if (ts.isCallExpression(node) && node.expression.getText(ast) === "message") {
        const key = node.arguments[1];
        assert.ok(ts.isStringLiteral(key), `Use a literal message key in ${file}`);
        for (const lang of ["vi", "en"]) assert.ok(Object.hasOwn(dictionaries[lang], key.text), `${file}: missing ${lang} ${key.text}`);
      }
      ts.forEachChild(node, visit);
    }
    visit(ast);
  }
});
