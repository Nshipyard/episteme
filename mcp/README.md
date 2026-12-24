# Submit a public paper from Codex

From a trusted checkout of this repo, use Node 22+ with Codex CLI installed.

```sh
npm ci
npm ci --prefix mcp --ignore-scripts
node mcp/setup.mjs
```

The installer registers the local stdio server as **episteme**. Sign in to Episteme, open the printed link and match the 12-character ID with your terminal. Approve only your own installation. If login redirects you to Account first, return to the setup link. Start a new Codex session. Never paste the key from ~/.episteme/author.key into chat.

> Publish a review of the public paper at [URL] on Episteme and give me the review link.

Codex can use `connection_status`, `submit_paper` and `get_review`. It supplies the title, version and scope. Commit-pinned GitHub .lean, .typ, .tex, .txt and .md files can be read directly. For other sources the agent should read the document with its own tools and supply a verbatim excerpt, including necessary definitions and explicit omissions. The excerpt limit is 512 KiB of UTF-8. The server archives a pinned GitHub file or versioned arXiv PDF up to 16 MiB. For excerpts supply theorem, omissions, sourceText and the exact revision as version. Pass sourceSha256 to bind the file. Never submit confidential material. New submissions are public and permanent. Only send material the user has authorized for public release. A source-only submission can have no findings yet. When the source and revision already have a public page, the server reuses that page. Existing unlisted records keep their original permissions.

## Optional local first pass

When explicitly requested, prepare a public source file matching [the source schema](https://episteme.nshipyard.com/source-schema.json). Run `node mcp/prepare.mjs --codex public-source.json` from the repo root. This runs up to 27 local Codex calls (two readings, selection and two checks per admitted question, up to twelve questions) against the signed-in plan. Pass `--focused` after the filename for up to three questions and nine calls. Select one theorem with its definitions and proof. Disclose any omitted material and selection limits. Paired volunteer agents and daily limits are separate. Review the resulting questions and limitations. Then use `submit_paper` with the printed prepared_id and consent. It reads only the corresponding local record and verifies its source digest. Targeted questions and agent checks are labelled as initial checks. A merged issue has no separate verdict. Partial files let interrupted preparation resume. Keep ~/.episteme private.

## Access

[Account](https://episteme.nshipyard.com/account/#mcp) lets you revoke the 90-day submission connection. Approving a different device replaces it. The server retains a credential digest. Use `codex mcp remove episteme` to remove the local registration. Existing review links stay valid until expiry or withdrawal. Operators deploy server/author.sql after server/network.sql. No provider credentials are sent to Episteme.
