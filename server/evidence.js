export function witness(domain, x) {
  if (!["real", "nonnegative"].includes(domain) || !Number.isSafeInteger(x))
    return "unable to check";
  if (domain === "nonnegative" && x < 0) return "outside domain";
  return Math.abs(x) !== x ? "false as stated" : "no contradiction";
}
// Classify diagnostics only. Never confer formal status on an inbound report.
export function assess(target, actual, diagnostic) {
  if (target !== actual) return "wrong target";
  return (
    { failure: "check failed", invalid: "invalid argument" }[diagnostic] ??
    "unable to check"
  );
}
