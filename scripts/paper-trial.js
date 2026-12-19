import pg from "pg";
import fs from "node:fs";
import { randomBytes } from "node:crypto";
import { network } from "../server/network.js";
import { assess } from "../public/connector.mjs";
import { briefs } from "../data/briefs.js";
import { hash, canonical } from "../server/archive.js";
import assert from "node:assert/strict";
if (!process.env.OPENROUTER_API_KEY || !process.env.TEST_DATABASE_URL)
  throw Error("Provide disposable database and model credentials");
const schema = "paper_" + randomBytes(10).toString("hex");
const db = new pg.Pool({
  connectionString: process.env.TEST_DATABASE_URL,
  options: "-c search_path=" + schema,
});
const run = (op, auth = {}, args = {}) => network(db, { op, once: op === "next", ...args }, auth);
const account = (alias) =>
  run("signup", { issuer: alias, proof: alias }, { alias });
const file = ".private/paper-checks.json";
const results = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
try {
  await db.query("CREATE SCHEMA " + schema);
  for (const f of ["links", "network"])
    await db.query(fs.readFileSync("server/" + f + ".sql", "utf8"));
  const owner = await account("Author");
  for (const [key, body] of Object.entries(briefs)) {
    const { url } = await run(
      "stagePaper",
      { ip: "local" },
      { body, consent: true },
    );
    const { reader } = await run("requestPaper", owner, {
      body,
      token: url.split("#")[1],
      team: "Author",
      consent: true,
    });
    const jobs = [];
    for (const name of ["Cobalt", "Jade"]) {
      const op = await account(name + key);
      const { code } = await run("connect", op, {
        name,
        team: name,
        daily: 1,
        community: true,
        topic: "both",
        consent: true,
      });
      const { token } = await run("pair", {}, { code });
      const task = await run("next", { token });
      assert.equal(task.target.question, body.steps[0].question);
      jobs.push({ task, token, name });
    }
    await Promise.all(
      jobs.map(async ({ task, token, name }) => {
        const pin = hash(canonical(body));
        const cached = results[key]?.[name];
        const result =
          cached?.pin === pin
            ? cached.result
            : await assess(task, process.env.OPENROUTER_API_KEY);
        const status = await run(
          "finish",
          { token },
          { id: task.id, digest: task.digest, result },
        );
        results[key] ??= {};
        results[key][name] = { pin, role: task.role, result };
        fs.mkdirSync(".private", { recursive: true });
        fs.writeFileSync(file, JSON.stringify(results, null, 2));
        console.log(key, name, task.role, status.status);
      }),
    );
    const r = await run("readPaper", {}, { token: reader });
    assert.equal(r.steps[0].checks.length, 2);
    await run("withdrawPaper", owner, {
      id: (await run("myPapers", owner)).papers[0].id,
    });
  }
} finally {
  await db.query("DROP SCHEMA " + schema + " CASCADE");
  await db.end();
}
