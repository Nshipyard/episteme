import { ensureOpenReviews } from "./open-reviews.js";
import { hash, canonical } from "./archive.js";
import { authorBoard, manage, paperOp } from "./papers.js";
import { readerPath } from "../public/paper-review.js";
import { summarize } from "../public/paper-review.js";
import { initialBoard } from "./coverage.js";
const origin = "https://episteme.nshipyard.com";
const key = (x) => typeof x === "string" && /^[0-9a-f]{64}$/.test(x);
function check(ok, status, message) {
  if (!ok) throw Object.assign(Error(message), { status });
}
export async function approveAuthor(one, user, digest) {
  check(key(digest), 422, "Invalid device ID");
  await one("DELETE FROM author_devices WHERE expires<=now()");
  try {
    const row = await one(
      "INSERT INTO author_devices (member,digest) VALUES ($1,$2) ON CONFLICT(member) DO UPDATE SET digest=excluded.digest,created=now(),expires=excluded.expires RETURNING expires",
      user.id,
      digest,
    );
    return { connected: true, ...row };
  } catch (e) {
    check(e.code !== "23505", 409, "Device already linked.");
    throw e;
  }
}
export async function author(pool, b, auth = {}) {
  const db = await pool.connect();
  const many = async (sql, ...args) => (await db.query(sql, args)).rows;
  const one = async (...args) => (await many(...args))[0];
  try {
    await db.query("BEGIN");
    if (["review","submit"].includes(b.op)) await ensureOpenReviews(one,many);
    const run = async () => {
      if (["approve", "revoke", "device"].includes(b.op)) {
        check(key(auth.sid), 401, "Sign in to Episteme first.");
        const user = await one(
          "SELECT c.id,c.team FROM contributors c JOIN network_sessions s ON c.id=s.member WHERE s.sid=$1 AND s.expires>now() FOR UPDATE OF c",
          hash(auth.sid),
        );
        check(user, 401, "Sign in to Episteme first.");
        if (b.op === "device") {
          const row = await one(
            "SELECT left(digest,12) AS device,expires FROM author_devices WHERE member=$1 AND expires>now()",
            user.id,
          );
          return { team: user.team, connected: !!row, ...row };
        }
        if (b.op === "revoke") {
          await many("DELETE FROM author_devices WHERE member=$1", user.id);
          return { connected: false };
        }
        check(b.consent === true, 422, "Confirm device approval.");
        return approveAuthor(one, user, b.digest);
      }
      check(key(auth.token), 401, "Submission credential required.");
      const me = await one(
        "SELECT c.id,c.team,c.listed,c.github_id,c.github_login,d.expires FROM author_devices d JOIN contributors c ON c.id=d.member WHERE d.digest=$1 AND d.expires>now() FOR SHARE OF d",
        hash(auth.token),
      );
      check(me, 401, "Connect this device in your Episteme account.");
      if (b.op === "status")
        return {
          connected: true,
          balance:(await one("SELECT sum(amount)::int AS total FROM credit_events WHERE member=$1",me.id)).total,
          expires: me.expires,
          device: hash(auth.token).slice(0, 12),
        };
      if (b.op === "attachFirstPass") {
        check(b.consent === true && key(b.reader) && key(b.source_digest), 422,
          "Confirm the pinned review before attaching a first pass.");
        // Serialize with assignment matching. Never displace a reader or a previous map.
        await many("SELECT pg_advisory_xact_lock(807319)");
        const paper = await one(
          "SELECT id, body, board, fingerprint FROM papers WHERE owner=$1 AND reader=$2 AND published_at IS NULL AND delisted_at IS NULL AND expires>now() FOR UPDATE",
          me.id, b.reader,
        );
        check(paper, 404, "Unlisted review unavailable.");
        check(paper.fingerprint === b.source_digest &&
          canonical(paper.board) === canonical(initialBoard()) &&
          !(await one("SELECT 1 FROM assignments WHERE paper=$1 LIMIT 1", paper.id)),
          409, "The source changed or review work already started.");
        const board = authorBoard(paper.body, b.firstPass);
        if (b.assessment !== undefined) {
          const { summary, sections } = b.assessment || {};
          const text = (v, limit) => typeof v === "string" && v.trim() && v.length <= limit;
          check(text(summary, 800) && Array.isArray(sections) && sections.length > 0 &&
            sections.length <= 8 && sections.every(s => text(s?.title, 150) && text(s.text, 5000)),
            422, "Supply an assessment summary and short sections.");
          board.assessment = { summary, sections: sections.map(({title, text}) => ({title, text})) };
        }
        board.credit = !!(me.github_id && me.listed);
        board.attached = new Date().toISOString();
        await many("UPDATE papers SET board=$1 WHERE id=$2", board, paper.id);
        return { questions: board.steps.length, author_first_pass: true, source_digest: paper.fingerprint };
      }
      if (b.op === "review") {
        check(
          (b.publicId ? typeof b.publicId === "string" : key(b.reader)) &&
            (await one(
              b.publicId ? "SELECT 1 FROM papers WHERE $1::uuid IS NOT NULL AND id::text=$2 AND published_at IS NOT NULL" : "SELECT 1 FROM papers WHERE owner=$1 AND reader=$2 AND expires>now()",
              me.id,
              b.publicId || b.reader,
            )),
          404,
          "Review unavailable.",
        );
        const r = await paperOp(
          { op: "readPaper", token: b.reader,publicId:b.publicId },
          one,
          many,
        );
        return {
          title: r.body.title,
          openReviews:r.openReviews,
          authors: r.body.authors,
          version: r.body.version,
          expires: r.expires,
          rounds: r.coverage?.map(({ author, mapper, auditor, decisions }) => ({
            author,
            mapper,
            auditor,
            decided: !!decisions,
          })),
          steps: r.steps.map((s, i) => ({
            step: i,
            question: s.question,
            finding: summarize(s).result,
            authorChecks: s.project.length,
            communityChecks: summarize(s).communityCount,
            merged: s.merged || [],
          })),
        };
      }
      check(
        b.op === "submit" && b.consent === true && b.body?.sourceText,
        422,
        "Submit a public source only with permission.",
      );
      const saved = await manage(
        { op: "requestPaper", consent: true, publicConsent:b.publicConsent, body: b.body },
        me,
        one,
        many,
        b.firstPass,
      );
      if (saved.url) return {
        review_url:saved.url, expires:null, reused:saved.reused,
        source_digest:hash(canonical(b.body)), visibility:"Public. No expiry. Publication is not a verdict."
      };
      const row = await one(
        "SELECT board ? 'local' AS local,jsonb_array_length(board->'steps') AS steps FROM papers WHERE reader=$1",
        saved.reader,
      );
      return {
        review_url: origin + readerPath(saved),
        expires: saved.expires,
        source_digest: hash(canonical(b.body)),
        author_first_pass: row.local,
        questions: row.steps,
        reused: saved.reused === true,
        visibility: saved.publicId ? "Public. No expiry." :
          "Unlisted. Anyone with this link can read the review. Submission is not a verdict.",
      };
    };
    const result = await run();
    await db.query("COMMIT");
    return result;
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}
