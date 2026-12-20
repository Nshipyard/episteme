import { test } from "node:test";
import assert from "node:assert/strict";
import { stepId, stepIndex } from "../public/step-links.js";

test("displayed step numbers and old array indices resolve to the same argument", () => {
  for (const prefix of ["#", "#reader/", "#preview-example/"]) {
    for (const index of [0, 1, 2, 3, 9, 42]) {
      assert.equal(stepId(index), "proof-step-" + (index + 1));
      assert.equal(stepIndex(prefix + stepId(index)), index);
      assert.equal(stepIndex(prefix + "step-" + index), index);
    }
  }
});

test("unrelated and invalid fragments do not select a step", () => {
  for (const hash of ["", "#steps", "#overview", "#proof-step-0", "#step--1", "#reader/step-2/foo", "#proof-step-1.5"]) {
    assert.equal(stepIndex(hash), undefined);
  }
});
