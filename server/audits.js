import { strict as assert } from "node:assert";
import { hash } from "./archive.js";
import { fileLocation } from "../public/source-pin.js";

const text = (x) => typeof x === "string" && !!x.trim();
const digest = (x) => typeof x === "string" && /^[a-f0-9]{64}$/.test(x);
function link(s) {
  const url = new URL(s);
  assert(
    url.protocol === "https:" && !url.username && !url.password,
    "Expected an HTTPS evidence link",
  );
  return url;
}
function date(d) {
  assert(
    /^\d{4}-\d\d-\d\d$/.test(d) &&
      new Date(d).toISOString().slice(0, 10) === d &&
      Date.parse(d) <= Date.now(),
    "Invalid evidence date",
  );
}
export const paths = {
  davis: {
    statements: ["Matches", "Weaker", "Different", "Stronger"],
    outcomes: [
      "Fully holds",
      "Holds for a weaker statement",
      "Already known",
      "Has a gap",
      "Cannot decide",
    ],
  },
  left: {
    statements: ["Faithful", "Weaker", "Different", "Stronger"],
    outcomes: [
      "Faithful and new",
      "Faithful but already known",
      "Proves a weaker statement",
      "Proves a different statement",
      "Cannot decide",
    ],
  },
};

export function pinFile(workflow, url, bytes) {
  const repo =
    workflow === "davis"
      ? "1337isnot1337/solved-conjectures"
      : "lefttosolve2/open-math-agents";
  const location = fileLocation(url);
  assert(
    Object.hasOwn(paths, workflow) &&
      location &&
      url.startsWith("https://github.com/" + repo + "/blob/"),
    "Use a pinned file from the selected repository",
  );
  const path = url.split("/blob/" + location.commit + "/")[1];
  assert(
    workflow === "davis"
      ? /^results\/[^/]+\/.+/.test(path)
      : /\.lean$/.test(path),
    "Wrong source type",
  );
  return { url, commit: location.commit, path, sha256: hash(bytes) };
}

export function begin(workflow, url, bytes) {
  const pin = pinFile(workflow, url, bytes);
  const left = workflow === "left";
  return {
    workflow,
    problem: { name: "", source: "", quote: "" },
    pin,
    ...(left
      ? {
          pin: { ...pin, result: "", upstream: "" },
          definitions: "",
          platform: { status: "" },
        }
      : { claim: "", files: [{ path: pin.path, sha256: pin.sha256 }] }),
    statement: { verdict: "", lines: "" },
    prior: { verdict: "", searches: [], note: "", cutoff: "", cutoffBasis: "" },
    check: left
      ? { kind: "lean", compiled: null, toolchain: "", axioms: [], output: "" }
      : { kind: "", output: "" },
    overall: { verdict: "Cannot decide", reason: "" },
    checker: { model: "", date: new Date().toISOString().slice(0, 10) },
  };
}

