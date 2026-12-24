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
export function renderRecord(template, body, url, listed = true) {
  const { authors, abstract, summary } = bibliography(body);
  const image = new URL("card.png", url).href;
  const alt = esc("Paper review · " + body.title);
  const title = esc(body.title) + " · Episteme";
  const description = esc(authors.map(a => a.name).join(", ") || "Mathematical proof review");
  const social = listed ? `
    <meta property="og:type" content="article">
    <meta property="og:title" content="${title}">
    <meta property="og:url" content="${esc(url)}">
    <meta property="og:description" content="${description}">
    <meta property="og:image" content="${esc(image)}">
    <meta property="og:image:type" content="image/png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="${alt}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${description}">
    <meta name="twitter:image" content="${esc(image)}">
    <meta name="twitter:image:alt" content="${alt}">` : "";
  return template
    .replace(/<meta (?:property="og:|name="twitter:)[^>]*>/g, "")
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
        social + scholar(body, url) +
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
