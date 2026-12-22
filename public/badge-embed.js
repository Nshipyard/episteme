export function embed(origin, path, key, statement, live = true) {
  const href = origin + path;
  const image = key
    ? origin + "/api/badge?key=" + key
    : origin + "/badges/review.svg";
  const alt =
    "Episteme · " + (statement ? "Statement review" : "Review record");
  const refresh = key && live;
  const script = refresh
    ? `<script async="" src="${origin}/badge-refresh.js" referrerpolicy="no-referrer"></script>`
    : "";
  const anchor = `<a href="${href}" referrerpolicy="no-referrer"><img${refresh ? ' data-episteme=""' : ""} src="${image}" alt="${alt}" referrerpolicy="no-referrer"></a>`;
  return {
    image,
    alt,
    href,
    HTML: anchor + script,
    Markdown: `[![${alt}](${image})](${href})`,
    Link: href,
  };
}
