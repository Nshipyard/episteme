# Live review badges

## Install once

Open `/badges/`, choose a public proof or paste a supported URL, check the revision and copy HTML. This embeds an SVG linked to Episteme. The optional async script refreshes visible images every minute and resumes when the tab becomes visible. Include the script once per page when rendering a list. It only refreshes images marked `data-episteme` on the badge server. It sends no page URL or referrer.

For an image-only site, uncheck refresh. Markdown and script-free HTML request the current state on page load. An image proxy or a site that copies images locally can retain older pixels. The link always opens the underlying record. Allow the Episteme origin in the host's image policy and, for timed refresh, its script policy. Sites that previously pasted the generic `statement.svg` or `review.svg` need a one-time replacement because those images have no record ID.

## Data and scope

The [template example](../public/badges/integration.txt) uses the pinned source mapping at `/badges/v1.json`. Its image and statusUrl fields point to the live service. Match the exact version before installing. No author's upload, query parameter or credit balance supplies a scientific verdict.

Request `/api/badge?key=ID` for an SVG or append `&format=json` for the corresponding label and available public evidence. Both responses use no-store. A network failure, unknown key or unavailable paper cannot return a positive label.

- Public papers use their public UUID. Current submitted checks and submission issues supply objections. A human check with a matching review pin, independence checks and an editor's quality approval earns the label “Independent step review”. That label describes the review process only. An unresolved objection takes priority. A repair retires replaced steps and prompts a fresh review. A published successor from the same owner changes the old badge to “New revision available”. A simultaneous dispute remains visible. The original URL continues to identify the version the publisher embedded.
- Statement comparisons use the immutable scope ID from the mappings. The operator releases only public evidence through the existing records import and revision workflow. See below.
- Curated papers use their current pinned community tasks. A submitted check can show “Review recorded” or “Disputed”. Individual archived report and historical question links retain neutral images.

## Operator release

Use the migrations in PROTOCOL.md including server/records.sql. Follow [the record workflow](RECORDS.md). Only after confirming the exact scope, independence, publication consent and public evidence, include this metadata on the proof in the next authorized record revision.

```json
{
  "publicBadge": {
    "scope": "<64-character mapping ID>",
    "approved": true,
    "evidence": "https://example.org/public-comparison"
  }
}
```

This is permission to display the comparison status. The server requires the existing independent verification gates, matching pins and a public evidence link before displaying “Statement reviewed”. A public D4 dispute overrides that result, including when the evidence link is absent. Set publicBadge.revision to the public HTTPS successor URL when a new source is published. Register the successor separately with its own pins. A changed proof cannot inherit review. Remove approval to withhold the release. Use public HTTPS URLs without credentials or query strings. No private record contents are sent to publishers.

## Local checks

Use Node 22+, `npm ci`, `npm run build`, then `PORT=8733 npm start` and `node scripts/badge-preview/server.js` in separate terminals. Visit http://127.0.0.1:8733/badges/ and http://127.0.0.1:8732/. A static file server alone cannot serve live badges. When sharing dist with a local static preview on 127.0.0.1, build with `BADGE_PREVIEW_PORT=8733 npm run build` to route badge pages to the Node server. Without DATABASE_URL the local comparison preview shows the open baseline. Supply only a disposable migrated database for integration tests.

Run `python3 tests/badges.py` with both servers available. Run `python3 tests/live_badges.py` to create a disposable PostgreSQL database and test one mounted cross-origin image across synthetic changes using the Playwright clock. It starts and stops its own servers. Run the Node suite as described in PROTOCOL.md.

## Interactive local demonstration

After building, start these two commands in separate terminals.

```sh
env -u DATABASE_URL BADGE_LAB=1 PORT=8733 node server/index.js
BADGE_LAB=1 node scripts/badge-preview/server.js
```

Open http://127.0.0.1:8733/live/ to control the separate Left to Solve preview at http://127.0.0.1:8732/live/. The Episteme panel above the proof updates its receipt when the publisher loads the new SVG. Use Review statement, Raise dispute and Publish revision in order. Resolve dispute to see the revision alone. Reset returns all connected previews to the open state.

The simulator uses one in-memory fixture and the normal statement decision and SVG renderer. It marks every image DEMO. Server-sent events update the image immediately, independent of the production polling interval. No upload or database write occurs. The controls are disabled when a database is configured. Run `python3 tests/badge_controls.py` to verify cross-origin updates at two widths, including document and image identity.
