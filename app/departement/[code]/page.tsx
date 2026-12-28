import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ApiError, serverApi } from "@/src/api/server";
import { OG_IMAGE, SITE_URL } from "@/src/constants";
import { Footer } from "@/src/components/Footer";
import { JsonLd } from "@/src/components/JsonLd";
import type { DepartementData } from "@/src/types";
import { fmt } from "@/src/utils/texte";
import { buildFaqDept, derniere } from "@/src/components/departement/analyse";
import { DepartementDetail } from "@/src/views/DepartementDetail";

// Régénérée toutes les heures : les agrégats changent après une collecte, et
// une page rendue pendant le premier calcul ne reste pas figée longtemps.
export const revalidate = 3600;

interface Props {
  params: Promise<{ code: string }>;
}

/** « Rhône (69) », ou juste « 975 » si le département n'a pas de nom en base. */
function libelleDept(nom: string | null, code: string): string {
  return nom ? `${nom} (${code})` : code;
}

async function getDept(code: string): Promise<DepartementData | null> {
  try {
    const d = await serverApi.getDepartement(code);
    // Réponse en cache d'une version antérieure de l'API : champs manquants
    return { ...d, presidentielles: d.presidentielles ?? [], stats: d.stats ?? {}, rangs: d.rangs ?? {} };
  } catch (e) {
    // 404 / 422 : département inexistant. Autre erreur (API en panne) :
    // on la laisse remonter plutôt que de servir un faux 404 qui ferait
    // désindexer la page.
    if (e instanceof ApiError && [404, 422].includes(e.status)) return null;
    throw e;
  }
}

function description(d: DepartementData): string {
  const libelle = libelleDept(d.nom, d.code);
  const bits: string[] = [];
  const pop = derniere(d, "population");
  if (pop) bits.push(`${fmt.nb(pop.valeur)} habitants`);
  bits.push(`${fmt.nb(d.nb_communes)} communes`);
  const dette = derniere(d, "eph:Encours de dette");
  if (dette) bits.push(`dette des communes ${fmt.eph(dette.valeur)}`);
  const tfb = derniere(d, "tfb_global");
  if (tfb) bits.push(`taxe foncière ${fmt.pct(tfb.valeur)}`);
  return `${libelle}${d.region ? `, ${d.region}` : ""} : ${bits.join(", ")}. Finances et santé financière des communes, impôts locaux, population, immobilier, présidentielle et classements des communes.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const d = await getDept(code).catch(() => null);
  if (!d) return { title: "Département" };
  const libelle = libelleDept(d.nom, d.code);
  const url = `${SITE_URL}/departement/${d.code}`;
  const desc = description(d);
  const title = `${libelle} — Communes, budgets, impôts locaux et population | VilleTracker`;
  return {
    title: { absolute: title },
    description: desc,
    alternates: { canonical: url },
    openGraph: {
      title, description: desc, url, type: "website",
      images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: `${libelle} — VilleTracker` }],
    },
    twitter: { card: "summary_large_image", images: [OG_IMAGE] },
  };
}

export default async function DepartementPage({ params }: Props) {
  const { code } = await params;
  const d = await getDept(code);
  if (!d) notFound();
  // URL canonique en majuscules (2a → 2A)
  if (code !== d.code) permanentRedirect(`/departement/${d.code}`);

  const url = `${SITE_URL}/departement/${d.code}`;
  const faq = buildFaqDept(d);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "AdministrativeArea",
              "@id": `${url}#departement`,
              name: d.nom ?? d.code,
              url,
              identifier: { "@type": "PropertyValue", propertyID: "Code département", value: d.code },
              ...(d.region ? { containedInPlace: { "@type": "AdministrativeArea", name: d.region } } : {}),
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Accueil", item: SITE_URL },
                { "@type": "ListItem", position: 2, name: "Départements", item: `${SITE_URL}/departements` },
                { "@type": "ListItem", position: 3, name: d.nom ?? d.code, item: url },
              ],
            },
            ...(faq.length ? [{
              "@type": "FAQPage",
              mainEntity: faq.map((f) => ({
                "@type": "Question", name: f.q,
                acceptedAnswer: { "@type": "Answer", text: f.a },
              })),
            }] : []),
          ],
        }}
      />
      <DepartementDetail d={d} />

      <Footer />
    </div>
  );
}
