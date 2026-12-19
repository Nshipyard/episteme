// Explicitly invoked local pilot. No account, credential or live moderation writes.
import pg from "pg";
import fs from "node:fs";
import { randomBytes } from "node:crypto";
import { network } from "../server/network.js";
import { assess } from "../public/connector.mjs";
if (!process.env.OPENROUTER_API_KEY || !process.env.TEST_DATABASE_URL)
  throw Error("Provide disposable database and model credentials");
const schema = "trial_" + randomBytes(10).toString("hex");
const db = new pg.Pool({
  connectionString: process.env.TEST_DATABASE_URL,
  options: "-c search_path=" + schema,
});
fs.mkdirSync(".private", { recursive: true, mode: 0o700 });
const rows = [];
const saved = fs.existsSync(".private/trial.json")
  ? JSON.parse(fs.readFileSync(".private/trial.json", "utf8"))
  : [];
try {
  await db.query("CREATE SCHEMA " + schema);
  for (const f of ["links", "network"])
    await db.query(fs.readFileSync("server/" + f + ".sql", "utf8"));
  for (const group of ["Cobalt", "Jade"]) {
    const a = await network(
      db,
      { op: "signup", alias: group },
      { issuer: group, proof: group },
    );
    await network(
      db,
      { op: "save", alias: group, team: group, listed: false },
      a,
    );
    const { code } = await network(
      db,
      {
        op: "connect",
        consent: true,
        topic: "both",
        team: group,
        daily: 2,
        name: group,
      },
      a,
    );
    const { token } = await network(db, { op: "pair", code });
    for (let i = 0; i < 2; i++) {
      const job = await network(db, { op: "next", once: true }, { token });
      console.log(group, job.target.id, job.role);
      const result =
        saved.find((x) => x.digest === job.digest && x.role === job.role)
          ?.result || (await assess(job, process.env.OPENROUTER_API_KEY));
      const receipt = await network(
        db,
        { op: "finish", id: job.id, digest: job.digest, result },
        { token },
      );
      rows.push({
        group,
        id: job.target.id,
        role: job.role,
        digest: job.digest,
        result,
        receipt,
      });
      fs.writeFileSync(".private/trial.json", JSON.stringify(rows, null, 2));
    }
  }
} finally {
  await db.query("DROP SCHEMA " + schema + " CASCADE");
  await db.end();
}
