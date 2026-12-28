// Année de secours quand l'API ne répond pas. L'année affichée d'abord est la
// dernière année financière connue de l'API (voir app/commune/[slug]/page.tsx).
export const INITIAL_YEAR = 2024;

// Dernière année de chaque jeu, fournie par l'API : une nouvelle édition
// collectée apparaît sur le site sans modifier le code.
export interface AnneesDisponibles {
  years: number[];
  latest: number;
  max?: Partial<Record<"comptable" | "fiscalite" | "fiscalite_pro" | "energie" | "immobilier" | "marches", number>>;
}
export const ANNEES_PAR_DEFAUT: AnneesDisponibles = { years: [], latest: INITIAL_YEAR };

// URL publique du site, nécessaire pour les URL absolues : canonical,
// OpenGraph, sitemap et robots.txt ne peuvent pas utiliser de chemin relatif.
// Surchargeable par NEXT_PUBLIC_SITE_URL si le domaine change.
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "https://villetracker.fr";

// Image d'aperçu par défaut (app/opengraph-image.tsx). Référencée en absolu :
// une page qui déclare son propre bloc openGraph n'hérite pas de l'image de
// la racine, et Next résout l'URL sur l'hôte courant plutôt que sur
// metadataBase pour les images générées.
export const OG_IMAGE = `${SITE_URL}/opengraph-image`;
