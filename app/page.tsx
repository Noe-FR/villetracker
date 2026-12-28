import Link from "next/link";
import { HomeShell } from "./HomeShell";
import { JsonLd } from "@/src/components/JsonLd";
import { serverApi } from "@/src/api/server";
import { SITE_URL } from "@/src/constants";
import { communeHref } from "@/src/utils/slug";

// La carte d'accueil dépend entièrement de Leaflet, donc du navigateur : elle
// reste en client-only. Ce composant serveur ajoute autour d'elle des liens
// réellement présents dans le HTML, seul chemin de crawl depuis la racine.
// Rendu à la requête : prérendue au build, la page figerait une liste vide
// (l'API n'est pas joignable pendant `docker build`). L'appel reste bon marché :
// fetchJson le met en cache 1h.
export const dynamic = "force-dynamic";

export default async function Page() {
  // Top 30 des communes par population — liens crawlables depuis la home.
  let top: Awaited<ReturnType<typeof serverApi.getCommunesIndex>>["communes"] = [];
  try {
    top = (await serverApi.getCommunesIndex(undefined, 30)).communes;
  } catch {
    // API indisponible : la home se rend sans la liste de liens
  }

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebSite",
              "@id": `${SITE_URL}#website`,
              url: SITE_URL,
              name: "VilleTracker",
              inLanguage: "fr-FR",
              publisher: { "@id": `${SITE_URL}#org` },
            },
            {
              "@type": "Organization",
              "@id": `${SITE_URL}#org`,
              name: "VilleTracker",
              url: SITE_URL,
              logo: `${SITE_URL}/square_blue.png`,
              founder: { "@type": "Person", name: "Noé FRAISSE" },
            },
          ],
        }}
      />
      {/* Bloc SEO sr-only : invisible à l'utilisateur, lu par les crawlers.
          La home étant une carte 100% client, sans ce bloc elle n'envoie que
          « Chargement de la carte… » — aucun texte ni lien crawlable. */}
      <div className="sr-only">
        <h1>VilleTracker — toutes les données de votre commune</h1>
        <p>
          VilleTracker rassemble les données publiques des 35 000 communes
          françaises : budget municipal, fiscalité locale (taxe foncière,
          taxe d&apos;habitation), dette par habitant, santé financière,
          démographie, immobilier, élus et marchés publics. Sources : OFGL,
          DGFiP, INSEE, DVF, répertoire national des élus.
        </p>
        <Link href="/departements">Toutes les communes de France, par département</Link>
        {top.length > 0 && (
          <ul>
            {top.map((c) => (
              <li key={c.code_insee}>
                <Link href={communeHref(c.code_insee, c.nom)}>
                  {c.nom}
                  {c.departement_code ? ` (${c.departement_code})` : ""} — budget,
                  impôts, dette, démographie, immobilier et élus
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <HomeShell />
      <nav aria-label="Navigation principale" className="sr-only">
        <Link href="/departements">Départements et communes de France</Link>
        <Link href="/mentions-legales">Mentions légales</Link>
      </nav>
    </>
  );
}
