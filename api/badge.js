import pg from "pg";
import { serveBadge } from "../server/badges.js";
const db = process.env.DATABASE_URL
  ? new pg.Pool({
      connectionString: process.env.DATABASE_URL.replace(
        "sslmode=require",
        "sslmode=verify-full",
      ),
      max: 2,
      connectionTimeoutMillis: 5000,
      statement_timeout: 5000,
    })
  : null;
export default function badge(req, res) {
  if (!["GET", "HEAD"].includes(req.method)) return res.status(405).end();
  return serveBadge(db, req.query.key, req.query.format === "json", res);
}
