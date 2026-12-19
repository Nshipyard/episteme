import { invite, assessment } from "./invites.js";
import { hash, canonical } from "./archive.js";
import { claims, bundle, site } from "../data/claims.js";
import { validate } from "../public/protocol.js";
import { authorSchema } from "../scripts/author.js";
import Ajv from "ajv";
const packet = new Ajv().compile(authorSchema);
function requireIt(ok, status, message) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
const keyOK = (k) => typeof k === "string" && /^[a-f0-9]{64}$/.test(k);
export async function links(db, body, key, ip, sid) {
  requireIt(
    body && typeof body === "object" && !Array.isArray(body),
    400,
    "Expected an object",
  );
  requireIt(
    Buffer.byteLength(JSON.stringify(body)) <= 65536,
    413,
    "Limit the request to 64 KiB",
  );
  const { op, token, kind, payload, offer = false } = body;
  const read = op === "read";
  if (!read && op !== "brief")
    requireIt(keyOK(key), 400, "Provide a random 32-byte hex Idempotency-Key");
  const client = await db.connect();
  const one = async (sql, ...values) =>
    (await client.query(sql, values)).rows[0];
  try {
    await client.query("BEGIN");
    const act = async () => {
      if (op === "remove") {
        await one("SELECT pg_advisory_xact_lock(473902)");
        await one(
          "INSERT INTO retired_links SELECT owner_hash FROM links WHERE owner_hash=$1 ON CONFLICT DO NOTHING",
          hash(key),
        );
        const r = await one(
          "DELETE FROM links WHERE owner_hash=$1 returning id",
          hash(key),
        );
        return { removed: !!r };
      }
      if (op === "brief" || op === "assess") {
        requireIt(keyOK(token), 404, "Invalid invitation");
        return assessment(one, body, key);
      }
      if (read || op === "reply" || op === "invite") {
        requireIt(keyOK(token), 404, "Invalid link");
        const row = await one(
          "SELECT id,kind,payload,fingerprint,received,expires,offered FROM links WHERE reader_hash=$1 AND expires>now()" +
            (read ? "" : " FOR UPDATE"),
          hash(token),
        );
        requireIt(row, 404, "Link expired, removed or unavailable");
        if (op === "invite") {
          requireIt(body.consent === true, 422, "Confirm access to this step");
          return invite(one, row, body.mode, key);
        }
        if (read) {
          const replies = (
            await client.query(
              "SELECT id,message,received FROM link_replies WHERE parent=$1 ORDER BY received",
              [row.id],
            )
          ).rows;
          const checks = (
            await client.query(
              "SELECT id,mode,result,received FROM review_invites WHERE parent=$1 AND result IS NOT NULL ORDER BY received",
              [row.id],
            )
          ).rows;
          return { ...row, replies, checks };
        }
        requireIt(
          body.consent === true &&
            typeof body.message === "string" &&
            body.message.trim() &&
            body.message.length <= 3000,
          422,
          "Check reply and consent",
        );
        const prior = await one(
          "SELECT id,message,parent FROM link_replies WHERE nonce=$1",
          hash(key),
        );
        if (prior) {
          requireIt(
            prior.message === body.message && prior.parent === row.id,
            409,
            "Conflicting retry",
          );
          return { id: prior.id };
        }
        requireIt(
          (
            await one(
              "SELECT count(*)::int n FROM link_replies WHERE parent=$1",
              row.id,
            )
          ).n < 12,
          429,
          "Reply limit reached",
        );
        return await one(
          "INSERT INTO link_replies(parent,message,nonce) VALUES($1,$2,$3) RETURNING id",
          row.id,
          body.message,
          hash(key),
        );
      }
      requireIt(
        op === "create" && body.consent === true && typeof offer === "boolean",
        422,
        "Explicit link consent required",
      );
      if (kind === "packet") {
        requireIt(
          !offer &&
            packet(payload) &&
            ["argument", "step", "question", "assumptions", "conclusion"].every(
              (k) => payload[k].trim(),
            ),
          422,
          "Complete the author packet. Only reports can be offered publicly.",
        );
      } else {
        const c = claims.find((x) => x.id === payload?.task);
        requireIt(kind === "report" && c, 422, "Unknown task");
        const issue = validate(bundle(c), payload);
        requireIt(!issue, 422, issue);
      }
      const owner = hash(key),
        reader = hash("episteme/view/" + key),
        fingerprint = hash(canonical({ kind, payload, offer }));
      const result = (row) => ({
        id: row.id,
        received: row.received,
        expires: row.expires,
        fingerprint,
        status: offer ? "awaiting moderation" : "unlisted",
        url: site + "/review/#" + reader,
      });
      await one("SELECT pg_advisory_xact_lock(473902)");
      requireIt(
        !(await one("SELECT 1 FROM retired_links WHERE owner_hash=$1", owner)),
        410,
        "Link retired",
      );
      const existing = await one(
        "SELECT * FROM links WHERE owner_hash=$1",
        owner,
      );
      if (existing) {
        requireIt(
          existing.fingerprint === fingerprint,
          409,
          "Conflicting retry",
        );
        requireIt(existing.expires > Date.now(), 410, "Expired");
        return result(existing);
      }
      if (offer)
        requireIt(
          keyOK(sid) &&
            (await one(
              "SELECT 1 FROM network_sessions s JOIN contributors c ON c.id=s.member WHERE s.sid=$1 AND s.expires>now() AND c.github_id IS NOT NULL",
              hash(sid),
            )),
          403,
          "Sign in and link GitHub before offering a report publicly.",
        );
      await client.query(
        "INSERT INTO retired_links SELECT owner_hash FROM links WHERE expires<=now() ON CONFLICT DO NOTHING",
      );
      await client.query("DELETE FROM links WHERE expires<=now()");
      await client.query("DELETE FROM link_limits WHERE expires<=now()");
      for (const [name, limit] of [
        ["daily", 240],
        [hash(ip + new Date().toISOString().slice(0, 10)), 24],
      ]) {
        const r = await one(
          "INSERT INTO link_limits VALUES($1,1,now()+interval '24 hours') ON CONFLICT(bucket) DO UPDATE SET uses=link_limits.uses+1 RETURNING uses",
          name,
        );
        requireIt(
          r.uses <= limit,
          429,
          "Pilot intake is full. Save locally or try later.",
        );
      }
      if (offer)
        requireIt(
          (await one("SELECT count(*)::int n FROM links WHERE offered")).n < 24,
          429,
          "Moderation queue full",
        );
      return result(
        await one(
          "INSERT INTO links(owner_hash,reader_hash,fingerprint,kind,payload,offered) VALUES($1,$2,$3,$4,$5,$6) RETURNING *",
          owner,
          hash(reader),
          fingerprint,
          kind,
          payload,
          offer,
        ),
      );
    };
    const result = await act();
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
