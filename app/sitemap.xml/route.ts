import { NextResponse } from "next/server";
import { serverApi } from "@/src/api/server";
import { SITE_URL } from "@/src/constants";

// Index des sitemaps : /sitemap.xml pointe vers un sous-sitemap par département
// (/sitemap/69.xml, ...) généré par app/sitemap.ts via generateSitemaps.
// Next ne sert pas automatiquement l'index quand generateSitemaps est utilisé,
// et robots.txt référence /sitemap.xml — d'où cette route explicite.
export const dynamic = "force-dynamic";

export async function GET() {
  // API indisponible : index avec au moins le sitemap des pages statiques
  const depts = await serverApi.getDepartementCodes().catch(() => [] as string[]);
  const ids = ["pages", ...depts];

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    ids.map((id) => `<sitemap><loc>${SITE_URL}/sitemap/${id}.xml</loc></sitemap>`).join("\n") +
    `\n</sitemapindex>\n`;

  return new NextResponse(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
