import test from "node:test";
import assert from "node:assert/strict";
import { witness, assess } from "../server/evidence.js";
test("a narrower theorem never certifies the original", () => {
  assert.equal(witness("real", -1), "false as stated");
  assert.equal(witness("nonnegative", -1), "outside domain");
  assert.equal(witness("real", 2), "no contradiction");
  assert.equal(witness("unsupported", 0), "unable to check");
  assert.equal(assess("a", "b", "pass"), "wrong target");
  assert.equal(assess("a", "a", "failure"), "check failed");
  assert.equal(assess("a", "a", "inconsistent"), "unable to check");
  assert.equal(assess("a", "a", "invalid"), "invalid argument");
  assert.equal(assess("a", "a", "unknown"), "unable to check");
});
