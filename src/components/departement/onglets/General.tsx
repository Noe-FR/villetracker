import Link from "next/link";
import type { DepartementData } from "@/src/types";
import { fmt } from "@/src/utils/texte";
import { communeHref } from "@/src/utils/slug";
import { derniere, type Valeur } from "../analyse";
import { EssentielDept, FaqDept } from "../Sections";
import { EcartChip } from "../ui";
import type { OngletDept } from "@/src/views/DepartementDetail";

/** Calculée avec la population et la superficie actuelles : pas d'année à afficher. */
const DENSITE = "Habitants au km²";

interface Carte {
  label: string;
  v: Valeur | null;
  format: (n: number) => string;
  onglet: OngletDept;
}

export function OngletGeneral({
  d, annee, ouvrir,
}: { d: DepartementData; annee: number; ouvrir: (o: OngletDept) => void }) {
  const cartes: Carte[] = [
    { label: "Prix moyen au m²", v: derniere(d, "prix_m2", annee), format: fmt.eur, onglet: "immobilier" },
    { label: "Revenu médian (moy. des communes)", v: derniere(d, "revenu_median", annee), format: fmt.eur, onglet: "demographie" },
    { label: "Taux de pauvreté (moyen)", v: derniere(d, "taux_pauvrete", annee), format: fmt.pct1, onglet: "demographie" },
    { label: "Âge moyen", v: derniere(d, "age_moyen", annee), format: (n) => `${fmt.ratio(n)} ans`, onglet: "demographie" },
    { label: "Impôts et taxes / hab", v: derniere(d, "eph:Impôts et taxes", annee), format: fmt.eph, onglet: "finances" },
    { label: "Consultations de généraliste accessibles / hab / an", v: derniere(d, "apl:generalistes", annee), format: (n) => n.toFixed(1).replace(".", ","), onglet: "services" },
    { label: DENSITE, v: derniere(d, "densite"), format: fmt.nb, onglet: "immobilier" },
    { label: "Femmes maires", v: derniere(d, "pct_maires_femmes"), format: fmt.pct1, onglet: "elections" },
  ];
  return (
    <div className="space-y-8">
      <EssentielDept d={d} />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {cartes.filter((c) => c.v).map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => ouvrir(c.onglet)}
            className="text-left bg-slate-900 border border-slate-800 hover:border-blue-500/40 rounded-xl p-4 transition-colors"
          >
            <p className="text-[10px] uppercase tracking-wider text-slate-500">{c.label}{c.label !== DENSITE && ` (${c.v!.annee})`}</p>
            <div className="mt-1 flex items-baseline gap-2 flex-wrap">
              <span className="text-lg font-bold text-white tabular-nums">{c.format(c.v!.valeur)}</span>
              <EcartChip ecart={c.v!.ecart} />
            </div>
            {c.v!.fr != null && <p className="text-[11px] text-slate-500">France {c.format(c.v!.fr)}</p>}
          </button>
        ))}
      </div>
      <FaqDept d={d} />

      {/* Index alphabétique, replié. L'onglet Général étant celui rendu par
          défaut, ces liens sont dans le HTML : c'est le chemin de crawl vers
          chaque fiche commune. */}
      <details className="group bg-slate-900 border border-slate-800 rounded-2xl">
        <summary className="cursor-pointer list-none px-5 py-4 flex items-center justify-between text-sm font-semibold text-white [&::-webkit-details-marker]:hidden">
          <span>Les {fmt.nb(d.nb_communes)} communes du département, par ordre alphabétique</span>
          <span className="text-slate-500 group-open:rotate-180 transition-transform text-xs" aria-hidden>▼</span>
        </summary>
        <ul className="px-5 pb-5 columns-2 sm:columns-3 lg:columns-5 gap-6 text-[13px]">
          {[...d.communes].sort((x, y) => x.nom.localeCompare(y.nom, "fr")).map((c) => (
            <li key={c.code_insee} className="break-inside-avoid py-0.5">
              <Link href={communeHref(c.code_insee, c.nom)} className="text-slate-400 hover:text-white transition-colors">{c.nom}</Link>
            </li>
          ))}
        </ul>
      </details>
      {d.region_departements.length > 0 && (
        <nav aria-label="Autres départements de la région">
          <h2 className="text-sm font-semibold text-slate-400 mb-3">Autres départements — {d.region}</h2>
          <div className="flex flex-wrap gap-2">
            {d.region_departements.map((r) => (
              <Link key={r.code} href={`/departement/${r.code}`}
                className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm text-slate-300 hover:text-white hover:border-blue-500/40 transition-colors">
                {r.nom ? `${r.nom} (${r.code})` : r.code}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
