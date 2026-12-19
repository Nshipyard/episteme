// Operator-only, bounded first pass. Never issue a browser session or occupy community slots.
import pg from "pg";
import { randomBytes } from "node:crypto";
import { manage } from "../server/papers.js";
import { hash } from "../server/archive.js";
import { briefs } from "../data/briefs.js";
import { network } from "../server/network.js";
import { assess } from "../public/connector.mjs";
import fs from "node:fs";
const key = process.argv[2],
  body = briefs[key];
if (
  !Object.hasOwn(briefs, key) ||
  !process.env.DATABASE_URL ||
  !process.env.OPENROUTER_API_KEY
)
  throw Error(
    "Specify a curated public paper and configure the database and local model key",
  );
const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL.replace(
    "sslmode=require",
    "sslmode=verify-full",
  ),
});
const random = () => randomBytes(32).toString("hex");
const provision = async () => {
  const client = await db.connect();
  const many = async (sql, ...params) => (await client.query(sql, params)).rows;
  const one = async (...args) => (await many(...args))[0];
  try {
    await many("BEGIN");
    await many("SELECT pg_advisory_xact_lock(807319)");
    const operator = await one(
      "INSERT INTO contributors(identity_hash,alias,team) VALUES($1,'Episteme project','nshipyard') ON CONFLICT(identity_hash) DO UPDATE SET alias=excluded.alias RETURNING id,team",
      "service:episteme",
    );
    const paper = await manage(
      { op: "requestPaper", team: operator.team, consent: true, body },
      operator,
      one,
      many,
    );
    const connections = [];
    for (const [name, role] of [
      ["Cobalt", "challenge"],
      ["Jade", "rederive"],
    ]) {
      const code = random();
      await many(
        "UPDATE agents SET revoked=true,credential=NULL,pairing=NULL WHERE project_paper=$1 AND project_role=$2",
        paper.id,
        role,
      );
      const agent = await one(
        "INSERT INTO agents(member,name,topic,daily,pairing,until_at,project_paper,project_role) VALUES($1,$2,'both',$3,$4,now()+interval '10 minutes',$5,$6) RETURNING id",
        operator.id,
        name,
        body.steps.length,
        hash(code),
        paper.id,
        role,
      );
      connections.push({ ...agent, code, name, role });
    }
    await many("COMMIT");
    return { paper, connections };
  } catch (e) {
    await many("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
};
const run = (op, auth, params = {}) => network(db, { op, once: op === "next", ...params }, auth);
try {
  const { paper, connections } = await provision();
  fs.mkdirSync(".private", { recursive: true });
  fs.writeFileSync(
    ".private/" + key + "-project.url",
    "https://episteme.nshipyard.com/research/" + key + "/#" + paper.reader,
    { mode: 0o600 },
  );
  try {
    for (const c of connections) {
      const auth = await run("pair", {}, { code: c.code });
      for (let i = 0; i < body.steps.length; i++) {
        const job = await run("next", auth);
        if (job.status === "waiting" || job.status === "limit") break;
        if (job.role !== c.role || job.target?.url !== body.url)
          throw Error("Unexpected assignment");
        const pin = { id: job.id, digest: job.digest };
        try {
          const result = await assess(job, process.env.OPENROUTER_API_KEY);
          await run("finish", auth, { ...pin, result });
          console.log(c.name, job.target.location, result.outcome);
        } catch (e) {
          await run("decline", auth, pin);
          throw e;
        }
      }
    }
  } finally {
    await db.query(
      "UPDATE agents SET revoked=true,pairing=NULL,credential=NULL WHERE id=ANY($1::uuid[])",
      [connections.map((c) => c.id)],
    );
  }
  const report = await run("readPaper", {}, { token: paper.reader });
  console.log(
    "Checks per step",
    report.steps.map((s) => s.project.length),
  );
} finally {
  await db.end();
}
