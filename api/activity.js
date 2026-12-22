import pg from "pg";
import { research } from "../server/research.js";
export const db = process.env.DATABASE_URL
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
export default function activity(req, res) {
  return research(db, req, res);
}
