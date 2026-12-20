import { bibliography } from "../public/bibliography.js";
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function scholar(body, url) {
  const { authors, date, pdf } = bibliography(body);
  const tag = (k, v) =>
    v ? '<meta name="citation_' + k + '" content="' + esc(v) + '">' : "";
  return (
    tag("title", body.title) +
    authors
      .map(
        (a) =>
          tag("author", a.name) +
          tag("author_institution", a.affiliation) +
          tag("author_orcid", a.orcid),
      )
      .join("") +
    tag("publication_date", date?.replaceAll("-", "/")) +
    tag("abstract_html_url", url) +
    tag("pdf_url", pdf)
  );
}
export function renderRecord(template, body, url) {
  const { authors, abstract, summary } = bibliography(body);
  return template
    .replace(/<meta name="description"[^>]*>/, () => '<meta name="description" content="Independent review of the proof in '+esc(body.title)+'">')
    .replace(
      /<title>.*?<\/title>/,
      () => "<title>" + esc(body.title) + " · Episteme</title>",
    )
    .replace(/<script type="application\/ld\+json">.*?<\/script>/, "")
    .replace(
      "</head>",
      () =>
        '<link rel="canonical" href="' +
        esc(url) +
        '">' +
        scholar(body, url) +
        "</head>",
    )
    .replace(
      '<p role="status">Opening paper…</p>',
      () =>
        "<h1>" +
        esc(body.title) +
        "</h1><p>" +
        esc(authors.map((a) => a.name).join(", ")) +
        "</p><h2>" +
        (summary
          ? "Editorial summary"
          : abstract
            ? "Abstract"
            : "Review scope") +
        "</h2><p>" +
        esc(abstract || body.claim) +
        "</p>",
    );
}
