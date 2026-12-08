# Legacy bugs found during UI migration

## Admin upload limit is unreachable

The admin form advertises a 10 MiB file limit and `savePublication` rejects files larger than 10,485,760 bytes. Next.js 16.4.6 caps Server Action request bodies at 1 MB by default, so a file near the advertised limit receives HTTP 500 before the app's validation runs. Reproduced by `tests/library-admin-ui.test.mjs` while preparing ticket 12. Keep the fix in a separate functional ticket; the UI migration must preserve the existing action contract.

Reference: `node_modules/next/dist/docs/01-app/02-guides/server-actions.md` (Body size limit).
