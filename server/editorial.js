// Appointments use stable linked GitHub IDs, never editable aliases.
export const appointed = (me) =>
  !!me.github_id &&
  (process.env.EPISTEME_EDITORS || "")
    .split(",")
    .map((x) => x.trim())
    .includes(String(me.github_id));
export async function decide(b, me, one, many) {
  const fail = (status, message) => {
    throw Object.assign(Error(message), { status });
  };
  if (!appointed(me) || !me.team || !me.github_login)
    fail(
      403,
      "An appointed moderator with a linked account and registered group is required.",
    );
  if (
    b.independent !== true ||
    !["listed", "changes requested", "withdrawal recommended"].includes(
      b.decision,
    ) ||
    typeof b.reason !== "string" ||
    b.reason.trim().length < 30 ||
    b.reason.length > 1500
  )
    fail(
      422,
      "Declare independence and provide a public rationale of 30–1500 characters.",
    );
  const paper = await one(
    `SELECT id FROM papers p WHERE id::text=$1 AND published_at IS NOT NULL
 AND owner<>$2 AND team<>$3 AND author_github IS DISTINCT FROM $4
 AND NOT EXISTS(SELECT 1 FROM assignments a WHERE a.paper=p.id AND (a.member=$2 OR a.team=$3 OR a.operator_github=$4)) FOR UPDATE`,
    b.id,
    me.id,
    me.team,
    me.github_id,
  );
  if (!paper)
    fail(403, "Unavailable paper or conflict with an author or reviewer.");
  await many(`CREATE TABLE IF NOT EXISTS editorial_decisions(
 seq bigserial PRIMARY KEY,paper uuid NOT NULL REFERENCES papers,editor bigint NOT NULL,
 login text NOT NULL,decision text NOT NULL,reason text NOT NULL,created timestamptz NOT NULL DEFAULT now())`);
  await many(
    "INSERT INTO editorial_decisions(paper,editor,login,decision,reason) VALUES($1,$2,$3,$4,$5)",
    paper.id,
    me.github_id,
    me.github_login,
    b.decision,
    b.reason.trim(),
  );
  return { recorded: true };
}
export async function decisions(id, one, many) {
  if (
    !(await one("SELECT to_regclass('editorial_decisions') AS relation"))
      .relation
  )
    return [];
  return many(
    "SELECT login,decision,reason,created FROM editorial_decisions WHERE paper=$1 ORDER BY seq DESC",
    id,
  );
}
