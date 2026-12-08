# Updating interface text

Edit `vi.properties` for Vietnamese and `en.properties` for English. Both files
are UTF-8 and must contain the same keys. Each entry uses `key=value`; comments
start with `#`. Keep one entry per line and use `\n` for an embedded newline.
Spaces after `=` belong to the displayed value.

Keys follow the screen and component, for example:

```properties
auth.page.sign_in=Đăng nhập
workspace.exams.page.questions={value1} câu hỏi
```

Keep placeholders such as `{value1}` in both translations. Their position may
change to suit the language. Do not rename keys without updating their callers.
Saved titles, teacher content, AI output, model IDs and database template text
are data and do not come from these files.

Components call `message(language, key, values)` from `lib/i18n.ts`. Existing
language selection still determines which catalog is used. Next.js loads the
properties through `scripts/properties-loader.cjs` for development and builds;
editing the files triggers a normal rebuild without a generation command.

Run `node --test tests/i18n.test.mjs` to check keys, placeholders and lookup.
