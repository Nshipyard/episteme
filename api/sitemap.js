import pg from "pg";
const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL?.replace(
    "sslmode=require",
    "sslmode=verify-full",
  ),
  max: 2,
});
export default async function published(req, res) {
  const rows = process.env.DATABASE_URL
    ? (
        await db.query(
          "SELECT id FROM papers WHERE published_at IS NOT NULL AND delisted_at IS NULL AND expires>now() ORDER BY id",
        )
      ).rows
    : [];
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.end(
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      rows
        .map(
          ({ id }) =>
            "<url><loc>https://episteme.nshipyard.com/research/p/" +
            id +
            "/</loc></url>",
        )
        .join("") +
      "</urlset>",
  );
}
