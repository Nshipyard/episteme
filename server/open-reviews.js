import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { hash, canonical } from "./archive.js";
import { claims, bundle } from "../data/claims.js";
import { validate } from "../public/protocol.js";
import { curatedTasks } from "./public-steps.js";
import { retrospectiveClaims } from "../data/review-owners.js";
import { briefs } from "../data/briefs.js";
import { initialBoard } from "./coverage.js";
import { validateCheck } from "./check.js";

// Upgrade an existing installation on its first review request. Run inside
// the caller's transaction, before acquiring paper or contributor row locks.
export async function ensureOpenReviews(one, many) {
  const ready = async () =>
    (
      await one(
        "SELECT to_regclass('open_reviews') IS NOT NULL AND to_regclass('review_codes') IS NOT NULL AS ready",
      )
    ).ready;
  if (await ready()) return;
  await many("SELECT pg_advisory_xact_lock(807319)");
  if (await ready()) return;
  const sql = readFileSync("server/network.sql", "utf8");
  const migration = sql.match(
    /-- BEGIN OPEN REVIEWS([\s\S]*?)-- END OPEN REVIEWS/,
  );
  if (!migration) throw Error("Missing review migration");
  await many(migration[1]);
}

function requireValue(ok, message, status = 422) {
  if (!ok) throw Object.assign(Error(message), { status });
}

// A GitHub commit or arXiv revision already pins the version. A page anchor
// is a location within a work. Never use the title, uploader or findings as ID.
export function sourceKey({ url, version }) {
  const u = new URL(url);
  u.hash = "";
  const github = u.href.match(
    /^https:\/\/(?:github\.com|raw\.githubusercontent\.com)\/([^/]+\/[^/]+)\/(?:blob\/)?([a-f0-9]{40})\/(.+)$/i,
  );
  if (github)
    return hash(
      canonical([
        "github",
        github[1].toLowerCase(),
        github[2].toLowerCase(),
        github[3],
      ]),
    );
  const arxiv = u.href.match(
    /^https:\/\/arxiv\.org\/(?:pdf|abs)\/(\d{4}\.\d{4,5}v[1-9]\d*)(?:\.pdf)?$/,
  );
  if (arxiv) return hash("arxiv:" + arxiv[1]);
  return hash(canonical([u.href, version.trim()]));
}
const curated = new Map(
  Object.entries(briefs).map(([group, b]) => [sourceKey(b), group]),
);

export async function openReviews(many, paper, group = null) {
  const entries = await many(
    `SELECT id,created,report FROM open_reviews
    WHERE paper=$1 OR curated=$2 ORDER BY created DESC,id`,
    paper,
    group,
  );
  const claimed = entries.filter(({id,report}) =>
    retrospectiveClaims.has(id) && !report.github && !report.reviewer);
  if (claimed.length) {
    const profiles = await many(
      `SELECT id AS profile_id,github_id::text,github_login FROM contributors
       WHERE listed AND github_login IS NOT NULL AND id = ANY($1::uuid[])`,
      claimed.map(entry => retrospectiveClaims.get(entry.id).member),
    );
    for (const entry of claimed) {
      const claim = retrospectiveClaims.get(entry.id);
      entry.claimedBy = profiles.find(profile =>
        profile.profile_id === claim.member && profile.github_id === claim.github);
    }
  }
  return entries;
}

// Called within the network transaction. Serialize first publication and
// retries with legacy publication, including the initial legacy lookup.
export async function publishReview(
  b,
  one,
  many,
  ip,
  verify,
  signed = null,
  identity = signed?.me,
) {
  const github =
    identity?.github_id && identity.github_login
      ? {
          github_id: String(identity.github_id),
          github_login: identity.github_login,
        }
      : null;
  requireValue(
    github || (signed && !signed.local),
    "Verify GitHub before publishing a review.",
    403,
  );
  requireValue(
    b.reviewer === undefined,
    "Remove reviewer. Episteme uses your verified GitHub account.",
  );
  requireValue(
    b.publicConsent === true,
    "Authorize permanent public publication of this review.",
    403,
  );
  if (b.stepPin !== undefined) {
    const task = curatedTasks(b.group).find((t) => t.pin === b.stepPin);
    requireValue(
      task && !b.body && !b.taskReport,
      "Check group and stepPin against the latest step prompt. Omit body for pinned steps.",
    );
    const { title, url, version } = briefs[b.group];
    const { location, question, assumptions, argument, importance } =
      task.target;
    b = {
      ...b,
      body: {
        title,
        url,
        version,
        claim: question,
        steps: [{ location, question, assumptions, argument, importance }],
      },
    };
  }
  if (b.taskReport !== undefined) {
    const t = b.taskReport;
    const claim = claims.find((c) => c.id === t?.task);
    requireValue(
      claim && !b.body && !b.results,
      "Supply one known review task.",
    );
    const error = validate(bundle(claim), t);
    requireValue(!error, error);
    // Preserve the original pinned report. It is separate from the signed archive.
    const report = {
      taskReport: t,
      claim: claim.question,
      github,
      steps: [
        {
          location: claim.id + " · v" + claim.version,
          question: claim.question,
          assumptions: t.scope,
          argument: claim.statement,
          importance: claim.context,
        },
      ],
      results: [
        {
          model: t.kind === "human" ? "Human review" : t.model,
          method: t.method,
          reasoning: t.evidence,
          limits: t.limitations,
          outcome: t.outcome,
          exposure: t.exposure,
        },
      ],
    };
    return storeReview(
      { key: t.manifest, group: claim.group, report },
      one,
      many,
      ip,
    );
  }
  const { body, results } = b;
  verify(body);
  requireValue(
    signed || (!body.sourceText && !body.previous && !body.abstract),
    "Send original review steps and a source link only.",
  );
  const url = new URL(body.url);
  if (["github.com", "raw.githubusercontent.com"].includes(url.hostname))
    requireValue(
      /^\/[^/]+\/[^/]+\/(?:blob\/)?[a-f0-9]{40}\/.+/.test(url.pathname),
      "Pin one GitHub file to a full commit.",
    );
  if (url.hostname === "arxiv.org")
    requireValue(
      /^\/(pdf|abs)\/\d{4}\.\d{4,5}v[1-9]\d*(\.pdf)?$/.test(url.pathname),
      "Choose a versioned arXiv paper.",
    );
  if (!signed) {
    requireValue(
      Array.isArray(results) && results.length === body.steps.length,
      "Supply one finding per step.",
    );
    for (const result of results)
      validateCheck(result, false, result?.exposure === "informed");
  }
  const key = sourceKey(body),
    group = curated.get(key);
  const board = signed?.local;
  const report = {
    ...(b.stepPin ? { stepPin: b.stepPin } : {}),
    claim: body.claim,
    steps: body.steps,
    results: results || [],
    github,
  };
  if (board) {
    report.steps = board.steps.flatMap((step, i) =>
      board.local[i].map(() => step),
    );
    report.results = board.local.flat().map((check) => check.result);
  }
  return storeReview(
    { key, group, report, body, board, signed },
    one,
    many,
    ip,
  );
}

