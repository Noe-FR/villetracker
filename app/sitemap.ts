import type { MetadataRoute } from "next";
import { serverApi } from "@/src/api/server";
import { SITE_URL } from "@/src/constants";
import { communeHref } from "@/src/utils/slug";

// Un sous-sitemap par département (/sitemap/69.xml…) + /sitemap/pages.xml pour
// les pages statiques et départementales. L'index /sitemap.xml qui les liste
// est servi par app/sitemap.xml/route.ts (Next ne le génère pas avec
// generateSitemaps).
//
// Rendu à la requête, pas au build : pendant `docker build` l'hôte `api` ne
// résout pas (le build ne tourne pas sur le réseau compose), donc toute donnée
// récupérée ici serait vide et figée dans l'image. L'API met ces réponses en
// cache (24h).
//
// Toute la section /statistiques est volontairement absente : fonctionnalité
// en cours de développement, /statistiques renvoie encore notFound().
export const dynamic = "force-dynamic";

// Les communes peuplées sont les plus recherchées : on oriente le crawl.
function priorityFor(population: number | null): number {
  if (population == null) return 0.4;
  if (population >= 100000) return 0.9;
  if (population >= 20000) return 0.8;
  if (population >= 5000) return 0.6;
  return 0.5;
}

export async function generateSitemaps(): Promise<Array<{ id: string }>> {
  const depts = await serverApi.getDepartementCodes().catch(() => [] as string[]);
  return [{ id: "pages" }, ...depts.map((id) => ({ id }))];
}

export default async function sitemap({
  id,
}: {
  id: Promise<string>;
}): Promise<MetadataRoute.Sitemap> {
  const sitemapId = await id;

  if (sitemapId === "pages") {
    // Pas de lastModified : on n'a pas de vraie date pour ces pages, et une
    // date « maintenant » à chaque requête ferait ignorer le champ par Google.
    const depts = await serverApi.getDepartementCodes().catch(() => [] as string[]);
    return [
      { url: SITE_URL, changeFrequency: "daily", priority: 1 },
      { url: `${SITE_URL}/departements`, changeFrequency: "weekly", priority: 0.8 },
      { url: `${SITE_URL}/mentions-legales`, changeFrequency: "yearly", priority: 0.1 },
      ...depts.map((d) => ({
        url: `${SITE_URL}/departement/${d}`,
        changeFrequency: "monthly" as const,
        priority: 0.7,
      })),
    ];
  }

  // Sous-sitemap d'un département : toutes ses communes, avec lastmod réel.
  try {
    const { communes } = await serverApi.getCommunesIndex(sitemapId);
    return communes.map((c) => ({
      url: `${SITE_URL}${communeHref(c.code_insee, c.nom)}`,
      ...(c.lastmod ? { lastModified: new Date(c.lastmod) } : {}),
      changeFrequency: "monthly" as const,
      priority: priorityFor(c.population),
    }));
  } catch {
    return [];
  }
}
