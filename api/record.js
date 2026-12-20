import missing from "./404.js";
import pg from "pg";
import { publicRecord } from "../server/public-record.js";
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL?.replace(
    "sslmode=require",
    "sslmode=verify-full",
  ),
  max: 2,
  connectionTimeoutMillis: 8000,
});
export default async function handler(req, res) {
  if (!(await publicRecord(pool, req.query.id, req.query.image === "1", res)))
    return missing(req, res);
}
