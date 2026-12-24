const pin =
  "https://github.com/Nshipyard/preprint/blob/ea9fbebc98874db99532ae8abb44e03e35bc4a0f/preprints/spectral-detection/paper.";
export function validOrcid(id) {
  if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(id)) return false;
  let n = 0;
  for (const d of id.replaceAll("-", "").slice(0, 15)) n = (n + Number(d)) * 2;
  return "0123456789X"[(12 - (n % 11)) % 11] === id.at(-1);
}
export function people(value) {
  return !value
    ? []
    : value.split(";").map((line) => {
        const [name, affiliation = "", orcid = "", extra] = line
          .split("|")
          .map((s) => s.trim());
        if (!name || extra !== undefined || (orcid && !validOrcid(orcid)))
          throw Error("Check author names, separators and ORCID checksum.");
        return { name, affiliation, orcid };
      });
}
export function bibliography(b) {
  const spectral = [pin + "typ", pin + "pdf"].includes(b.url);
  const model =
    b.url ===
    "https://github.com/openai/math/blob/0a7d702ba75db81ba09de7600adeefcd637588c1/lean/OAI/NumberTheory/ExtendedRiemannHypothesis/Main.lean#L16-L25";
  const pdf = spectral
    ? (pin + "pdf")
        .replace("github.com", "raw.githubusercontent.com")
        .replace("/blob/", "/")
    : b.pdf || (/\.pdf$/i.test(b.url) ? b.url : "");
  const authors = people(spectral ? "Nshipyard" : model ? "" : b.authors);
  // Older submissions put credit notes inside the name field.
  for (const person of authors) {
    if (person.orcid) continue;
    const credit = person.name.match(/^(@[\w-]+), building on (@[\w-]+) and (@[\w-]+)$/);
    const role = person.name.match(/^(.+?) \((Lean formalization|weighted Koszul proof|@[\w-]+)\)$/);
    if (credit) {
      person.name = credit[1];
      person.buildsOn = credit.slice(2);
    } else if (role) {
      person.name = role[1];
      person.role = role[2];
    }
  }
  return {
    spectral,
    pdf,
    authors,
    date: spectral ? "2026-12-17" : b.publicationDate,
    abstract:
      b.abstract ||
      (spectral
        ? "Finite measurements can miss slowly decaying components of a spectrum. This paper bounds the mass that can remain hidden beyond a cutoff when each measured moment has a deterministic error bound. A three-reading example illustrates how measurement error changes the result."
        : ""),
    summary: spectral && !b.abstract,
  };
}
export const authorPath = (a) =>
  "/authors/?" +
  new URLSearchParams(a.orcid ? { orcid: a.orcid } : { name: a.name });
export function bibtex(b, url) {
  const { authors, date } = bibliography(b);
  const fields = {
    title: b.title,
    author: authors.map((a) => a.name).join(" and "),
    year: date?.slice(0, 4),
    url: b.url,
    note: b.version + " · Episteme review " + url,
  };
  const escape = (s) =>
    s
      .replace(
        /[\\{}%$#&_~^]/g,
        (c) =>
          ({
            "\\": "\\textbackslash{}",
            "~": "\\textasciitilde{}",
            "^": "\\textasciicircum{}",
          })[c] || "\\" + c,
      )
      .replace(/\s+/g, " ");
  return (
    "@misc{episteme-" +
    url.split("/").filter(Boolean).at(-1) +
    ",\n" +
    Object.entries(fields)
      .filter(([, v]) => v)
      .map(([k, v]) => "  " + k + " = {" + escape(v) + "}")
      .join(",\n") +
    "\n}"
  );
}
