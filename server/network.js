import { ensureOpenReviews, openReviews } from "./open-reviews.js";
import { curatedTasks, stepPin } from "./public-steps.js";
import {humanReview,credits,recordReview,spotCheck} from "./credits.js";
import { moderateSubmission } from "./submission-issues.js";
import { appointed, decide } from "./editorial.js";
import { validateCheck } from "./check.js";
export { validateCheck };
import { boardRoles, finishBoard } from "./coverage.js";
import { proveGithub } from "./github.js";
import { paperOp, isPaperOp, manage, paperTasks } from "./papers.js";
import { randomBytes } from "node:crypto";
import { claims, bundle } from "../data/claims.js";
import { hash, canonical } from "./archive.js";
import { template, validate } from "../public/protocol.js";
const random = () => randomBytes(32).toString("hex");
const validKey = (k) => typeof k === "string" && /^[a-f0-9]{64}$/.test(k);
const label = (s) =>
  typeof s === "string" &&
  /^[\p{L}\p{N}][\p{L}\p{N} ._-]{1,39}$/u.test(s) &&
  !/episteme|moderator|verified|admin/i.test(s);
const check = (ok, status = 422, message = "Check the form fields") => {
  if (!ok) throw Object.assign(Error(message), { status });
};
const plan = [
  "rh-1",
  "spectral-1",
  "erh-1",
  "cubic-1",
  "gain-1",
  "lower-1",
  "upper-1",
].map((id) => claims.find((c) => c.id === id));
const examples = {
  "rh-1":
    "Assume the critical-line theorem supplies g for the rational field and g(z)=0 implies Re(z)=1/2 inside 0<Re(z)<1. For z≠1 assume g(z)=0 iff ζ(z)=0. The strip lemma puts every nontrivial zero in that open strip. Test the implication and the role of the pole and trivial zeros. Do not claim to prove the premises.",
  "spectral-1":
    "For e≥0 and x=(0,1/8,3/8,1/2), solve Σ w_i x_i^k = ((2+968e)/27)(3/4)^k + (0,-2,2,-2)_k e for k=0..3. Under w₀≤0,w₁≥0,w₂≤0,w₃≥0 determine the feasible endpoint and test the adjacent constraints. No claim about optimality outside this system.",
};
function brief(c) {
  if (c.target) return c.target;
  const { id, question, statement, scope, context, source, sourceHash, url } =
    c;
  return {
    id,
    question,
    statement,
    scope,
    context,
    source,
    sourceHash,
    url,
    exercise: examples[id] || context,
    manifest: bundle(c).digest,
  };
}
const digest = (c) => hash(canonical(brief(c)));
export async function network(pool, b, auth = {}) {
  const { op } = b;
  const requireGithub = (user) =>
    check(
      user.github_id,
      403,
      "Link GitHub in your Episteme account before reviewing.",
    );
  const client = await pool.connect();
  const many = async (sql, ...params) => (await client.query(sql, params)).rows;
  const one = async (...args) => (await many(...args))[0];
  try {
    await many("BEGIN");
    if (["publicPapers", "curatedChecks", "githubUnlink", "reviewCode", "publishReview", "readPaper", "requestPaper"].includes(op))
      await ensureOpenReviews(one,many);
    async function run() {
      if (op === "curatedChecks") {
        if (b.group === "example") return {steps:[],openReviews:await openReviews(many,null,"example")};
        const tasks = curatedTasks(b.group);
        check(tasks.length, 404, "Unknown paper");
        const rows = await many(
          `SELECT a.id,a.task,a.role,a.received,a.result,a.digest,a.state,
             CASE WHEN a.show_credit AND c.listed AND c.github_id=a.operator_github THEN c.id END profile_id,
             CASE WHEN a.show_credit AND c.listed AND c.github_id=a.operator_github THEN c.github_login END github_login
           FROM assignments a JOIN contributors c ON c.id=a.member
           WHERE a.task=ANY($1::text[]) AND
             (a.state='submitted' OR (a.state='assigned' AND a.expires>now())) ORDER BY a.received`,
          tasks.map(t => t.id),
        );
        return { openReviews: await openReviews(many,null,b.group), steps: tasks.map(t => {
          const matching = rows.filter(r => r.task === t.id && r.digest === digest(t));
          // Outstanding drafts affect availability only. Never disclose their records.
          return {
            pin: t.pin,
            inProgress: matching.filter(r => r.state === "assigned").length,
            checks: matching.filter(r => r.state === "submitted"),
          };
        }) };
      }
      if (op === "publishReview") {
        const {reviewCode, ...submission} = b;
        check(validKey(reviewCode), 401, "Sign in and copy a new review prompt on Episteme.");
        const key = hash(reviewCode);
        const grant = await one(
          `SELECT c.github_id,c.github_login,r.scope,r.submission
           FROM review_codes r JOIN network_sessions s ON s.sid=r.session_hash
           JOIN contributors c ON c.id=s.member AND c.github_id=r.github_id
           WHERE r.digest=$1 AND r.expires>now() AND s.expires>now()
           FOR UPDATE OF r,c,s`, key);
        check(grant, 401, "Review code expired. Sign in and copy a new prompt.");
        const scope = b.stepPin ? "step:" + b.stepPin :
          b.taskReport ? "task:" + b.taskReport.task : "paper";
        check(scope === grant.scope, 403, "Use the prompt for this exact review.");
        const digest = hash(canonical(submission));
        check(!grant.submission || grant.submission === digest, 409, "This prompt already published a review. Copy another prompt.");
        const receipt = await paperOp(submission, one, many, auth.ip, undefined, grant);
        await many("UPDATE review_codes SET submission=$2 WHERE digest=$1",key,digest);
        return receipt;
      }
      if (isPaperOp(op)) return paperOp(b, one, many, auth.ip, auth.sid);
      if (op === "login" || op === "signup") {
        check(auth.issuer && auth.proof, 401, "Sign in with Magic");
        let member = await one(
          "SELECT id FROM contributors WHERE identity_hash=$1",
          hash(auth.issuer),
        );
        if (op === "signup") {
          check(
            label(b.alias),
            422,
            "Choose a name of 2–40 letters, digits, spaces or . _ -",
          );
          check(!member, 409, "You already have an account. Log in below.");
          member = await one(
            "INSERT INTO contributors(identity_hash,alias) VALUES($1,$2) RETURNING id",
            hash(auth.issuer),
            b.alias,
          );
        }
        if(member) await many("INSERT INTO credit_events(member,event,amount) VALUES($1,'starter',3) ON CONFLICT DO NOTHING",member.id);
        check(member, 404, "No account for this email. Sign up below.");
        const sid = random();
        await many("DELETE FROM network_sessions WHERE expires<now()");
        check(
          await one(
            "INSERT INTO network_sessions(sid,member,proof) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING sid",
            hash(sid),
            member.id,
            hash(auth.proof),
          ),
          409,
          "Sign-in link already used",
        );
        return { sid };
      }
      if (op === "profile") {
        check(typeof b.id === "string" && /^[\da-f-]{36}$/.test(b.id));
        const row = await one(
          "SELECT id,alias,created,bio,github_login,github_id FROM contributors WHERE id::text=$1 AND listed",
          b.id,
        );
        check(row, 404, "This profile is private or unavailable");
        if (b.offer !== undefined) {
          check(typeof b.offer === "string" && /^[a-f0-9-]{36}$/.test(b.offer));
          const credited =
            row.github_id &&
            (await one(
              "SELECT 1 FROM assignments WHERE member=$1 AND offer_id::text=$2 AND operator_github=$3 AND show_credit AND paper IS NULL",
              row.id,
              b.offer,
              row.github_id,
            ));
          return credited
            ? { github_id: row.github_id, github_login: row.github_login }
            : {};
        }
        if (b.includeChecks === true && row.github_id) {
          // Only first passes already credited on the public paper link back here.
          row.firstPasses = await many(
            `SELECT id, body->>'title' AS title FROM papers
             WHERE owner=$1 AND author_github=$2 AND board ? 'local' AND board->>'credit'='true'
               AND published_at IS NOT NULL AND delisted_at IS NULL AND expires>now()
             ORDER BY published_at DESC`, row.id, row.github_id,
          );
          row.checks = await many(
            `SELECT a.id, a.role AS task, a.received AS date, p.id AS paper,
                    p.body->>'title' AS question, a.result->>'model' AS model,
                    a.result->>'method' AS method, a.result->>'outcome' AS outcome,
                    coalesce(a.runtime_tool,'Connected agent') AS harness,
                    split_part(a.task,'/',2) AS step
             FROM assignments a JOIN papers p ON p.id=a.paper
             WHERE a.member=$1 AND a.show_credit AND a.operator_github=$2
               AND a.state='submitted' AND p.published_at IS NOT NULL AND p.delisted_at IS NULL AND p.expires>now()
               AND a.role IN ('challenge','rederive','followup','human')
               AND split_part(a.task,'/',2) ~ '^[0-9]+$'
             ORDER BY a.received`, row.id, row.github_id,
          );
        }
        return row;
      }
      if (op === "pair") {
        check(validKey(b.code), 401, "Invalid pairing code");
        const token = random();
        const a = await one(
          "UPDATE agents SET pairing=NULL,credential=$2,last_seen=now() WHERE pairing=$1 AND until_at>now() AND NOT revoked AND EXISTS(SELECT 1 FROM contributors c WHERE c.id=agents.member AND c.github_id IS NOT NULL) RETURNING id,name,daily,topic",
          hash(b.code),
          hash(token),
        );
        check(a, 401, "Pairing expired or already used");
        return { ...a, token };
      }
      if (["agentStatus", "next", "finish", "decline"].includes(op)) {
        check(validKey(auth.token), 401, "Agent credential required");
        await many("SELECT pg_advisory_xact_lock(807319)");
        const a = await one(
          "SELECT a.*,c.team,c.github_id,c.github_login,c.listed FROM agents a JOIN contributors c ON c.id=a.member WHERE a.credential=$1 AND NOT revoked FOR UPDATE OF a",
          hash(auth.token),
        );
        check(a, 401, "Disconnected");
        if (op === "agentStatus")
          return {
            name: a.name,
            github: a.github_login,
            publicCredit: !!(a.github_id && a.listed),
            daily: a.daily,
            community: a.community,
            coverage: a.coverage,
            status: !a.github_id
              ? "github_required"
              : a.paused
                ? "paused"
                : "connected",
            account: "https://episteme.nshipyard.com/account/#githubAccount",
          };
        // Legacy connectors poll continuously. Reject them before leasing any work.
        if (op === "next") check(b.once === true, 403, "Update the connector and request one review with --once");
        if (op === "next" && !a.github_id)
          return {
            status: "github_required",
            account: "https://episteme.nshipyard.com/account/#githubAccount",
          };
        if (op === "finish") requireGithub(a);
        await many("UPDATE agents SET last_seen=now() WHERE id=$1", a.id);
        await many(
          "UPDATE assignments SET state='expired' WHERE state='assigned' AND expires<=now()",
        );
        await many("DELETE FROM papers WHERE expires<=now()");
        const tool = typeof b.tool === "string" && /^[a-zA-Z0-9][a-zA-Z0-9 ._+/-]{0,63}$/.test(b.tool) ? b.tool.trim() : null;
        if (op === "next") {
          const model = typeof b.model === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_./:-]{0,127}$/.test(b.model) ? b.model : null;
          if (tool !== a.runtime_tool || model !== a.runtime_model)
            await many("UPDATE agents SET runtime_tool=$1,runtime_model=$2 WHERE id=$3", tool, model, a.id);
          if (a.coverage !== (b.coverage === true))
            await many(
              "UPDATE agents SET coverage=$1 WHERE id=$2",
              b.coverage === true,
              a.id,
            );
          if (a.paused) return { status: "paused" };
          const publicId = b.publicId ?? null;
          const scoped = b.reviewStep !== undefined;
          if (publicId !== null) check(!a.project_paper && typeof publicId==="string" && /^[0-9a-f-]{36}$/.test(publicId) && (scoped || b.publicConsent===true),422,"Confirm a public review for this paper.");
          let tasks;
          if (scoped) {
            const { group, index, pin } = b.reviewStep || {};
            check(!a.project_paper && Number.isSafeInteger(index) && index >= 0 &&
              validKey(pin) && b.draftOnly === true &&
              (publicId ? group === undefined : typeof group === "string" && !!curatedTasks(group).length),
              422, "Specify one public step");
            tasks = publicId
              ? (await paperTasks(a, many, false, publicId)).filter(c =>
                  c.id === publicId + "/" + index && stepPin(c.target.version, c.target) === pin)
              : curatedTasks(group).filter((c, i) => i === index && c.pin === pin);
          } else tasks = await paperTasks(a, many, b.coverage === true, publicId);
          const candidates = [...tasks];
          // Never prime a blind reviewer. A different account can read notes
          // only as a distinct, explicitly informed assignment after the pair.
          if (!scoped && a.community && !a.project_paper && b.acceptNotes === true) {
            const records =
              await many(`SELECT task,id,role,result->'note' AS note FROM assignments
             WHERE paper IS NOT NULL AND state='submitted' AND role IN ('challenge','rederive')
             AND task NOT LIKE '%/project/%' ORDER BY id`);
            const pairs = Map.groupBy(records, (x) => x.task);
            for (const c of tasks) {
              if (c.roles) continue;
              const pair = pairs.get(c.id) || [];
              if (pair.length !== 2 || !pair.some((x) => x.note)) continue;
              candidates.push({
                ...c,
                follow: true,
                target: {
                  ...c.target,
                  handoff: pair
                    .filter((x) => x.note)
                    .map(({ task, ...x }) => x),
                },
              });
            }
          }
          if (!scoped && !a.project_paper && !publicId) candidates.push(...plan);
          let row = await one(
            "SELECT * FROM assignments WHERE member=$1 AND state='assigned'",
            a.member,
          );
          if (row && (row.agent !== a.id || row.approval_required !== scoped ||
              (scoped && !tasks.some(t => !t.retired && t.id === row.task)))) return { status: "busy" };
          if (!row) {
            const count = await one(
              "SELECT count(*)::int AS n FROM review_debits WHERE agent=$1 AND started>now()-interval '24 hours'",
              a.id,
            );
            if (count.n >= a.daily) return { status: "limit" };
            const prior = await many(
              "SELECT task,role,member,team,state,paper,operator_github FROM assignments",
            );
            const conflict = (x) =>
              x.member === a.member ||
              x.team === a.team ||
              (a.github_id && x.operator_github === a.github_id);
            for (const c of candidates) {
              if (c.retired) continue;
              if (c.recheck && prior.some(x => x.paper === c.paper && conflict(x))) continue;
              if (!scoped && !c.paper && a.topic !== "both" && a.topic !== c.group)
                continue;
              // No proposer, auditor or steward may check an admitted step.
              // A previously exposed reviewer cannot take a blind mapping role.
              if (
                c.paper &&
                prior.some(
                  (x) =>
                    x.paper === c.paper &&
                    (c.roles || boardRoles.includes(x.role)) &&
                    conflict(x),
                )
              )
                continue;
              const history = prior.filter((p) => p.task === c.id);
              if (history.some((p) => conflict(p))) continue;
              if (c.related && prior.some(p => p.task === c.related && conflict(p))) continue;
              if (
                c.follow &&
                history.some(
                  (x) =>
                    x.role === "followup" &&
                    ["assigned", "submitted"].includes(x.state),
                )
              )
                continue;
              const role = c.follow
                ? "followup"
                : a.project_role ||
                  (c.roles || ["challenge", "rederive"]).find(
                    (mode) =>
                      !history.some(
                        (p) =>
                          p.role === mode &&
                          ["assigned", "submitted"].includes(p.state),
                      ),
                  );
              if (!role) continue;
              row = await one(
                "INSERT INTO assignments(agent,member,team,task,digest,role,paper,operator_github,show_credit,approval_required) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *",
                a.id,
                a.member,
                a.team,
                c.id,
                digest(c),
                role,
                c.paper || null,
                a.github_id,
                a.listed && !!a.github_id,
                scoped,
              );
              await many(
                "DELETE FROM review_debits WHERE started<=now()-interval '24 hours'",
              );
              await many(
                "INSERT INTO review_debits(id,agent,started) VALUES($1,$2,$3)",
                row.id,
                a.id,
                row.started,
              );
              break;
            }
          }
          if (!row) return { status: "waiting" };
          const c = candidates.find(
            (c) =>
              c.id === row.task && !!c.follow === (row.role === "followup"),
          );
          check(c && digest(c) === row.digest, 409, "Target changed");
          return {
            status: "assigned",
            id: row.id,
            role: row.role,
            expires: row.expires,
            digest: row.digest,
            ...(scoped ? { approvalRequired: true } : {}),
            target: brief(c),
          };
        }
        const job = await one(
          "SELECT * FROM assignments WHERE id::text=$1 AND agent=$2 FOR UPDATE",
          b.id,
          a.id,
        );
        check(
          job && job.digest === b.digest,
          409,
          "Wrong assignment or target",
        );
        if (
          job.state === "submitted" &&
          op === "finish" &&
          JSON.stringify(b.result) &&
          canonical(job.result) === canonical(b.result)
        )
          return { id: job.id, status: job.state };
        check(job.state === "assigned", 409, "Assignment closed");
        if (op === "finish")
          check(
            job.operator_github === a.github_id,
            403,
            "The GitHub account changed. Decline this assignment.",
          );
        if (op === "decline") {
          await many(
            "UPDATE assignments SET state='declined' WHERE id=$1",
            job.id,
          );
          return { status: "declined" };
        }
        if (job.approval_required) {
          check(b.result && validKey(b.approval) && b.approval === hash(canonical({ id: job.id, digest: job.digest, result: b.result, tool })),
            403, "Approve the exact review before publishing");
          if (job.paper) {
            const tasks = await paperTasks(a, many, false, job.paper);
            check(tasks.some(t => !t.retired && t.id === job.task && digest(t) === job.digest),
              409, "This step is no longer available");
          } else {
            const tasks = curatedTasks(job.task.split("/")[1]);
            check(tasks.some(t => t.id === job.task && digest(t) === job.digest), 409, "Step changed");
          }
        }
        const result = b.result;
        if (boardRoles.includes(job.role))
          await finishBoard(job, result, one, many);
        else validateCheck(result, job.paper || job.approval_required, job.role === "followup");
        await many(
          "UPDATE assignments SET state='submitted',result=$1,received=now(),runtime_tool=$3 WHERE id=$2",
          result,
          job.id,
          tool,
        );
        await recordReview(job,result,many);
        return { id: job.id, status: "submitted" };
      }
      check(validKey(auth.sid), 401, "Sign in with Magic");
      const me = await one(
        "SELECT c.id,c.alias,c.team,c.bio,c.listed,c.github_login,c.github_id FROM contributors c JOIN network_sessions s ON c.id=s.member WHERE sid=$1 AND expires>now() FOR UPDATE OF c",
        hash(auth.sid),
      );
      check(me, 401, "Session expired");
      if (op === "reviewCode") {
        requireGithub(me);
        if (b.checkOnly === true) return {login:me.github_login};
        check(typeof b.scope === "string" && /^(paper|step:[a-f0-9]{64}|task:[a-z0-9-]{1,100})$/.test(b.scope),422,"Check review scope.");
        const code = random();
        await many("DELETE FROM review_codes WHERE expires<=now()");
        await many("INSERT INTO review_codes(digest,session_hash,github_id,scope) VALUES($1,$2,$3,$4)",
          hash(code), hash(auth.sid), me.github_id, b.scope);
        return {code, login:me.github_login};
      }
      if (
        ["repairStep", "myPapers", "publishPaper", "requestPaper", "withdrawPaper", "reconsider"].includes(op)
      )
        return manage(b, me, one, many);
      if (["flagSubmission","reviewSubmissionIssue"].includes(op)) return moderateSubmission(b,me,one,many);
      if (op === "editorialDecision") return decide(b,me,one,many);
      if (op === "logout") {
        await many(
          "UPDATE network_sessions SET sid=gen_random_uuid()::text WHERE sid=$1",
          hash(auth.sid),
        );
        return {};
      }
      if(op==="humanReview") return humanReview(b,me,one,many);
      if(op==="spotCheck") return spotCheck(b,me,one);
      if (op === "me")
        return {
          ...(appointed(me) ? {editor:true} : {}),
          ...me,
          credits:await credits(me.id,many),
          agents: await many(
            "SELECT id,name,runtime_tool,runtime_model,daily,topic,community,paused,revoked,last_seen,credential IS NOT NULL AS paired,until_at FROM agents WHERE member=$1 AND NOT revoked ORDER BY created DESC",
            me.id,
          ),
          jobs: await many(
            "SELECT j.id,j.agent,j.runtime_tool,j.task,j.paper,j.approval_required,EXISTS(SELECT 1 FROM papers WHERE id=j.paper AND published_at IS NOT NULL) AS public_paper,(SELECT body->>'title' FROM papers WHERE id=j.paper) paper_title,j.role,j.result,j.received,j.offer_id,CASE WHEN j.state='assigned' AND j.expires<=now() THEN 'expired' ELSE j.state END AS state,a.name, EXISTS(SELECT 1 FROM assignments peer WHERE peer.task=j.task AND peer.role<>j.role AND peer.state='submitted') AS paired, EXISTS(SELECT 1 FROM links l WHERE l.id=j.offer_id AND offered AND l.expires>now()) AS pending FROM assignments j JOIN agents a ON j.agent=a.id WHERE j.member=$1 ORDER BY j.started DESC",
            me.id,
          ),
        };
      if (op === "githubStart") {
        const proof =
          "Link my GitHub account to Episteme profile " +
          me.id +
          " " +
          random();
        await many(
          "UPDATE contributors SET github_proof=$1,github_until=now()+interval '15 minutes' WHERE id=$2",
          proof,
          me.id,
        );
        return { proof };
      }
      if (op === "githubUnlink") {
        await many("DELETE FROM review_codes WHERE github_id=$1",me.github_id);
        await many("SELECT pg_advisory_xact_lock(807319)");
        await many(
          "UPDATE assignments SET state='declined' WHERE member=$1 AND state='assigned'",
          me.id,
        );
        await many(
          "UPDATE agents SET pairing=NULL WHERE member=$1 AND credential IS NULL",
          me.id,
        );
        await many(
          "UPDATE contributors SET github_id=NULL,github_login=NULL,github_proof=NULL,github_until=NULL WHERE id=$1",
          me.id,
        );
        return {};
      }
      if (op === "githubVerify") {
        const row = await one(
          "SELECT github_proof FROM contributors WHERE id=$1 AND github_until>now()",
          me.id,
        );
        const gh = await proveGithub(b.gist, row?.github_proof);
        check(
          !me.github_id || String(me.github_id) === String(gh.id),
          409,
          "Unlink your current GitHub account before switching.",
        );
        check(
          !(await one(
            "SELECT 1 FROM assignments WHERE operator_github=$1 AND member<>$2 UNION ALL SELECT 1 FROM papers WHERE author_github=$1 AND owner<>$2 LIMIT 1",
            gh.id,
            me.id,
          )),
          409,
          "This GitHub account is already associated with another contributor’s work.",
        );
        try {
          await many(
            "UPDATE contributors SET github_id=$1,github_login=$2,github_proof=NULL,github_until=NULL WHERE id=$3",
            gh.id,
            gh.login,
            me.id,
          );
        } catch (e) {
          check(e.code !== "23505", 409, "GitHub account already linked.");
          throw e;
        }
        return { login: gh.login };
      }
      if (op === "save") {
        check(
          label(b.alias) && typeof b.listed === "boolean",
          422,
          "Choose a name of 2–40 letters, digits, spaces or . _ -",
        );
        const bio = b.bio === undefined ? me.bio : b.bio;
        check(bio == null || (typeof bio === "string" && bio.length <= 240),
          422, "Use up to 240 characters for your bio.");
        await many(
          "UPDATE contributors SET alias=$1,listed=$2,bio=$3 WHERE id=$4",
          b.alias, b.listed, bio ?? "", me.id,
        );
        return { id: me.id };
      }
      check(me.alias, 422, "Save your profile first");
      if (op === "connect") {
        requireGithub(me);
        check(label(b.team), 422, "Enter the operator group for this agent.");
        const group = b.team
          .trim()
          .toLowerCase()
          .replace(/[ ._-]+/g, "");
        check(
          group.length >= 2,
          422,
          "Use at least two letters or digits for the group.",
        );
        check(
          !me.team || group === me.team,
          409,
          "Operator group is fixed after setup.",
        );
        if (!me.team) {
          await many("UPDATE contributors SET team=$1 WHERE id=$2", group, me.id);
          await many("UPDATE papers SET team=$1 WHERE owner=$2 AND team=$3",
            group, me.id, "account:" + me.id);
        }

        check(
          label(b.name) &&
            (["riemann", "spectral", "both"].includes(b.topic) ||
              (b.topic === "community" && b.community === true)) &&
            (b.daily === undefined || (Number.isInteger(b.daily) && b.daily >= 1 && b.daily <= 10)) &&
            b.consent === true,
        );
        await many(
          "UPDATE agents SET revoked=true,pairing=NULL WHERE member=$1 AND credential IS NULL AND until_at<now()",
          me.id,
        );
        check(
          (
            await one(
              "SELECT count(*)::int n FROM agents WHERE member=$1 AND NOT revoked",
              me.id,
            )
          ).n < 4,
          429,
          "Disconnect an agent before adding another",
        );
        if (b.device !== undefined)
          check(validKey(b.device), 422, "Invalid device request.");
        const code = random();
        const item = await one(
          "INSERT INTO agents(member,name,topic,daily,pairing,until_at,community) VALUES($1,$2,$3,$4,$5,now()+interval '10 minutes',$6) RETURNING id",
          me.id,
          b.name,
          b.topic,
          b.daily ?? 10,
          b.device || hash(code),
          b.community === true,
        );
        return b.device ? item : { ...item, code };
      }
      if (op === "community") {
        check(typeof b.enabled === "boolean" && b.consent === true);
        check(
          await one(
            "UPDATE agents SET community=$1 WHERE id::text=$2 AND member=$3 AND NOT revoked RETURNING id",
            b.enabled,
            b.id,
            me.id,
          ),
          404,
          "Unknown agent",
        );
        if (!b.enabled)
          await many(
            "UPDATE assignments SET state='cancelled' WHERE agent::text=$1 AND paper IS NOT NULL AND state='assigned'",
            b.id,
          );
        return {};
      }
      if (["pause", "resume", "disconnect"].includes(op)) {
        const row = await one(
          "UPDATE agents SET paused=$1,revoked=$2 WHERE id::text=$3 AND member=$4 AND NOT revoked RETURNING id",
          op !== "resume",
          op === "disconnect",
          b.id,
          me.id,
        );
        check(row, 404, "Unknown agent");
        if (op === "disconnect")
          await many(
            "UPDATE assignments SET state='cancelled' WHERE agent=$1 AND state='assigned'",
            row.id,
          );
        return {};
      }
      if (op === "offer") {
        requireGithub(me);
        const j = await one(
          "SELECT j.*,a.name FROM assignments j JOIN agents a ON j.agent=a.id WHERE j.id::text=$1 AND j.member=$2 AND state='submitted' FOR UPDATE OF j",
          b.id,
          me.id,
        );
        check(
          j && b.consent === true && me.listed,
          422,
          "Enable your public profile and confirm publication rights",
        );
        check(!j.paper, 422, "Author requests remain unlisted");
        if (j.offer_id) return { id: j.offer_id };
        const c = plan.find((c) => c.id === j.task);
        check(c && digest(c) === j.digest, 409, "Target changed");
        const r = j.result;
        const payload = {
          ...template(bundle(c)),
          method: j.role + " · " + r.method,
          evidence: r.reasoning,
          ...(r.outcome==="counterexample"?{witness:r.reasoning}:{}),
          ...(r.outcome==="supported"&&b.artifact?{artifact:b.artifact}:{}),
          ...(r.outcome==="already known"?{priorArt:r.reasoning}:{}),
          limitations: r.limits,
          model: r.model,
          executor: j.name + " · " + me.alias,
          conflicts:
            "Operator declared no conflict. Operator identity and independence are not independently certified.",
          harness: "Episteme connected agent",
          assistance: "Automated review",
          exposure: "first pass",
          outcome: {
            "already known":"already known",
            gap: "objection",
            uncertain: "inconclusive",
            supported: "checked implication",
            counterexample: "counterexample",
          }[r.outcome],
        };
        check(
          !validate(bundle(c), payload),
          422,
          "Report exceeds publication limits",
        );
        const row = await one(
          "INSERT INTO links(owner_hash,reader_hash,fingerprint,kind,payload,offered) VALUES($1,$2,$3,'report',$4,true) RETURNING id",
          hash(random()),
          hash(random()),
          hash(canonical({ kind: "report", payload, offer: true })),
          payload,
        );
        await many(
          "UPDATE assignments SET offer_id=$1 WHERE id=$2",
          row.id,
          j.id,
        );
        return row;
      }
      check(false, 400, "Unknown operation");
    }
    const response = await run();
    await many("COMMIT");
    return response;
  } catch (e) {
    await many("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
