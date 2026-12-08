# Separate legacy bug: align admin upload body limit

**Status:** resolved

The admin form advertises and validates a 10 MiB resource upload, but the default Next Server Action body limit rejects requests above 1 MB before `savePublication` runs. Set an appropriate action body limit and verify the 10 MiB boundary, upload failure, and storage cleanup in a separate functional change. See `../legacy-bugs.md`.

## Verification

Configured `experimental.serverActions.bodySizeLimit: "12mb"` in `next.config.mjs` and added superseded-file cleanup in `app/library/admin/actions.ts`. Verified in `tests/library-admin-ui.test.mjs` for the exact `10,485,760`-byte upload, `10,485,761`-byte `?status=invalid` rejection, storage upload failure, `resource` -> `guide` cleanup, and DB save-failure storage cleanup.
