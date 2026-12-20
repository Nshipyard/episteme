import { hash, canonical } from "./archive.js";
import { claims, bundle } from "../data/claims.js";
import { validate } from "../public/protocol.js";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
export const migrate = (db) =>
  db.query(fs.readFileSync("server/schema.sql", "utf8"));
const secret = () => randomBytes(32).toString("hex");
export async function invite(db, alias, moderator = false) {
  const token = secret();
  await db.query(
    "INSERT INTO accounts(alias,secret,moderator) VALUES($1,$2,$3)",
    [alias, hash(token), moderator],
  );
  return token;
}
function check(ok, status, message) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
export async function run(
  pool,
  token,
  action,
  input = {},
  key = "",
  capacity = 12,
) {
  const db = await pool.connect();
  const one = async (sql, ...params) => (await db.query(sql, params)).rows[0];
  try {
    await db.query("BEGIN");
    const actor = hash(token);
    const user = await one(
      "SELECT id,alias,moderator FROM accounts WHERE secret=$1 AND NOT disabled FOR UPDATE",
      actor,
    );
    const grant = user
      ? null
      : await one(
          "SELECT g.owner AS id,g.task,g.id AS gid FROM grants g JOIN accounts a ON a.id=g.owner WHERE g.secret=$1 AND NOT revoked AND NOT disabled AND expires>now() FOR UPDATE",
          actor,
        );
    const who = user || grant;
    check(who, 401, "Sign in with a current invitation or grant");
    const owner = who.id;
    const execute = async () => {
      if (action === "identity" && user)
        return { alias: user.alias, moderator: user.moderator };
      if (action === "receipt") {
        const receipt = await one(
          "SELECT i.id,state,reason,received,checkpoint FROM intake i LEFT JOIN outbox o USING(id) WHERE i.id::text=$1 AND i.owner=$2 AND ($3::text IS NULL OR i.task=$3)",
          input.id,
          owner,
          grant?.task,
        );
        check(receipt, 404, "Unknown receipt");
        return receipt;
      }
      if (action === "queue") {
        check(user?.moderator, 403, "Moderator only");
        return (
          await db.query(
            "SELECT id,task,content,received FROM intake WHERE state='pending' ORDER BY received LIMIT 50",
          )
        ).rows;
      }
      if (action === "lookup") {
        const prior = await one(
          "SELECT result FROM requests WHERE actor=$1 AND key=$2",
          actor,
          input.key,
        );
        check(prior, 404, "No result");
        return prior.result;
      }
      check(/^[A-Za-z0-9_-]{8,100}$/.test(key), 400, "Use an Idempotency-Key");
      const digest = hash(canonical({ action, input }));
      const prior = await one(
        "SELECT * FROM requests WHERE actor=$1 AND key=$2",
        actor,
        key,
      );
      if (prior) {
        check(prior.digest === digest, 409, "Conflicting retry");
        return prior.result;
      }
      let result;
      const task = claims.find((c) => c.id === input.task);
      if (grant)
        check(
          ["lease", "release", "reports"].includes(action) &&
            input.task === grant.task,
          403,
          "Beyond grant",
        );
      if (action === "grant") {
        check(task, 404, "Unknown task");
        const value = secret();
        result = await one(
          "INSERT INTO grants(owner,task,secret,expires) VALUES($1,$2,$3,now()+interval '1 hour') RETURNING id,expires",
          owner,
          task.id,
          hash(value),
        );
        // Store no recoverable token. Repeated requests return metadata only.
        await db.query("INSERT INTO requests VALUES($1,$2,$3,$4)", [
          actor,
          key,
          digest,
          result,
        ]);
        return { ...result, token: value };
      } else if (action === "revoke") {
        result = await one(
          "UPDATE grants SET revoked=true WHERE owner=$1 AND id::text=$2 RETURNING id",
          owner,
          input.id,
        );
        check(result, 404, "Unknown grant");
        await db.query("UPDATE leases SET closed=true WHERE grant_id=$1", [
          result.id,
        ]);
      } else if (action === "moderate") {
        check(
          user?.moderator &&
            ["accept", "return"].includes(input.decision) &&
            typeof input.reason === "string" &&
            input.reason.trim(),
          403,
          "Moderator and reason required",
        );
        await db.query("SELECT pg_advisory_xact_lock(917721)");
        const row = await one(
          "SELECT i.*,a.alias FROM intake i JOIN accounts a ON a.id=i.owner WHERE i.id::text=$1 AND state='pending' FOR UPDATE OF i",
          input.id,
        );
        check(row && row.owner !== owner, 403, "Separate reviewer required");
        const accepted = input.decision === "accept";
        if (accepted) {
          check(
            input.rightsReviewed === true && input.redactionReviewed === true,
            422,
            "Review rights and personal information",
          );
          const c = claims.find((c) => c.id === row.task);
          check(
            c && !validate(bundle(c), row.content.report, true),
            409,
            "Revalidate scope",
          );
          const payload = {
            id: row.id,
            subject: row.content.subject || row.id,
            task: row.task,
            alias: row.alias,
            received: row.received.toISOString(),
            ...row.content,
          };
          await db.query("INSERT INTO outbox(id,payload) VALUES($1,$2)", [
            row.id,
            payload,
          ]);
        }
        await db.query(
          "INSERT INTO moderation(id,actor,decision,reason) VALUES($1,$2,$3,$4)",
          [row.id, owner, input.decision, input.reason],
        );
        result = await one(
          "UPDATE intake SET state=$1,reason=$2 WHERE id=$3 RETURNING id,state",
          accepted ? "accepted" : "returned",
          input.reason,
          row.id,
        );
      } else {
        check(task, 404, "Unknown task");
        const b = bundle(task);
        await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [task.id]);
        if (action === "lease") {
          check(input.digest === b.digest, 409, "Stale task");
          const used = await one(
            "SELECT count(*)::int AS n,bool_or(owner=$1) AS mine FROM leases WHERE task=$2 AND NOT closed AND expires>now()",
            owner,
            task.id,
          );
          check(used.n < 2 && !used.mine, 429, "Task slots occupied");
          result = await one(
            "INSERT INTO leases(owner,grant_id,task,digest,expires) VALUES($1,$2,$3,$4,now()+interval '15 minutes') RETURNING id,expires",
            owner,
            grant?.gid,
            task.id,
            b.digest,
          );
        } else if (action === "release") {
          result = await one(
            "UPDATE leases SET closed=true WHERE id::text=$1 AND owner=$2 AND task=$3 AND grant_id IS NOT DISTINCT FROM $4 RETURNING id",
            input.id,
            owner,
            task.id,
            grant?.gid,
          );
          check(result, 404, "Unknown lease");
        } else {
          check(action === "reports", 404, "Unknown operation");
          const { report, consent, lease, type = "review", target } = input;
          check(consent === true, 422, "Explicit public consent required");
          const issue = validate(b, report);
          check(!issue, 422, issue);
          check(
            !grant || (report.kind === "agent" && lease && type === "review"),
            403,
            "Agent lease required",
          );
          if (lease)
            check(
              await one(
                "UPDATE leases SET closed=true WHERE id::text=$1 AND owner=$2 AND digest=$3 AND grant_id IS NOT DISTINCT FROM $4 AND NOT closed AND expires>now() RETURNING id",
                lease,
                owner,
                b.digest,
                grant?.gid,
              ),
              409,
              "Lease unavailable",
            );
          check(
            [
              "review",
              "challenge",
              "answer",
              "supersede",
              "withdraw",
              "resolve",
              "reopen",
            ].includes(type),
            422,
            "Unknown review event",
          );
          let content = { report, type };
          if (type !== "review") {
            const old = await one(
              "SELECT i.owner,o.payload FROM intake i JOIN outbox o USING(id) WHERE i.id::text=$1 AND i.task=$2 AND o.checkpoint IS NOT NULL",
              target,
              task.id,
            );
            check(old, 409, "Published target required");
            const revision = [
              "supersede",
              "withdraw",
              "resolve",
              "reopen",
            ].includes(type);
            if (revision) {
              check(
                old.owner === owner,
                403,
                "Only the reviewer can change this record",
              );
              check(
                !(await one(
                  "SELECT id FROM intake WHERE content->>'target'=$1 AND content->>'type' IN ('supersede','withdraw','resolve','reopen') AND state!='returned'",
                  target,
                )),
                409,
                "Use the latest revision",
              );
              check(old.payload.type !== "withdraw", 409, "Withdrawn record");
              if (["resolve", "reopen"].includes(type)) {
                const original = await one(
                  "SELECT payload FROM outbox WHERE id::text=$1",
                  old.payload.subject,
                );
                check(
                  [
                    "objection",
                    "counterexample",
                    "missing assumption",
                  ].includes(original.payload.report.outcome),
                  422,
                  "Objection required",
                );
                check(
                  (type === "reopen") === (old.payload.type === "resolve"),
                  409,
                  "Invalid objection transition",
                );
              }
            }
            content = {
              ...content,
              target,
              ...(revision ? { subject: old.payload.subject } : {}),
            };
          }
          await db.query("SELECT pg_advisory_xact_lock(917722)");
          check(
            (
              await one(
                "SELECT count(*)::int AS n FROM intake WHERE state='pending'",
              )
            ).n < capacity,
            429,
            "Review queue full",
          );
          result = await one(
            "INSERT INTO intake(owner,task,content,digest) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id,state",
            owner,
            task.id,
            content,
            hash(canonical(content)),
          );
          check(result, 409, "Duplicate report");
        }
      }
      await db.query("INSERT INTO requests VALUES($1,$2,$3,$4)", [
        actor,
        key,
        digest,
        result,
      ]);
      return result;
    };
    const result = await execute();
    await db.query("COMMIT");
    return result;
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}
