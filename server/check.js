import { datedCitation } from "../public/protocol.js";
const check = (ok, status = 422, message = "Check the form fields") => {
  if (!ok) throw Object.assign(Error(message), { status });
};
export function validateCheck(result, paper, follow = false, priorArt) {
  const hasNote = result && Object.hasOwn(result, "note");
  const fields = [
    "method",
    "reasoning",
    "limits",
    "model",
    "outcome",
    "exposure",
  ];
  check(
    result &&
      Object.keys(result).length === fields.length + Number(hasNote) &&
      (!hasNote ||
        (paper &&
          result.note &&
          Object.keys(result.note).length === 2 &&
          ["issue", "next"].every(
            (k) =>
              typeof result.note[k] === "string" &&
              result.note[k].trim() &&
              result.note[k].length <= 400,
          ))) &&
      fields.every(
        (k) =>
          typeof result[k] === "string" &&
          result[k].trim() &&
          result[k].length <= (k === "reasoning" ? 4000 : 1000),
      ) &&
      (result.outcome !== "already known" ||
        datedCitation(priorArt || result.reasoning)) &&
      [
        "already known",
        "uncertain",
        "gap",
        "counterexample",
        "supported",
      ].includes(result.outcome) &&
      result.exposure === (follow ? "informed" : "fresh"),
    422,
    "Report fresh reasoning and limitations or decline",
  );
}