// Mechanical consistency checks only. A successful check never awards a scientific verdict.
export function checkAudit(row, read) {
  const { workflow, problem, pin, statement, prior, check, overall, checker } =
    row;
  assert(Object.hasOwn(paths, workflow), "Unknown workflow");
  const left = workflow === "left";
  assert(digest(pin.sha256), "Invalid proof digest");
  const bytes = read(pin.sha256);
  const actual = pinFile(workflow, pin.url, bytes);
  for (const k of Object.keys(actual))
    assert.equal(actual[k], pin[k], "Changed source " + k);
  assert(
    text(problem.name) && text(problem.quote) && text(checker.model),
    "Record problem, quotation and model",
  );
  date(checker.date);
  const home = link(problem.source);
  assert(
    !/^(?:www\.)?(?:github\.com|raw\.githubusercontent\.com)\/(?:1337isnot1337\/solved-conjectures|lefttosolve2\/open-math-agents)(?:\/|$)/i.test(
      home.hostname + home.pathname,
    ) &&
      home.hostname !== "lefttosolve.com" &&
      !home.hostname.endsWith(".lefttosolve.com"),
    "Use the independent original",
  );
  if (left) {
    assert(
      text(row.definitions) && text(row.platform.status),
      "Expand definitions and record platform status",
    );
    assert(
      /\/[a-f0-9]{40}\//.test(link(pin.upstream).pathname),
      "Pin the upstream statement",
    );
    const result = link(pin.result);
    assert(
      (result.hostname === "lefttosolve.com" &&
        result.pathname.startsWith("/p/")) ||
        (result.hostname === "github.com" &&
          /^\/lefttosolve2\/open-math-agents\/pull\/\d+$/.test(
            result.pathname,
          )),
      "Invalid result page",
    );
    assert.equal(check.kind, "lean");
  } else {
    assert(
      text(row.claim) && bytes.toString("utf8").includes(row.claim),
      "Author claim must be an exact source quotation",
    );
    assert(
      Array.isArray(row.files) &&
        row.files.some((f) => f.path === pin.path && f.sha256 === pin.sha256),
      "Missing primary file",
    );
    for (const f of row.files) {
      assert(
        text(f.path) && digest(f.sha256) && hash(read(f.sha256)) === f.sha256,
        "Invalid file evidence",
      );
    }
  }
  const uncertain = overall.verdict === "Cannot decide";
  assert(
    paths[workflow].outcomes.includes(overall.verdict) && text(overall.reason),
    "Missing overall decision or reason",
  );
  assert(
    text(statement.lines) &&
      (paths[workflow].statements.includes(statement.verdict) ||
        (uncertain && statement.verdict === "Cannot decide")),
    "Missing deciding lines or fidelity decision",
  );
  assert(
    Array.isArray(prior.searches) &&
      prior.searches.every((x) => text(x.source) && text(x.query)) &&
      text(prior.note),
    "Log sources, queries and limitations",
  );
  if (prior.cutoff) {
    date(prior.cutoff);
    assert(prior.cutoff <= checker.date, "Future cutoff");
  } else assert(uncertain, "Missing prior-art cutoff");
  assert(text(prior.cutoffBasis), "Identify the date source or missing date");
  for (const sha of Object.values(check.evidence || {}))
    assert(
      digest(sha) && hash(read(sha)) === sha,
      "Missing or altered check evidence",
    );
  if (prior.verdict === "Already known") {
    link(prior.citation);
    date(prior.date);
    assert(prior.date < prior.cutoff, "Citation must precede cutoff");
  } else
    assert(
      prior.verdict === "None found" ||
        (uncertain && prior.verdict === "Cannot decide"),
      "Missing prior-art decision",
    );
  assert(
    prior.searches.length || prior.verdict === "Cannot decide",
    "Missing search log",
  );
  assert(text(check.output), "Include check evidence");
  const gap = overall.verdict === "Has a gap";
  if (check.kind === "lean") {
    assert(Array.isArray(check.axioms), "Include axiom list");
    if (check.compiled === true) {
      assert(text(check.toolchain), "Missing Lean version");
      const evidence = Object.entries(check.evidence || {});
      for (const suffix of ["compile.log", "audit.log"]) {
        const entry = evidence.find(([key]) => key.endsWith(suffix));
        assert(entry, "Supply compile and axiom logs");
        const log = read(entry[1]).toString();
        assert(log.trimEnd().endsWith("exit=0"), "Unsuccessful Lean run");
        if (suffix === "audit.log")
          assert(
            log.includes(
              "depends on axioms: [" + check.axioms.join(", ") + "]",
            ),
            "Axiom list differs from log",
          );
      }
      if (check.reused) {
        const wrapper = evidence.find(([key]) => key.endsWith(".lean"));
        assert(
          wrapper && read(wrapper[1]).toString() === check.wrapper,
          "Missing type check",
        );
        const decl = check.wrapper.match(/#print axioms ([\w.]+)/)?.[1];
        assert(
          decl &&
            bytes.toString().includes("theorem " + decl + " ") &&
            check.wrapper.includes("example : "),
          "Unbound type check",
        );
        const kernel = evidence.find(([key]) => key.endsWith("kernel.log"));
        assert(
          kernel && read(kernel[1]).toString().trimEnd().endsWith("exit=0"),
          "Missing kernel replay",
        );
        assert.equal(row.hashes?.proof, pin.sha256, "Wrong reused proof");
        assert(
          digest(row.hashes.formal) &&
            hash(read(row.hashes.formal)) === row.hashes.formal,
          "Missing upstream source",
        );
      }
      if (
        check.axioms.some(
          (a) => !["propext", "Classical.choice", "Quot.sound"].includes(a),
        )
      )
        assert(uncertain || gap, "Disallowed axiom");
    } else assert(uncertain || gap, "Unverified Lean proof");
  } else if (check.kind === "rederivation")
    assert(
      uncertain || gap || overall.verdict === "Already known",
      "A re-derivation cannot establish full verification",
    );
  else
    assert(
      check.kind === "witness" || (uncertain && check.kind === "unavailable"),
      "Unknown proof check",
    );
  if (check.kind === "witness" && !uncertain && !gap) {
    assert(
      check.passed === true &&
        ["quoted claim", "partial"].includes(check.coverage),
      "State witness scope and result",
    );
    assert(
      Object.keys(check.evidence || {}).length >= 2,
      "Include computation and output",
    );
    assert(
      read(check.evidence["witness-output.txt"])
        .toString()
        .split("\n")
        .includes(check.output.trim().split("\n").at(-1)),
      "Witness output mismatch",
    );
  }
  if (!uncertain && !gap) {
    const v = overall.verdict;
    if (v.includes("already known") || v === "Already known")
      assert.equal(prior.verdict, "Already known");
    else if (v === "Faithful and new" || v === "Fully holds")
      assert.equal(prior.verdict, "None found");
    if (v === "Faithful and new")
      assert(
        text(prior.noveltyRuling),
        "Search alone cannot establish novelty",
      );
    if (v.startsWith("Faithful")) assert.equal(statement.verdict, "Faithful");
    if (v === "Fully holds")
      assert(
        check.coverage !== "partial",
        "Check covers only part of the author claim",
      );
    if (v === "Fully holds")
      assert(
        ["Matches", "Stronger"].includes(statement.verdict),
        "Original claim not established",
      );
    if (v.includes("weaker"))
      assert(
        statement.verdict === "Weaker" ||
          (!left && check.coverage === "partial"),
        "No weaker scope recorded",
      );
    if (v.includes("different")) assert.equal(statement.verdict, "Different");
  }
  return {
    workflow,
    problem: problem.name,
    source: pin.sha256,
    record: hash(JSON.stringify(row)),
    verdict: overall.verdict,
  };
}
