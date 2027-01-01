import { ApiError, serverApi } from "@/src/api/server";
import { buildFinancesTab } from "@/app/api/commune/[codeInsee]/financesTab";
import { INITIAL_YEAR, SITE_URL } from "@/src/constants";
import { CommunePageClient } from "./CommunePageClient";
import { buildDescription, buildJsonLd } from "@/src/components/commune/SeoContent";
import type { CommuneInfo } from "@/src/types";
import { communeHref, parseCommuneSlug, slugify } from "@/src/utils/slug";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { JsonLd } from "@/src/components/JsonLd";

// Arrondissements → commune mère
const PARENT: Record<string, string> = {
  ...Object.fromEntries(Array.from({length: 20}, (_, i) => [`751${String(i+1).padStart(2,"0")}`, "75056"])),
  ...Object.fromEntries(Array.from({length: 9},  (_, i) => [`6938${i+1}`, "69123"])),
  ...Object.fromEntries(Array.from({length: 16}, (_, i) => [`132${String(i+1).padStart(2,"0")}`, "13055"])),
};

// ISR : les données évoluent au rythme des collectes, pas à chaque visite.
// Sans ça chaque page commune est recalculée à chaque requête — coûteux dès
// qu'un crawler parcourt les ~35 000 URL du sitemap.
export const revalidate = 3600;

interface Props {
  params: Promise<{ slug: string }>;
}

async function getInfo(code: string): Promise<CommuneInfo | null> {
  try {
    return await serverApi.getCommuneInfo(code);
  } catch (e) {
    if (e instanceof ApiError && [404, 422].includes(e.status)) notFound();
    return null; // panne API : on rend en mode dégradé plutôt qu'en 404
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const parsed = parseCommuneSlug(slug);
  if (!parsed) return { title: "Commune" };
  const resolved = PARENT[parsed.code] ?? parsed.code;
  const info = await getInfo(resolved);
  if (!info) return { title: "Commune" };

  let seo = null;
  try { seo = await serverApi.getCommuneSeo(resolved); } catch { /* description sans chiffres */ }

  const href = communeHref(info.code_insee, info.nom);
  const dept = info.departement_code ?? "";
  // Title absolu (sans le template du layout) : c'est la requête principale
  // visée — « nom de la commune » — suivie des mots-clés secondaires.
  const title = `${info.nom}${dept ? ` (${dept})` : ""} — Budget, impôts, dette, élus | VilleTracker`;
  const description = buildDescription(info, seo);

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: href },
    openGraph: {
      type: "article",
      title,
      description,
      url: `${SITE_URL}${href}`,
      siteName: "VilleTracker",
      locale: "fr_FR",
      // images : l'opengraph-image.tsx de ce segment est injectée automatiquement
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const parsed = parseCommuneSlug(slug);
  if (!parsed) notFound();

  const { code } = parsed;
  const parent = PARENT[code];
  if (parent) {
    // Arrondissement → commune mère, directement vers son URL canonique
    const parentInfo = await getInfo(parent);
    permanentRedirect(communeHref(parent, parentInfo?.nom ?? null));
  }

  const info = await getInfo(code);

  // Commune disparue par fusion : l'API répond avec celle qui la remplace
  if (info && info.code_insee !== code) {
    permanentRedirect(communeHref(info.code_insee, info.nom));
  }

  // Redirection permanente (308) vers l'URL canonique : /commune/75056 et
  // /commune/75056-pari redirigent vers /commune/75056-paris.
  if (info && slug !== `${code}-${slugify(info.nom)}`) {
    permanentRedirect(communeHref(code, info.nom));
  }

  // Payload préchargé ici pour que le HTML envoyé contienne déjà le contenu :
  // sans ça la page ne sert qu'un squelette, illisible pour tout crawler qui
  // n'exécute pas le JavaScript. En cas d'échec le client reprend la main.
  let initialFinTab = null;
  let initialYear = INITIAL_YEAR;
  try {
    initialYear = (await serverApi.getAvailableYears()).latest;
    initialFinTab = await buildFinancesTab(code, initialYear);
  } catch {
    // source indisponible — la page se charge côté client comme avant
  }

  // Résumé SEO (un seul appel caché côté API) pour le contenu texte SSR,
  // la FAQ, les métadonnées et le maillage interne.
  let seo = null;
  try {
    seo = await serverApi.getCommuneSeo(code);
  } catch {
    // pas de résumé SEO disponible — la page reste fonctionnelle
  }

  const jsonLd = info ? buildJsonLd(info, seo, code) : null;

  return (
    <>
      {jsonLd && <JsonLd data={jsonLd} />}
      <CommunePageClient
        codeInsee={code}
        initialFinTab={initialFinTab}
        initialYear={initialYear}
        initialInfo={info}
        initialSeo={seo}
      />
    </>
  );
}
