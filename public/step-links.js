// Stored step indices and historical #step-N links are zero-based.
// Keep the new namespace distinct so old bookmarks never change targets.
export const stepId = (index) => "proof-step-" + (index + 1);

export function stepIndex(hash) {
  const match = hash.match(/(?:#|\/)(proof-)?step-(\d+)$/);
  if (!match) return undefined;
  const number = Number(match[2]);
  if (!Number.isSafeInteger(number) || (match[1] && !number)) return undefined;
  return match[1] ? number - 1 : number;
}

// Only replace the last fragment component, preserving private reader tokens.
export function upgradeStepLink(id) {
  const hash = location.hash.replace(/(^#|\/)step-\d+$/, "$1" + id);
  if (hash !== location.hash) history.replaceState(history.state, "", hash);
}
