import type { DepartementData } from "@/src/types";
import { fmt } from "@/src/utils/texte";
import { aLAnnee, derniere } from "../analyse";
import { Ligne, LigneFr, Panel, SectionTitle } from "../ui";

// Classes de dureté usuelles (degrés français, °f)
const CLASSES = [
  { cle: "douce", label: "Douce (< 15 °f)", couleur: "#38bdf8" },
  { cle: "moyenne", label: "Moyennement dure (15–25 °f)", couleur: "#22c55e" },
  { cle: "dure", label: "Dure (25–35 °f)", couleur: "#f59e0b" },
  { cle: "tres_dure", label: "Très dure (≥ 35 °f)", couleur: "#ef4444" },
];

function classeDurete(th: number): string {
  if (th < 15) return "douce";
  if (th < 25) return "moyennement dure";
  if (th < 35) return "dure";
  return "très dure";
}

/** Qualité de l'eau du robinet : dureté, nitrates, conformité, autres paramètres. */
export function SectionEau({ d, annee }: { d: DepartementData; annee: number }) {
  const durete = derniere(d, "eau_durete", annee);
  const bact = derniere(d, "eau_conformite_bact", annee);
  if (!durete && !bact) return null;
  const a = durete?.annee ?? bact!.annee;

  const classes = CLASSES.map((c) => ({ ...c, nb: aLAnnee(d, `eau_durete_classe:${c.cle}`, a) ?? 0 }));
  const totalClasses = classes.reduce((s, c) => s + c.nb, 0);
  const mesurees = d.stats.eau_durete?.dept.find((p) => p.annee === a)?.nb ?? null;
  const nitrates = derniere(d, "eau_nitrates", a);
  const nitrMax = aLAnnee(d, "eau_nitrates_max", a);
  const n25 = aLAnnee(d, "eau_communes_nitrates_25", a);
  const n50 = aLAnnee(d, "eau_communes_nitrates_50", a);
  const sous95 = aLAnnee(d, "eau_communes_sous_95", a);
  const chim = aLAnnee(d, "eau_communes_chim_non_conforme", a);

  return (
    <section>
      <SectionTitle
        title={`Eau du robinet (${a})`}
        sub="Contrôle sanitaire des ARS. Valeurs moyennes pondérées par la population des communes mesurées."
      />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {durete && (
          <Panel title="Dureté (calcaire)" source="Source : contrôle sanitaire (ARS)">
            <p className="text-2xl font-bold text-white tabular-nums">{fmt.ratio(durete.valeur)} °f</p>
            <p className="text-xs text-slate-500 mb-3">
              Eau {classeDurete(durete.valeur)} en moyenne
              {durete.fr != null && <> · France {fmt.ratio(durete.fr)} °f</>}
            </p>
            {totalClasses > 0 && (
              <>
                <div className="flex h-3 w-full overflow-hidden rounded-full mb-2">
                  {classes.filter((c) => c.nb > 0).map((c) => (
                    <div key={c.cle} style={{ width: `${(c.nb / totalClasses) * 100}%`, background: c.couleur }} title={c.label} />
                  ))}
                </div>
                {classes.map((c) => (
                  <div key={c.cle} className="flex items-center gap-2 py-0.5 text-xs">
                    <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: c.couleur }} />
                    <span className="flex-1 text-slate-300">{c.label}</span>
                    <span className="tabular-nums text-white">{fmt.nb(c.nb)} commune{c.nb > 1 ? "s" : ""}</span>
                  </div>
                ))}
              </>
            )}
            {mesurees != null && (
              <p className="mt-2 text-[11px] text-slate-500">
                Dureté mesurée dans {fmt.nb(mesurees)} communes sur {fmt.nb(d.nb_communes)} cette année-là.
              </p>
            )}
          </Panel>
        )}
        <Panel title="Nitrates et conformité" source="Limite de qualité : 50 mg/L de nitrates">
          {nitrates && <LigneFr label="Nitrates (moyenne)" v={nitrates} format={(n) => `${fmt.ratio(n)} mg/L`} />}
          {nitrMax != null && <Ligne label="Commune la plus élevée" value={`${fmt.ratio(nitrMax)} mg/L`} />}
          {n25 != null && <Ligne label="Communes ≥ 25 mg/L (vigilance)" value={fmt.nb(n25)} />}
          {n50 != null && <Ligne label="Communes ≥ 50 mg/L (au-delà de la limite)" value={fmt.nb(n50)} />}
          {sous95 != null && <Ligne label="Communes < 95 % conformes (bactériologie)" value={fmt.nb(sous95)} />}
          {chim != null && <Ligne label="Communes avec non-conformités chimiques" value={fmt.nb(chim)} />}
          {bact && <LigneFr label="Conformité bactériologique (moyenne)" v={bact} format={fmt.pct1} />}
        </Panel>
        <Panel title="Autres paramètres (moyennes)" source="Source : contrôle sanitaire (ARS)">
          <LigneFr label="pH" v={derniere(d, "eau_ph", a)} format={(n) => fmt.ratio(n)} />
          <LigneFr label="Calcium" v={derniere(d, "eau_calcium", a)} format={(n) => `${fmt.ratio(n)} mg/L`} />
          <LigneFr label="Sulfates" v={derniere(d, "eau_sulfates", a)} format={(n) => `${fmt.ratio(n)} mg/L`} />
          <LigneFr label="Conductivité" v={derniere(d, "eau_conductivite", a)} format={(n) => `${fmt.nb(n)} µS/cm`} />
          <p className="mt-3 text-[13px] leading-relaxed text-slate-400">
            Une eau dure n&apos;est pas un risque pour la santé, mais entartre les appareils. Le pH réglementaire est compris entre 6,5 et 9.
          </p>
        </Panel>
      </div>
    </section>
  );
}
