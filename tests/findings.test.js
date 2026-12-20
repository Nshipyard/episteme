import { test } from "node:test";
import assert from "node:assert/strict";
import { finding, tally } from "../public/findings.js";
test("A returned report alone cannot support a step", () => {
  assert.equal(finding([]), "open");
  for (const kind of [
    "explanation",
    "alternative argument",
    "reproduction",
    "uploaded",
    "unrecognized",
  ])
    assert.equal(finding([kind]), "comment");
  assert.equal(finding(["checked implication"]), "supported");
  assert.equal(finding(["missing assumption"]), "gap");
});
test("Count one result per step and surface contrary evidence in either order", () => {
  const cases = ["counterexample", "gap", "uncertain", "supported"];
  for (const k of cases)
    for (const values of [
      [k, "supported"],
      ["supported", k],
    ])
      assert.equal(finding(values), k);
  const html = tally([
    finding(["supported", "supported"]),
    finding(["gap", "counterexample"]),
    finding([]),
  ]);
  assert.match(html, /1 step · AI found no issue/);
  assert.match(html, /1 counterexample/);
  assert.match(html, /1 awaiting review/);
});

import { combinePaper, recommendReview, summarize } from "../public/paper-review.js";

test("Recommend the most urgent available step without reordering the paper", () => {
  const step = (i, ...outcomes) => ({
    i, ...summarize({ checks: [], recorded: outcomes.map(outcome => ({result: {outcome}})) }),
  });
  const available = [step(0, "supported"), step(1), step(2)];
  assert.equal(recommendReview(available).step.i, 1);
  assert.deepEqual(available.map(s => s.i), [0, 1, 2]);
  const pending = { i: 1, ...summarize({ checks: [], inProgress: 1 }) };
  assert.equal(pending.communityCount, 0);
  assert.equal(pending.occupiedSlots, 1);
  assert.equal(recommendReview([pending, available[2]]).step.i, 2);
  assert.match(recommendReview([pending]).reason, /underway/);
  available.push(step(3, "uncertain"), step(4, "gap"), step(5, "supported", "gap"));
  assert.equal(recommendReview(available).step.i, 5);
  assert.match(recommendReview(available).reason, /disagree/);
  available.push(step(6, "counterexample"));
  assert.equal(recommendReview(available).step.i, 6);
  assert.equal(recommendReview([]), undefined);
});
test("Combine only identical proof maps and keep disagreements visible without changing public records", () => {
  const step = { checks: [], recorded: [{ result: { outcome: "supported" } }] };
  const paper = { group: "demo", fingerprint: "original", steps: [step] };
  const live = {
    fingerprint: "original",
    steps: [{ checks: [{ result: { outcome: "counterexample" } }] }],
  };
  const revised = { ...live, fingerprint: "revised" };
  assert.equal(combinePaper(revised, paper), revised);
  const result = summarize(combinePaper(live, paper).steps[0]);
  assert.equal(result.result, "counterexample");
  assert.equal(result.mixed, true);
  assert.equal(summarize(step).result, "supported");
  assert.equal(
    summarize({ checks: [], project: [{ result: { outcome: "gap" } }] }).result,
    "gap",
  );
});

import { professorRequest } from "../public/paper-review.js";
test("Request one check with a direct link without promising manuscript credit", () => {
  const body = { title: "Paper", version: "v1" };
  const s = {
    location: "Lemma 4\npart 3",
    question: "Does equality hold?",
    mixed: true,
  };
  const url = "https://example.org/research/#reader/step-4";
  const email = professorRequest(body, s, url, true);
  assert.equal(email.split(url).length, 2);
  assert.match(email.split("\n")[0], /Paper.*v1.*Lemma 4 part 3/);
  assert.match(email, /Does equality hold\?/);
  assert.match(email, /different verdicts/);
  assert.match(email, /keep it private/);
  assert.doesNotMatch(email, /credit|acknowledg/i);
  assert.doesNotMatch(professorRequest(body, s, url, false), /unlisted/);
  assert.doesNotMatch(
    professorRequest(body, undefined, url, true),
    /undefined/,
  );
});

test("Separate findings from the two community review slots", () => {
  const report = { result: { outcome: "supported" } };
  const step = { checks: [report, { result: null }], followup: report, project: [report] };
  assert.equal(summarize(step).communityCount, 1);
  assert.equal(summarize({ ...step, checks: [] }).communityCount, 0);
  assert.equal(summarize({ checks: [{ result: null }] }).result, "open");
  assert.equal(summarize({ ...step, checks: [report, report] }).communityCount, 2);
});

test("Professor email keeps the source name and omits the commit and reply instructions", () => {
  const email = professorRequest(
    { title: "Paper", version: "OpenAI Math · 0a7d702ba75d" },
    { location: "Lemma 4", question: "Do both bounds agree?" },
    "https://example.org/research/#step-2",
    false,
  );
  assert.match(email, /“Paper” \(OpenAI Math\)/);
  assert.match(email, /whether this step follows as written/);
  assert.doesNotMatch(email, /0a7d702ba75d|The link opens|No sign-in|reply by email/i);
});

import { passageSource } from "../public/paper-review.js";
test("Link only explicit PDF page indices and preserve existing source anchors", () => {
  const body = { url: "https://arxiv.org/pdf/0908.2324v3" };
  const step = { location: "PDF page 3" };
  assert.equal(passageSource(body, step).src, body.url + "#page=3");
  assert.equal(passageSource(body, { location: "p. 3" }).src, body.url);
  const source = body.url + "#theorem";
  assert.equal(passageSource(body, { ...step, source }).src, source);
});

import {claims,bundle} from "../data/claims.js";
import {template,validate} from "../public/protocol.js";
test("Prior publication requires a dated citation and preserves the pin",()=>{
  const b=bundle(claims[0]);
  const report={...template(b),outcome:"already known",evidence:"earlier result",limitations:"one step",method:"citation check"};
  assert.match(validate(b,report),/dated citation/);
  report.priorArt="Smith (2020), Theorem 1";
  assert.equal(validate(b,report),"");
  assert.equal(finding([report.outcome]),"known");
  assert.ok(validate(b,{...report,manifest:"changed"}));
});

test("New reports preserve historical readings but require finding-specific evidence",()=>{
  const b=bundle(claims[0]);
  const report={...template(b),method:"example",evidence:"inspection",limitations:"one step"};
  for(const outcome of ["counterexample","checked implication","reproduction"]){
    assert.ok(validate(b,{...report,outcome}));
    assert.equal(validate(b,{...report,outcome},true),"");
  }
  assert.ok(validate(b,{...report,priorArt:"searched, none found"}));
  assert.equal(validate(b,{...report,priorArt:"searched, none found\narXiv | exact search phrase"}),"");
});
