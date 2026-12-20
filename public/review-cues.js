// Structural cues use fixed artwork. Review outcomes have their own icons in findings.js.
const paths = {
  paper: "M14 2H5v20h14V7z M14 2v6h5 M9 12h6 M9 16h5",
  step: "M3 3h6v6H3z M15 15h6v6h-6z M6 9v6q0 3 3 3h6",
  claim: "M5 22V3m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0",
  assumptions: "M8 4H4v16h4 M16 4h4v16h-4 M9 10h6 M9 14h6",
};

export function cue(kind, label) {
  return `<span class="reviewCue cue-${kind}"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[kind]}"/></svg>${label}</span>`;
}

// Labels are fixed UI strings or locally computed numbers, never manuscript text.
export function cueNode(kind, label) {
  const template = document.createElement("template");
  template.innerHTML = cue(kind, label);
  return template.content.firstElementChild;
}

export const graphIcon = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M6 9v5l12-5v6M6 12h12"/><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="18" cy="18" r="3"/></svg>`;
