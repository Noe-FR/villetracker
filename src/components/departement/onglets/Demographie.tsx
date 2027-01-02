'use client';
import type { DepartementData } from "@/src/types";
import { fmt } from "@/src/utils/texte";
import { Demenagements, FamillesMenages, type DemenagementsData } from "../../commune/CadreDeVie";
import { millesimes, repereFrance, useCadre } from "../cadre";
import { Diplomes } from "../Diplomes";
import { aLAnnee, derniere, derniereAnneeFamille, evolutionPopulation, famille, serie } from "../analyse";
import { CourbePopulation } from "../Sections";
import { BarresVsFrance, Ligne, LigneFr, Panel, SectionTitle, Vide } from "../ui";

export function OngletDemographie({ d, annee }: { d: DepartementData; annee: number }) {
  const demenagements = useCadre<DemenagementsData>(d.code, "demenagements");
  return (
    <div className="space-y-8">
      <Habitants d={d} annee={annee} />
      <Diplomes d={d} annee={annee} />
      <FamillesMenages data={millesimes(d, "men:")} reperes={repereFrance(d)} year={annee} />
      {demenagements.etat === "charge"
        ? <div className="h-64 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse" />
        : !demenagements.data?.annee ? <Vide label="Déménagements : l'INSEE ne publie pas ces chiffres pour ce département." />
        : <Demenagements data={demenagements.data} nom={d.nom ?? d.code} year={annee} departement />}
    </div>
  );
}

