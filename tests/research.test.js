import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import {
  schema,
  advance,
  grid,
  powerful,
  research,
} from "../server/research.js";

test("powerful pairs include starts at either boundary", () => {
  assert.deepEqual(powerful(8, 288).pairs, [8, 288]);
  assert.deepEqual(powerful(9, 287).pairs, []);
  assert.deepEqual(
    powerful(1, 10000000).pairs,
    [8, 288, 675, 9800, 12167, 235224, 332928, 465124, 1825200],
  );
});
test("grid agrees with explicit displacement enumeration", () => {
  for (const d of [3, 4]) {
    let sums = [0];
    for (let i = 0; i < d; i++)
      sums = sums.flatMap((n) =>
        Array.from({ length: 6 }, (_, k) => n + k * k),
      );
    const set = new Set(sums);
    const result = grid(6, d);
    assert.equal(result.count, set.size - 1);
    assert.deepEqual(
      result.gaps,
      Array.from({ length: d * 25 }, (_, i) => i + 1)
        .filter((i) => !set.has(i))
        .slice(0, 8),
    );
  }
});
test("unsigned cron cannot compute", async () => {
  await research(
    null,
    { method: "GET", headers: {} },
    {
      writeHead(status) {
        assert.equal(status, 401);
      },
      end() {},
    },
    true,
  );
});
test(
  "concurrent scheduled calls save one batch, manual runs advance",
  { skip: !process.env.TEST_DATABASE_URL },
  async () => {
    const name = "research_" + crypto.randomUUID().replaceAll("-", "");
    const pool = new pg.Pool({
      connectionString: process.env.TEST_DATABASE_URL,
      options: "-c search_path=" + name,
    });
    try {
      await pool.query("CREATE SCHEMA " + name);
      await pool.query(schema);
      assert.deepEqual(
        (await Promise.all([advance(pool, true), advance(pool, true)])).sort(),
        [1, null],
      );
      assert.equal(await advance(pool), 2);
      const { rows } = await pool.query(
        "SELECT results FROM research_runs ORDER BY batch",
      );
      assert.equal(rows[0].results[0].hi + 1, rows[1].results[0].lo);
    } finally {
      await pool.query("DROP SCHEMA " + name + " CASCADE");
      await pool.end();
    }
  },
);
