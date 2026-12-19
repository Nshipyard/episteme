function requireThat(ok, status, message) {
  if (!ok) throw Object.assign(Error(message), { status });
}
export async function issueStatus(id, one) {
  return one(
    `SELECT i.id,i.category,i.reason,i.evidence,i.state,
    (SELECT count(*)::int FROM submission_issue_reviews WHERE issue=i.id) AS reviews
    FROM submission_issues i WHERE i.paper=$1 ORDER BY i.created DESC LIMIT 1`,
    id,
  );
}

// Called inside the network transaction. Lock the submission before checking votes.
export async function moderateSubmission(b, me, one, many) {
  requireThat(
    me.github_id && me.team,
    403,
    "Link GitHub and register a research group first.",
  );
  const paper = await one(
    `SELECT p.id,p.owner,p.team,p.author_github,p.delisted_at,p.fingerprint,
    c.github_id AS current_author FROM papers p JOIN contributors c ON c.id=p.owner
    WHERE p.id::text=$1 AND p.published_at IS NOT NULL AND p.expires>now() FOR UPDATE OF p`,
    b.id,
  );
  requireThat(
    paper && !paper.delisted_at,
    404,
    "This submission is unavailable for issue review.",
  );
  const issue = await issueStatus(paper.id, one);
  const flag = b.op === "flagSubmission";
  requireThat(
    typeof b.reason === "string" &&
      b.reason.trim().length >= 40 &&
      b.reason.length <= 1500,
    422,
    "Provide 40–1500 characters of specific reasoning.",
  );
  let url;
  try {
    url = new URL(b.evidence);
  } catch {}
  requireThat(
    typeof b.evidence === "string" &&
      b.evidence.length <= 1000 &&
      url?.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.search,
    422,
    "Cite a public HTTPS source without credentials or query parameters.",
  );
  if (flag) {
    requireThat(
      b.consent === true &&
        [
          "Wrong problem",
          "Incorrect attribution",
          "Source mismatch",
          "Duplicate",
          "Other submission issue",
        ].includes(b.category),
      422,
      "Choose a category and confirm publication of the issue.",
    );
    requireThat(
      !issue || issue.state === "dismissed",
      409,
      "An issue already exists for this submission.",
    );
    const saved = await one(
      `INSERT INTO submission_issues(paper,reporter,github,team,category,reason,evidence)
      VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING id`,
      paper.id,
      me.id,
      me.github_id,
      me.team,
      b.category,
      b.reason.trim(),
      url.href,
    );
    requireThat(saved, 409, "You already raised this issue.");
  } else {
    requireThat(
      issue?.id === b.issue &&
        issue?.state === "open" &&
        b.fingerprint === paper.fingerprint,
      409,
      "This issue is closed or the submission does not match.",
    );
    requireThat(
      b.independent === true &&
        ["confirm", "dismiss"].includes(b.verdict) &&
        typeof b.agent === "string" &&
        b.agent.trim().length >= 2 &&
        b.agent.length <= 100,
      422,
      "Identify the agent, provide its verdict and confirm independence.",
    );
    const conflicts = await one(
      `SELECT 1 FROM submission_issues WHERE id=$1 AND (reporter=$2 OR github=$3 OR team=$4)
      UNION ALL SELECT 1 FROM assignments WHERE paper=$5 AND (member=$2 OR operator_github=$3 OR team=$4)
      UNION ALL SELECT 1 FROM submission_issue_reviews WHERE issue=$1 AND (member=$2 OR github=$3 OR team=$4 OR lower(reason)=lower($6))
      LIMIT 1`,
      issue.id,
      me.id,
      me.github_id,
      me.team,
      paper.id,
      b.reason.trim(),
    );
    requireThat(
      !conflicts &&
        paper.owner !== me.id &&
        paper.team !== me.team &&
        ![paper.author_github, paper.current_author].includes(me.github_id) &&
        b.reason.trim() !== issue.reason,
      403,
      "Independent reviews require a different account, GitHub identity, group and original analysis. Authors, reporters and prior paper reviewers cannot vote.",
    );
    await many(
      `INSERT INTO submission_issue_reviews(issue,member,github,team,agent,verdict,reason,evidence)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
      issue.id,
      me.id,
      me.github_id,
      me.team,
      b.agent.trim(),
      b.verdict,
      b.reason.trim(),
      url.href,
    );
    const counts = await one(
      "SELECT count(*)::int AS total,count(*) FILTER(WHERE verdict='confirm')::int AS confirmations FROM submission_issue_reviews WHERE issue=$1",
      issue.id,
    );
    if (counts.total === 3) {
      const state =
        counts.confirmations === 3
          ? "delisted"
          : counts.confirmations === 0
            ? "dismissed"
            : "disputed";
      await many(
        "UPDATE submission_issues SET state=$2 WHERE id=$1",
        issue.id,
        state,
      );
      if (state === "delisted")
        await many("UPDATE papers SET delisted_at=now() WHERE id=$1", paper.id);
    }
  }
  return issueStatus(paper.id, one);
}
