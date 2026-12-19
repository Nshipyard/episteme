// Local subprocess for erdos-flow.py. No HTTP listener, Magic or external accounts.
import { network } from "../server/network.js";
import pg from "pg";
import fs from "node:fs";
import readline from "node:readline";
import assert from "node:assert/strict";
const database = process.argv[2];
assert.match(database, /^epi_flow_[a-f0-9]{32}$/);
const db = new pg.Pool({ database, host: "/tmp" });
for (const name of ["links", "network"])
  await db.query(fs.readFileSync("server/" + name + ".sql", "utf8"));
const users = new Map();
let github = 500;
async function call(name, data) {
  if (name === "Guest") return network(db, data, {});
  if (!users.has(name)) {
    const auth = await network(
      db,
      { op: "signup", alias: name },
      { issuer: name, proof: name },
    );
    const me = await network(db, { op: "me" }, auth);
    const team = (name === "Peer" ? "First" : name).toLowerCase();
    await db.query(
      "UPDATE contributors SET github_id=$1,github_login=alias,team=$2,listed=true,team_name=$3 WHERE id=$4",
      [github++, team, name + " Lab", me.id],
    );
    users.set(name, auth);
  }
  const auth = users.get(name);
  if (data.op === "simulateJob") {
    const { code } = await network(
      db,
      {
        op: "connect",
        team: name,
        name,
        daily: 5,
        topic: "community",
        community: true,
        consent: true,
      },
      auth,
    );
    const agent = await network(db, { op: "pair", code });
    const job = await network(
      db,
      {
        op: "next",
        once: true,
        coverage: true,
        acceptNotes: true,
        ...(data.publicId
          ? { publicId: data.publicId, publicConsent: true }
          : {}),
      },
      agent,
    );
    assert.equal(job.role, data.role);
    return network(
      db,
      { op: "finish", id: job.id, digest: job.digest, result: data.result },
      agent,
    );
  }
  return network(db, data, auth);
}
for await (const line of readline.createInterface({ input: process.stdin })) {
  const { name, data } = JSON.parse(line);
  try {
    console.log(JSON.stringify([200, await call(name, data)]));
  } catch (e) {
    if (!e.status) throw e;
    console.log(JSON.stringify([e.status, { error: e.message }]));
  }
}
await db.end();
