import type { DepartementData } from "@/src/types";
import { fmt } from "@/src/utils/texte";
import { anneeProche, Annees, PanelAnnee } from "../commune/CadreDeVie";
import { famille, serie } from "./analyse";
import { BarresVsFrance } from "./ui";

/** Niveaux de diplôme. 2016 ne sépare ni le brevet, ni les niveaux du supérieur. */
export function Diplomes({ d, annee }: { d: DepartementData; annee: number }) {
  const superieur = serie(d, "diplome:superieur");
  const an = anneeProche(superieur.map((p) => p.annee), annee);
  if (an == null) return null;
  const vals = new Map(famille(d, "diplome:", an).map((x) => [x.cle, x]));
  const cles: [string, string][] = [
    ...(vals.has("sans_diplome") ? [["Sans diplôme", "sans_diplome"], ["Brevet", "brevet"]] : [["Brevet ou moins", "brevet_ou_moins"]]) as [string, string][],
    ["CAP / BEP", "cap_bep"], ["Bac", "bac"],
    ...(!vals.has("bac2") ? [["Diplôme du supérieur", "superieur"]]
      : [["Bac +2", "bac2"], ...(vals.has("bac5_plus") ? [["Bac +3 ou +4", "bac3_4"], ["Bac +5 ou plus", "bac5_plus"]] : [["Bac +3 ou plus", "bac3_plus"]])]) as [string, string][],
  ];
  return (
    <Annees.Provider value={{ choisie: annee, affichee: an }}>
      <PanelAnnee title={`Niveau de diplôme (${an})`} source="Source : INSEE, recensement — habitants de 15 ans ou plus ayant terminé leurs études">
        <BarresVsFrance format={fmt.pct1}
          items={cles.flatMap(([label, k]) => { const v = vals.get(k); return v ? [{ label, valeur: v.valeur, fr: v.fr, couleur: "#10b981" }] : []; })} />
        {superieur.length > 1 && (
          <p className="mt-3 text-xs text-slate-400">
            Diplômés du supérieur : {superieur.map((p) => {
              const fr = d.stats["diplome:superieur"].fr.find((x) => x.annee === p.annee)?.valeur;
              return `${fmt.pct1(p.valeur)} en ${p.annee}${fr != null ? ` (France ${fmt.pct1(fr)})` : ""}`;
            }).join(", ")}.
          </p>
        )}
      </PanelAnnee>
    </Annees.Provider>
  );
}
