import type { DepartementData } from "@/src/types";
import { fmt } from "@/src/utils/texte";
import { AccesSoins } from "../../commune/CadreDeVie";
import { millesimes, repereFrance } from "../cadre";
import { aLAnnee, derniere, derniereAnneeFamille, famille } from "../analyse";
import { BarresVsFrance, Ligne, Panel, Vide } from "../ui";

const CATEGORIES: Record<string, { label: string; couleur: string }> = {
  sante: { label: "Santé", couleur: "#ef4444" },
  education: { label: "Éducation", couleur: "#3b82f6" },
  commerce: { label: "Commerces", couleur: "#f59e0b" },
  services: { label: "Services aux particuliers", couleur: "#8b5cf6" },
  social: { label: "Action sociale", couleur: "#ec4899" },
  loisirs: { label: "Sports, loisirs, culture", couleur: "#10b981" },
  tourisme: { label: "Tourisme", couleur: "#06b6d4" },
  transports: { label: "Transports", couleur: "#84cc16" },
};

export function OngletServices({ d, annee }: { d: DepartementData; annee: number }) {
  return (
    <div className="space-y-8">
      <AccesSoins data={millesimes(d, "apl:", (k) => `apl_${k}`)} reperes={repereFrance(d)} year={annee} rangs={d.rangs} />
      <Equipements d={d} annee={annee} />
    </div>
  );
}

function Equipements({ d, annee }: { d: DepartementData; annee: number }) {
  const a = derniereAnneeFamille(d, "equip:", annee);
  if (a == null) return <Vide label="Pas de données sur les équipements pour ce département." />;
  const pop = d.stats.population?.dept.at(-1)?.valeur;
  const popFr = d.stats.population?.fr.at(-1)?.valeur;
  if (!pop) return <Vide label="Population inconnue pour ce département." />;
  const par10k = (n: number, p?: number | null) => (p ? (n / p) * 10000 : null);

  const cats = famille(d, "equip:", a).sort((x, y) => y.valeur - x.valeur);
  const types = famille(d, "equip_type:", a);

  const lits = derniere(d, "tourisme_lits", annee);

  return (
    <div className="space-y-6">
      {lits && (
        <Panel title={`Hébergement touristique (${lits.annee})`} source="Source : INSEE, capacité des hébergements touristiques">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
            <div>
              <Ligne label="Lits touristiques" value={fmt.nb(lits.valeur)} hint={lits.fr != null && popFr ? `France ${fmt.ratio((lits.fr / popFr) * 100)} pour 100 hab.` : undefined} />
              <Ligne label="Lits pour 100 habitants" value={fmt.ratio((lits.valeur / pop) * 100)} />
            </div>
            <div>
              {aLAnnee(d, "tourisme_hotels", lits.annee) != null && <Ligne label="Hôtels" value={fmt.nb(aLAnnee(d, "tourisme_hotels", lits.annee)!)} />}
              {aLAnnee(d, "tourisme_campings", lits.annee) != null && <Ligne label="Campings" value={fmt.nb(aLAnnee(d, "tourisme_campings", lits.annee)!)} />}
            </div>
          </div>
        </Panel>
      )}
      <Panel title={`Équipements et services pour 10 000 habitants (${a})`} source="Source : INSEE, base permanente des équipements">
        <BarresVsFrance
          format={(n) => fmt.ratio(n)}
          items={cats.map((c) => ({
            label: `${CATEGORIES[c.cle]?.label ?? c.cle} — ${fmt.nb(c.valeur)} équipements`,
            valeur: par10k(c.valeur, pop)!,
            fr: c.fr != null ? par10k(c.fr, popFr) : null,
            couleur: CATEGORIES[c.cle]?.couleur,
          }))}
        />
      </Panel>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {cats.map((c) => {
          const detail = types
            .filter((t) => t.cle.startsWith(`${c.cle}:`))
            .sort((x, y) => y.valeur - x.valeur)
            .slice(0, 8);
          if (!detail.length) return null;
          return (
            <Panel key={c.cle} title={CATEGORIES[c.cle]?.label ?? c.cle}>
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wider text-slate-500">
                    <th className="text-left font-medium pb-1">Type</th>
                    <th className="text-right font-medium pb-1">Nombre</th>
                    <th className="text-right font-medium pb-1">/10k hab</th>
                    <th className="text-right font-medium pb-1">France</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.map((t) => (
                    <tr key={t.cle} className="border-t border-slate-800/60">
                      <td className="py-1 pr-2 text-slate-300">{t.cle.slice(c.cle.length + 1)}</td>
                      <td className="py-1 text-right tabular-nums text-white">{fmt.nb(t.valeur)}</td>
                      <td className="py-1 text-right tabular-nums text-slate-300">{fmt.ratio(par10k(t.valeur, pop)!)}</td>
                      <td className="py-1 text-right tabular-nums text-slate-500">{t.fr != null && popFr ? fmt.ratio(par10k(t.fr, popFr)!) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}
