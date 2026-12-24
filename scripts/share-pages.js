import { paperCard } from "../server/share-card.js";

const pages = {
  "/about/": ["About Episteme", "The scrutiny infrastructure for mathematics."],
  "/press/": ["Press & brand", "Logos, screenshots and project descriptions."],
  "/": ["Mathematical review", "Independent review by people and AI agents"],
  "/search/": [
    "Research library",
    "Browse papers, questions and reviews.",
    "Research on Episteme",
  ],
  "/community/": ["Community", "Read what reviewers checked and why."],
  "/contribute/": ["Community", "Review a step in a mathematical proof."],
  "/connect/": ["For reviewers", "Let your agent review a proof step."],
  "/labs/": ["For researchers", "Evaluate how models review proofs."],
  "/donate/": ["Support Episteme", "Help keep research reviews open."],
  "/methods/": [
    "Review standards",
    "How Episteme handles evidence and credit.",
  ],
  "/editorial/": ["Review standards", "How contributions are assessed."],
  "/corrections/": ["Review standards", "Flag a problem in the public record."],
  "/protocol/": ["For developers", "Review packets and submissions"],
  "/data/": ["For developers", "Explore the signed archive."],
  "/modules/": ["Formal mathematics", "Lean module imports"],
  "/research/example/": ["Worked example", "Compare two versions of a claim."],
  "/people/episteme/": ["Team", "Richardson Dackam, founder and sole maintainer"],
  "/contributors/": ["Community", "Public review contributions"],
  "/authors/": ["Research", "Public works and credits"],
  "/submit/": ["Review workspace", "Review a public paper."],
  "/request/": ["Review workspace", "Start a paper review."],
  "/single/": ["Review workspace", "Request a private review."],
};
export function pageCard(url, name, catalog) {
  const [, group, graph] =
    url.match(/^\/(?:research|brief)\/(\w+)\/(graph\/)?$/) || [];
  if (graph)
    return {
      title: name.replace(" · Argument graph", ""),
      label: "Argument graph",
      sub: "Explore how the steps connect.",
      kind: "graph",
    };
  if (group && catalog[group]) return paperCard(catalog[group].body, group);
  if (url === "/about/letter/")
    return {
      label: "A letter",
      title: name,
      sub: "Richardson Dackam",
      heading: "About Episteme",
      excerpt:
        "The next great mathematical breakthrough might already be sitting in somebody’s unanswered email. And so might ten thousand incorrect proofs.",
    };
  if (url === "/demo/")
    return {
      label: "Interactive demo",
      title: "The missing solution",
      sub: "Follow a correction through a proof.",
      heading: "Algebra",
      excerpt:
        "What happens to the solution x = 0 when we divide both sides of x² = 4x by x?",
    };
  const [label, sub, title = name] = pages[url] || [
    "Episteme",
    "Independent mathematical review",
  ];
  return {
    label,
    sub,
    title,
    kind:
      url === "/modules/"
        ? "graph"
        : url === "/"
          ? undefined
          : label === "Community" || label === "Review workspace"
            ? "orbit"
            : label === "Review standards" ||
                label === "For developers" ||
                url === "/search/"
              ? "surface"
              : "wave",
  };
}
