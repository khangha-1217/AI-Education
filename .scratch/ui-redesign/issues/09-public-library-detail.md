# 09: Retheme public library detail and verify downloads

**What to build:** Give readers a clear article, an accessible download link when a file is available, and a return link to the library in the same language.

**Blocked by:** [02 Migrate shared buttons, links, and navigation styles](02-buttons-links-navigation.md), [04 Migrate shared surfaces, labels, and ad preview styles](04-surfaces-labels-ad-preview.md)

**Status:** resolved

**Layer:** 3

**Audited styling targets.** `.account` typography and layout, `.panel` surfaces and `.publicationBody` spacing, download action styles, and hardcoded `.adPlacement` colors and dimensions inherited alongside `aside`.

- [x] Before UI changes, cover return navigation with `lang`, line breaks, detail 404 behavior, the conditional download link, and localized ad rendering with the flag on and off.
- [x] Retheme only `/library/[id]` as a single reading column. Verify long titles and body text wrap at narrow widths and zoom, download and return controls stay reachable by keyboard, and the ad preview meets contrast targets.
- [x] Check `GET /library/[id]/download` over HTTP for a published resource with an available file, including the attachment header and encoded filename. Check 404 for unavailable publication or file. Preserve the audit’s existing detail error/404 behavior.

[Migration spec](../spec.md) · [UI audit](../../../docs/ui-audit.md) · [MASTER.md](../../../design-system/ho-tro-giao-duc-tich-hop-ai/MASTER.md)

## Verification

Commit `bc6cc20` rethemes the detail route without changing the download handler. The pre-edit HTTP fixture verified return links with `lang`, line breaks, 404 for missing and unpublished items, conditional download, and localized ad preview with the flag enabled and disabled. Download checks covered a successful attachment with an encoded filename and 404 for missing publications or files. Chrome verified VI/EN at 320, 375, and 1280 CSS px, including 320px reflow as the 400% zoom layout equivalent on a 1280px display, keyboard access, 44px targets, reduced motion, and ad contrast at least 4.5:1. Typecheck and production build passed. The detail fixture is opt-in (`LIBRARY_DETAIL_FIXTURE_TEST=1`) because it starts Next dev; run it separately or use `--test-concurrency=1` with the full suite.