function Habitants({ d, annee }: { d: DepartementData; annee: number }) {
  const points = serie(d, "population");
  const pop = derniere(d, "population", annee);
  if (!pop) return <Vide label="Pas de données démographiques pour ce département." />;
  const evo = evolutionPopulation(d);
  const nais = derniere(d, "naissances", annee);
  const dec = nais ? aLAnnee(d, "deces", nais.annee) : null;
  const rp = derniere(d, "residences_principales", annee);
  const rs = rp ? aLAnnee(d, "residences_secondaires", rp.annee) : null;
  const vac = rp ? aLAnnee(d, "logements_vacants", rp.annee) : null;
  const total = rp && rs != null && vac != null ? rp.valeur + rs + vac : null;

  // Répartition par âge (parts pondérées par la population des communes)
  const aAge = derniereAnneeFamille(d, "age:", annee);
  const ORDRE_AGE: Record<string, string> = {
    pct_0_14: "0-14 ans", pct_15_29: "15-29 ans", pct_30_44: "30-44 ans",
    pct_45_59: "45-59 ans", pct_60_74: "60-74 ans", pct_75_plus: "75 ans et plus",
  };
  const ages = aAge != null
    ? Object.keys(ORDRE_AGE).flatMap((k) => famille(d, "age:", aAge).filter((x) => x.cle === k))
    : [];
  const v0_14 = ages.find((a) => a.cle === "pct_0_14");
  const v60 = ages.filter((a) => a.cle === "pct_60_74" || a.cle === "pct_75_plus");
  const seniors = v0_14 && v60.length === 2 ? (v60[0].valeur + v60[1].valeur) / v0_14.valeur * 100 : null;
  const seniorsFr = v0_14?.fr && v60.every((x) => x.fr != null) ? (v60[0].fr! + v60[1].fr!) / v0_14.fr * 100 : null;

  return (
    <div className="space-y-6">
      <section>
        <SectionTitle
          title="Population"
          sub={`Recensements de ${points[0]?.annee} à ${points.at(-1)?.annee} (INSEE), communes dans leurs limites actuelles`}
        />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className={`${nais ? "lg:col-span-2" : "lg:col-span-3"} bg-slate-900 border border-slate-800 rounded-2xl p-5`}>
            <h3 className="text-sm font-semibold text-white mb-2">Évolution de la population</h3>
            <CourbePopulation points={points} reference={d.stats.population?.fr} />
            {d.stats.population?.fr.length ? (
              <p className="text-[11px] text-slate-500 flex items-center gap-2 mt-1">
                <span className="inline-block w-6 border-t-2 border-dashed border-slate-400" />
                France, ramenée au même point de départ : au-dessus de la courbe bleue, la France a grandi plus vite.
              </p>
            ) : null}
            {evo && (
              <p className="mt-2 text-[13px] text-slate-400">
                {evo.pct >= 0 ? "+" : "−"}{fmt.ratio(Math.abs(evo.pct))} % entre {evo.de} et {evo.a}
                {evo.fr != null && <> (France : {fmt.ecart(evo.fr)})</>}.
              </p>
            )}
          </div>
          {nais && (
          <Panel title={`Naissances et décès${nais ? ` (${nais.annee})` : ""}`} source="Source : INSEE, état civil">
              {nais && <Ligne label="Naissances" value={fmt.nb(nais.valeur)} />}
              {dec != null && <Ligne label="Décès" value={fmt.nb(dec)} />}
              {nais && dec != null && (
                <Ligne label="Solde naturel" value={`${nais.valeur - dec >= 0 ? "+" : "−"}${fmt.nb(Math.abs(nais.valeur - dec))}`} />
              )}
              {nais && (
                <p className="mt-3 text-[13px] leading-relaxed text-slate-400">
                  Taux de natalité : {fmt.ratio((nais.valeur / pop.valeur) * 1000)} ‰
                  {dec != null && <> · mortalité : {fmt.ratio((dec / pop.valeur) * 1000)} ‰</>}
                </p>
              )}
            </Panel>
          )}
        </div>
      </section>

      {ages.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Panel title={`Répartition par âge (${aAge})`} source="Source : INSEE, recensement — parts pondérées par la population des communes" className="lg:col-span-2">
            <BarresVsFrance format={fmt.pct1} max={30}
              items={ages.map((a) => ({ label: ORDRE_AGE[a.cle], valeur: a.valeur, fr: a.fr, couleur: "#8b5cf6" }))} />
          </Panel>
          <Panel title="Vieillissement et immigration" source="Source : INSEE, recensement">
            {seniors != null && (
              <Ligne label="60 ans et plus pour 100 moins de 15 ans" value={fmt.ratio(seniors)} hint={seniorsFr != null ? `France ${fmt.ratio(seniorsFr)}` : undefined} />
            )}
            <LigneFr label="Immigrés" v={derniere(d, "pct_immigres", annee)} format={fmt.pct1} />
            <LigneFr label="Étrangers" v={derniere(d, "pct_etrangers", annee)} format={fmt.pct1} />
            <p className="mt-3 text-[12px] leading-relaxed text-slate-500">
              Immigré : né étranger à l&apos;étranger (il peut être devenu français). Étranger : n&apos;a pas la
              nationalité française. Parts moyennes des communes, pondérées par leur population.
            </p>
          </Panel>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Panel title="Âge" source="Source : INSEE, recensement — parts et âge moyens pondérés par la population des communes">
          <LigneFr label="Âge moyen" v={derniere(d, "age_moyen", annee)} format={(n) => `${fmt.ratio(n)} ans`} />
          <LigneFr label="Moins de 15 ans" v={derniere(d, "pct_0_14", annee)} format={fmt.pct1} />
          <LigneFr label="60 ans et plus" v={derniere(d, "pct_60_plus", annee)} format={fmt.pct1} />
        </Panel>
        <Panel title="Revenus" source="Source : INSEE, Filosofi">
          <LigneFr label="Revenu médian (moyenne des communes)" v={derniere(d, "revenu_median", annee)} format={fmt.eur} />
          <LigneFr label="Taux de pauvreté (moyen)" v={derniere(d, "taux_pauvrete", annee)} format={fmt.pct1} />
          <p className="mt-3 text-[13px] leading-relaxed text-slate-400">
            Ce ne sont pas les valeurs officielles du département : ce sont les moyennes des médianes
            et des taux de chaque commune, pondérées par leur nombre de ménages. L&apos;INSEE ne publie
            pas ces chiffres pour les plus petites communes (secret statistique), qui sont donc absentes du calcul.
          </p>
        </Panel>
        <Panel title={`Logement${rp ? ` (${rp.annee})` : ""}`} source="Source : INSEE, recensement — parts pondérées par le nombre de résidences principales">
          <LigneFr label="Propriétaires" v={derniere(d, "pct_proprietaires", annee)} format={fmt.pct1} />
          <LigneFr label="Locataires HLM" v={derniere(d, "pct_hlm", annee)} format={fmt.pct1} />
          {total ? (
            <>
              <Ligne label="Logements" value={fmt.nb(total)} />
              <Ligne label="Résidences secondaires" value={fmt.pct1((rs! / total) * 100)} />
              <Ligne label="Logements vacants" value={fmt.pct1((vac! / total) * 100)} />
            </>
          ) : null}
        </Panel>
      </div>
    </div>
  );
}
