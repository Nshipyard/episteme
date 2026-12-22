// Only public, deterministic computations. No access to author or review records.
import { timingSafeEqual } from "node:crypto";
export const schema = `CREATE TABLE IF NOT EXISTS research_runs (
  batch integer PRIMARY KEY CHECK (batch > 0),
  finished timestamptz NOT NULL DEFAULT clock_timestamp(),
  results jsonb NOT NULL
)`;
export function powerful(lo, hi) {
  // Every exponent >= 2 is even or 3 plus an even number.
  const values = new Set();
  for (let b = 1; b ** 3 <= hi + 2; b++) {
    const cube = b ** 3;
    for (let a = Math.ceil(Math.sqrt(lo / cube)); a * a * cube <= hi + 2; a++)
      values.add(a * a * cube);
  }
  const pairs = [...values]
    .filter((n) => n <= hi && values.has(n + 1))
    .sort((a, b) => a - b);
  return {
    kind: "powerful",
    lo,
    hi,
    pairs,
    triples: pairs.filter((n) => values.has(n + 2)),
  };
}
export function grid(m, d) {
  // Bit i is set iff squared distance i is attainable.
  let bits = 1n;
  for (let axis = 0; axis < d; axis++) {
    let next = 0n;
    for (let k = 0; k < m; k++) next |= bits << BigInt(k * k);
    bits = next;
  }
  const binary = bits.toString(2);
  const gaps = [];
  for (let i = 1; i < binary.length && gaps.length < 8; i++)
    if (binary[binary.length - 1 - i] === "0") gaps.push(i);
  return {
    kind: "distances",
    m,
    d,
    count: binary.replaceAll("0", "").length - 1,
    max: d * (m - 1) ** 2,
    gaps,
  };
}
export async function advance(db, scheduled = false) {
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(51207811)");
    await c.query(schema);
    if (
      scheduled &&
      (
        await c.query(
          "SELECT 1 FROM research_runs WHERE finished >= date_trunc('day',now(),'UTC') LIMIT 1",
        )
      ).rowCount
    ) {
      await c.query("COMMIT");
      return null;
    }
    const {
      rows: [{ batch }],
    } = await c.query(
      "SELECT coalesce(max(batch),0)+1 AS batch FROM research_runs",
    );
    // Bound CPU and integer ranges. Extend only after profiling larger grids.
    if (batch > 365) {
      await c.query("COMMIT");
      return null;
    }
    const start = (batch - 1) * 10000000 + 1,
      m = batch + 15;
    const results = [powerful(start, start + 9999999), grid(m, 3), grid(m, 4)];
    await c.query("INSERT INTO research_runs(batch,results) VALUES ($1,$2)", [
      batch,
      JSON.stringify(results),
    ]);
    await c.query("COMMIT");
    return batch;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
export async function research(db, req, res, run = false) {
  const send = (status, body) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(body));
  };
  if (req.method !== "GET") return send(405, {});
  if (run) {
    const secret = process.env.CRON_SECRET;
    const token = Buffer.from(req.headers.authorization || "");
    const expected = Buffer.from("Bearer " + secret);
    if (
      !secret ||
      token.length !== expected.length ||
      !timingSafeEqual(token, expected)
    )
      return send(401, {});
  }
  if (!db) return send(503, {});
  try {
    if (run) return send(200, { batch: await advance(db, true) });
    const { rows } = await db.query(
      "SELECT batch,finished,results FROM research_runs ORDER BY batch DESC LIMIT 10",
    );
    return send(200, rows);
  } catch (e) {
    console.error("Research queue unavailable", e.code);
    return send(503, {});
  }
}
