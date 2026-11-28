# Issue tracker — Local Markdown

Track each feature in `.scratch/<feature-slug>/`. Use `spec.md` for the feature spec or a link to its canonical spec. Create implementation tickets as individual files in `issues/<NN>-<slug>.md`, numbered from `01` in dependency order.

## Ticket operations

- **Publish.** Create one file per ticket. Include the delivered behavior, direct dependencies in the `Blocked by` field, status, and acceptance criteria. Link dependencies to their ticket files.
- **Read.** Open the referenced file and read comments under `## Comments` when present.
- **Triage.** Update the `Status` field using the [triage label mapping](triage-labels.md). A `ready-for-agent` ticket can start when its direct blockers are complete.
- **Comment.** Append new discussion under `## Comments`.

## Wayfinding operations

- Keep the map in `.scratch/<effort>/map.md` and each question or task in `issues/<NN>-<slug>.md`.
- Record the wayfinding `Type` as `research`, `prototype`, `grilling`, or `task`. Use `Blocked by` to name dependencies by ticket number.
- Choose the first open ticket by number whose blockers are each `resolved`. Set `Status: claimed` before starting.
- Record the outcome under `## Answer`, set `Status: resolved`, and link the answer in the map's decisions.
