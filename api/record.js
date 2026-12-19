import pg from "pg";
import fs from "node:fs";
import { renderRecord } from "../server/metadata.js";
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL?.replace(
    "sslmode=require",
    "sslmode=verify-full",
  ),
  max: 2,
  connectionTimeoutMillis: 8000,
});
export default async function handler(req, res) {
  const id = req.query.id;
  if (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id))
    return res.status(404).end();
  const { rows } = await pool.query(
    "SELECT body,delisted_at FROM papers WHERE id::text=$1 AND published_at IS NOT NULL AND expires>now()",
    [id],
  );
  if (!rows.length) return res.status(404).send("Public review unavailable");
  if (rows[0].delisted_at) res.setHeader("X-Robots-Tag","noindex");
  const template = fs.readFileSync("dist/public-reader.html", "utf8");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(
    renderRecord(
      template,
      rows[0].body,
      "https://episteme.nshipyard.com/research/p/" + id + "/",
    ),
  );
}
