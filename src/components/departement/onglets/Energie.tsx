import type { DepartementData } from "@/src/types";
import { fmt } from "@/src/utils/texte";
import { derniere, derniereAnneeFamille, famille } from "../analyse";
import { BarresVsFrance, Panel, Vide } from "../ui";
import { SectionEau } from "./Eau";

const SECTEURS_ENERGIE: Record<string, string> = {
  RES: "Résidentiel", PRO: "Professionnels", ENT: "Entreprises", AGR: "Agriculture", IND: "Industrie", TER: "Tertiaire",
};

/** Population du département et de la France l'année la plus proche (pour les ratios par habitant). */
function population(d: DepartementData, annee: number) {
  const s = d.stats.population;
  const proche = <T extends { annee: number }>(pts: T[]) =>
    pts.reduce<T | null>((best, p) => (!best || Math.abs(p.annee - annee) < Math.abs(best.annee - annee) ? p : best), null);
  return {
    dept: (proche(s?.dept ?? []) as { valeur: number } | null)?.valeur ?? null,
    fr: (proche(s?.fr ?? []) as { valeur: number } | null)?.valeur ?? null,
  };
}

export function OngletEnergie({ d, annee }: { d: DepartementData; annee: number }) {
  const aEnergie = derniereAnneeFamille(d, "energie_mwh:", annee);
  const aGes = derniereAnneeFamille(d, "ges_t:", annee);
  const aMob = derniereAnneeFamille(d, "mobilite_pct:", annee);
  const eau = derniere(d, "eau_conformite_bact", annee);
  if (aEnergie == null && aGes == null && aMob == null && !eau) {
    return <Vide label="Pas de données énergie ou territoire pour ce département." />;
  }

  const energie = aEnergie != null ? famille(d, "energie_mwh:", aEnergie) : [];
  const popE = aEnergie != null ? population(d, aEnergie) : null;
  const totalMwh = energie.reduce((s, e) => s + e.valeur, 0);

  const ges = aGes != null ? famille(d, "ges_t:", aGes).sort((a, b) => b.valeur - a.valeur) : [];
  const popG = aGes != null ? population(d, aGes) : null;
  const gesTotal = ges.reduce((s, g) => s + g.valeur, 0);
  const gesFr = ges.reduce((s, g) => s + (g.fr ?? 0), 0);

  const mobilite = aMob != null ? famille(d, "mobilite_pct:", aMob).sort((a, b) => b.valeur - a.valeur) : [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {energie.length > 0 && popE?.dept && (
          <Panel title={`Consommation d'énergie (${aEnergie})`} source="Sources : Enedis, GRDF — données publiées hors secret statistique, le total est donc un minimum">
            <p className="text-2xl font-bold text-white tabular-nums">{fmt.nb(totalMwh / 1000)} GWh</p>
            <p className="text-xs text-slate-500 mb-4">
              soit {fmt.ratio(totalMwh / popE.dept)} MWh par habitant. Les consommations des entreprises sont
              aussi rapportées à la population, pour comparer les territoires entre eux.
            </p>
            <BarresVsFrance
              format={(n) => `${fmt.ratio(n)} MWh/hab`}
              items={energie
                .sort((a, b) => b.valeur - a.valeur)
                .map((e) => {
                  const [filiere, cat] = e.cle.split(":");
                  return {
                    label: `${filiere} — ${SECTEURS_ENERGIE[cat] ?? cat}`,
                    valeur: e.valeur / popE.dept!,
                    fr: e.fr != null && popE.fr ? e.fr / popE.fr : null,
                  };
                })}
            />
          </Panel>
        )}
        {ges.length > 0 && popG?.dept && (
          <Panel title={`Émissions de gaz à effet de serre (${aGes})`} source="Source : inventaire territorial des émissions">
            <p className="text-2xl font-bold text-white tabular-nums">{fmt.ratio(gesTotal / popG.dept)} t CO₂e / hab</p>
            <p className="text-xs text-slate-500 mb-4">
              {fmt.nb(gesTotal / 1000)} kt au total{gesFr && popG.fr ? ` · France : ${fmt.ratio(gesFr / popG.fr)} t/hab` : ""}
            </p>
            <BarresVsFrance
              format={(n) => `${fmt.ratio(n)} t/hab`}
              items={ges.map((g) => ({
                label: g.cle,
                valeur: g.valeur / popG.dept!,
                fr: g.fr != null && popG.fr ? g.fr / popG.fr : null,
              }))}
            />
          </Panel>
        )}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {mobilite.length > 0 && (
          <Panel title={`Déplacements domicile-travail (${aMob})`} source="Source : INSEE, recensement">
            <BarresVsFrance format={fmt.pct1} max={100}
              items={mobilite.map((m) => ({ label: m.cle, valeur: m.valeur, fr: m.fr }))} />
          </Panel>
        )}
      </div>
      <SectionEau d={d} annee={annee} />
    </div>
  );
}