async function storeReview(
  { key, group, report, body, board, signed },
  one,
  many,
  ip,
) {
  const digest = hash(
    canonical([
      key,
      report.github?.github_id || null,
      report.taskReport || { ...report, github: null },
    ]),
  );
  const bucket = hash(
    "public-review:" + ip + ":" + new Date().toISOString().slice(0, 10),
  );
  await many("SELECT pg_advisory_xact_lock(807319)");
  let paper;
  if (!group) {
    paper = await one(
      "SELECT id,delisted_at FROM papers WHERE public_source_key=$1 FOR UPDATE",
      key,
    );
    if (!paper) {
      const legacy =
        await many(`SELECT id,delisted_at,body->>'url' url,body->>'version' version FROM papers
        WHERE published_at IS NOT NULL AND public_source_key IS NULL ORDER BY published_at,id`);
      paper = legacy.find((row) => sourceKey(row) === key);
      if (paper)
        await many(
          "UPDATE papers SET public_source_key=$1 WHERE id=$2",
          key,
          paper.id,
        );
    }
    requireValue(!paper?.delisted_at, "This paper has been delisted.", 409);
  }
  const existing = await one(
    "SELECT id FROM open_reviews WHERE digest=$1",
    digest,
  );
  let created = false;
  if (!existing) {
    const counts = await one(
      `SELECT count(*)::int total,count(*) FILTER(WHERE bucket=$1)::int used
      FROM open_reviews WHERE created>=now()-interval '24 hours'`,
      bucket,
    );
    requireValue(
      counts.used < 10 && counts.total < 200,
      "Public review limit reached. Try later.",
      429,
    );
    if (!paper && !group) {
      // Non-login custodian for public pages. No identity or review credit is
      // inferred from a pasted prompt or an anonymous display name.
      const custodian =
        signed?.me ||
        (await one(`INSERT INTO contributors(identity_hash) VALUES('public-library')
        ON CONFLICT(identity_hash) DO UPDATE SET identity_hash=excluded.identity_hash RETURNING id`));
      created = true;
      const team = signed?.team || "system:library";
      const fingerprint = hash(canonical(body));
      requireValue(
        !(await one(
          "SELECT 1 FROM papers WHERE owner=$1 AND fingerprint=$2",
          custodian.id,
          fingerprint,
        )),
        "This exact submission already exists. Open it in My review requests to manage publication.",
        409,
      );
      paper = await one(
        `INSERT INTO papers(owner,team,body,fingerprint,reader,published_at,expires,public_source_key,board,author_github)
        VALUES($1,$2,$3,$4,$5,now(),'infinity',$6,$7,$8) RETURNING id`,
        custodian.id,
        team,
        body,
        fingerprint,
        randomBytes(32).toString("hex"),
        key,
        board
          ? { ...board, local: undefined, credit: undefined }
          : body.sourceText
            ? initialBoard()
            : null,
        custodian.github_id || null,
      );
      if (signed?.content)
        await many(
          "INSERT INTO paper_sources(paper,digest,content) VALUES($1,$2,$3)",
          paper.id,
          body.archive.sha256,
          signed.content,
        );
    }
  }
  const saved =
    existing ||
    (report.results.length
      ? await one(
          `INSERT INTO open_reviews(paper,curated,digest,report,bucket)
    VALUES($1,$2,$3,$4,$5) RETURNING id`,
          paper?.id,
          group,
          digest,
          report,
          bucket,
        )
      : null);
  const path = group
    ? "/research/" + group + "/"
    : "/research/p/" + paper.id + "/";
  return {
    url: "https://episteme.nshipyard.com" + path,
    publicId: paper?.id,
    group,
    reviewId: saved?.id,
    reviewUrl: saved
      ? "https://episteme.nshipyard.com" + path + "#review-" + saved.id
      : undefined,
    reused: !!existing || (!created && !saved),
  };
}
