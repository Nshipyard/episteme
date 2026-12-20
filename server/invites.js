import {datedCitation} from "../public/protocol.js";
import { canonical, hash } from "./archive.js";
import { claims, bundle } from "../data/claims.js";
function guard(ok, status, message) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
export async function invite(one, row, mode, key) {
  guard(["challenge", "rederive"].includes(mode), 422, "Choose a review mode");
  const code = hash("invite/" + row.id + "/" + mode + "/" + key);
  const prior = await one(
    "SELECT id FROM review_invites WHERE access_hash=$1",
    hash(code),
  );
  if (prior) return { ...prior, code };
  guard(
    (
      await one(
        "SELECT count(*)::int n FROM review_invites WHERE parent=$1",
        row.id,
      )
    ).n < 12,
    429,
    "Room invitation limit reached",
  );
  const result = await one(
    "INSERT INTO review_invites(parent,access_hash,mode) VALUES($1,$2,$3) RETURNING id",
    row.id,
    hash(code),
    mode,
  );
  return { ...result, code };
}
export async function assessment(one, body, key) {
  const row = await one(
    "SELECT i.*, l.kind,l.payload,l.expires FROM review_invites i JOIN links l ON i.parent=l.id WHERE i.access_hash=$1 AND l.expires>now() FOR UPDATE OF i",
    hash(body.token),
  );
  guard(row, 404, "Invitation unavailable");
  // Never include the existing report, findings, discussion, or link capability.
  let target = row.payload;
  if (row.kind === "report") {
    const c = claims.find((x) => x.id === row.payload.task);
    guard(
      c && bundle(c).digest === row.payload.manifest,
      409,
      "Target changed",
    );
    const { question, statement, scope, context, url, source, sourceHash } = c;
    target = { question, statement, scope, context, url, source, sourceHash };
  }
  const digest = hash(canonical(target));
  if (body.op === "brief") {
    guard(!row.result, 410, "Invitation already used");
    return { id: row.id, mode: row.mode, expires: row.expires, digest, target };
  }
  const r = body.result;
  const fields = [
    "model",
    "method",
    "reasoning",
    "limits",
    "exposure",
    "relationship",
    "outcome",
  ];
  guard(
    body.consent === true &&
      body.digest === digest &&
      r &&
      Object.keys(r).length === fields.length &&
      fields.every(
        (k) =>
          typeof r[k] === "string" &&
          r[k].trim() &&
          r[k].length <= (k === "reasoning" ? 6000 : 1000),
      ) &&
      ["fresh", "prior", "unknown"].includes(r.exposure) &&
      (r.outcome!=="already known"||datedCitation(r.reasoning)) && ["already known","gap", "counterexample", "supported", "uncertain"].includes(r.outcome),
    422,
    "Check consent, target digest and result fields",
  );
  if (row.result) {
    guard(
      row.nonce === hash(key) && canonical(row.result) === canonical(r),
      409,
      "Invitation already used",
    );
    return { id: row.id, received: row.received, digest };
  }
  const saved = await one(
    "UPDATE review_invites SET nonce=$1,result=$2,received=now() WHERE id=$3 RETURNING id,received",
    hash(key),
    r,
    row.id,
  );
  return { ...saved, digest };
}
