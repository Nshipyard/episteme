import pg from "pg";
import fs from "node:fs";
import { gates, launch, pairPin } from "../server/records.js";
import { canonical } from "../server/archive.js";
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
if (!process.env.DATABASE_URL)
  throw Error("Set DATABASE_URL for this operator command");
await db.connect();
try {
  await db.query("BEGIN");
  await db.query(fs.readFileSync("server/records.sql", "utf8"));
  if (["import", "revise"].includes(process.argv[2])) {
    await db.query(
      "LOCK TABLE problem_records, proof_records IN SHARE ROW EXCLUSIVE MODE",
    );
    for (const { problem, proof } of JSON.parse(
      fs.readFileSync(process.argv[3], "utf8"),
    )) {
      if (proof.problem !== problem.id || ![0, 1, 2, 3].includes(proof.slice))
        throw Error("Invalid problem link or slice");
      for (const r of [problem, proof]) {
        if (
          !r.authorGroup ||
          !r.fields ||
          !r.id ||
          Buffer.byteLength(canonical(r)) > 64000 ||
          Object.values(r.fields).some(
            (f) =>
              !f.source ||
              !f.date ||
              !("value" in f) ||
              !["unknown", "drafted", "verified", "not applicable"].includes(
                f.status,
              ) ||
              (["unknown", "not applicable"].includes(f.status) &&
                !f.reason?.trim()),
          )
        )
          throw Error("Invalid record");
      }
      if (process.argv[2] === "import") {
        await db.query(
          "INSERT INTO problem_records VALUES($1,$2) ON CONFLICT DO NOTHING",
          [problem.id, problem],
        );
        await db.query(
          "INSERT INTO proof_records VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
          [proof.id, proof.problem, proof],
        );
      }
      const {
        rows: [saved],
      } = await db.query(
        "SELECT p.record AS problem,r.record AS proof FROM proof_records r JOIN problem_records p ON p.id=r.problem WHERE r.id=$1",
        [proof.id],
      );
      if (!saved || saved.problem.id !== problem.id)
        throw Error("Revision needs an existing linked pair");
      for (const [kind, r] of Object.entries({ problem, proof })) {
        const old = saved[kind];
        if (canonical(old) === canonical(r)) continue;
        if (
          process.argv[2] !== "revise" ||
          r.revision !== (old.revision ?? 1) + 1 ||
          old.id !== r.id ||
          old.authorGroup !== r.authorGroup ||
          old.problem !== r.problem ||
          old.slice !== r.slice
        )
          throw Error(
            "Use revise with the next revision number and unchanged identity.",
          );
        const fixed =
          kind === "problem"
            ? ["A1", "A3", "B1", "B2", "B3", "B4"]
            : ["C1", "C2", "C4"];
        if (
          fixed.some(
            (k) =>
              (old.fields[k]?.value !== r.fields[k]?.value ||
                old.fields[k]?.source !== r.fields[k]?.source) &&
              old.fields[k]?.value != null,
          )
        )
          throw Error("A changed source pin requires a new record.");
        await db.query(
          "INSERT INTO record_history(kind,id,record) VALUES($1,$2,$3)",
          [kind, r.id, old],
        );
        await db.query(
          "UPDATE " + kind + "_records SET record=$1 WHERE id=$2",
          [r, r.id],
        );
      }
    }
  }
  const { rows } = await db.query(
    "SELECT p.record AS problem,r.record AS proof FROM proof_records r JOIN problem_records p ON p.id=r.problem ORDER BY r.id",
  );
  if (
    rows.some(({ proof }) => proof.slice === 3) &&
    !launch(
      rows,
      (
        await db.query(
          "SELECT proof,pin,human,checked::text AS date,pass FROM record_samples ORDER BY seq",
        )
      ).rows,
    ).launch &&
    process.argv[2] === "import"
  )
    throw Error("Slice 3 is closed until launch.");
  if (process.argv[2] === "sample") {
    const [, , , id, human, decision, pin] = process.argv;
    const pair = rows.find((r) => r.proof.id === id);
    if (
      !pair ||
      !human?.trim() ||
      !["pass", "fail"].includes(decision) ||
      pairPin(pair) !== pin ||
      gates(pair.problem, pair.proof).status !== "ready"
    )
      throw Error("Check the sample and current pin");
    await db.query(
      "INSERT INTO record_samples(proof,human,checked,pass,pin) VALUES($1,$2,current_date,$3,$4)",
      [id, human, decision === "pass", pin],
    );
  }
  const samples = await db.query(
    "SELECT proof,pin,human,checked::text AS date,pass FROM record_samples ORDER BY seq",
  );
  await db.query("COMMIT");
  console.log(
    JSON.stringify(
      {
        records: rows.map(({ problem, proof }) => ({
          id: proof.id,
          pin: pairPin({ problem, proof }),
          ...gates(problem, proof),
        })),
        ...launch(rows, samples.rows),
      },
      null,
      2,
    ),
  );
} finally {
  await db.end();
}
