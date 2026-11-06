import type { DepartementData } from "@/src/types";
import { fmt } from "@/src/utils/texte";
import { aLAnnee, derniere, famille, serie } from "../analyse";
import { BarresVsFrance, Ligne, Panel, SectionTitle, Vide } from "../ui";

const SECTEURS_EMPLOI: Record<string, string> = {
  agriculture: "Agriculture",
  industrie: "Industrie",
  construction: "Construction",
  commerce_services: "Commerce, transports, services",
  public_enseignement_sante: "Administration, enseignement, santé, social",
};

const CSP: Record<string, string> = {
  agriculteurs: "Agriculteurs exploitants",
  artisans_commercants: "Artisans, commerçants, chefs d'entreprise",
  cadres: "Cadres et professions intellectuelles",
  professions_intermediaires: "Professions intermédiaires",
  employes: "Employés",
  ouvriers: "Ouvriers",
};

// Libellés des sections NAF (mêmes que la fiche commune)
const NAF: Record<string, string> = {
  A: "Agriculture, sylviculture et pêche", B: "Industries extractives", C: "Industrie manufacturière",
  D: "Électricité, gaz", E: "Eau, déchets", F: "Construction", G: "Commerce, réparation auto",
  H: "Transports et entreposage", I: "Hébergement et restauration", J: "Information et communication",
  K: "Finance et assurance", L: "Activités immobilières", M: "Activités spécialisées, scientifiques et techniques",
  N: "Services administratifs et de soutien", O: "Administration publique", P: "Enseignement",
  Q: "Santé humaine et action sociale", R: "Arts, spectacles, loisirs", S: "Autres services",
  T: "Ménages employeurs", U: "Activités extra-territoriales",
};

/** Ratio en % de deux comptages, département et France. */
function taux(d: DepartementData, num: string, den: string) {
  const n = derniere(d, num), dn = derniere(d, den);
  if (!n || !dn || !dn.valeur) return null;
  const fr = n.fr != null && dn.fr ? (n.fr / dn.fr) * 100 : null;
  const v = (n.valeur / dn.valeur) * 100;
  return { annee: n.annee, valeur: v, fr, ecart: fr ? (v / fr - 1) * 100 : null, rang: null };
}

function Emploi({ d }: { d: DepartementData }) {
  const chomage = taux(d, "emploi_chomeurs", "emploi_actifs");
  if (!chomage) return null;
  const activite = taux(d, "emploi_actifs", "emploi_pop1564");
  const emploi = taux(d, "emploi_actifs_occupes", "emploi_pop1564");
  const jeunes = taux(d, "emploi_chomeurs_1524", "emploi_actifs_1524");
  const salaries = taux(d, "emploi_salaries", "emploi_total_p");
  const emplois = derniere(d, "emploi_sur_place");
  const actifsOcc = derniere(d, "emploi_actifs_occupes");

  const secteurs = famille(d, "emploi_secteur:", chomage.annee);
  const totSect = secteurs.reduce((s, x) => s + x.valeur, 0);
  const totSectFr = secteurs.reduce((s, x) => s + (x.fr ?? 0), 0);
  const csp = famille(d, "csp_actifs:", chomage.annee);
  const totCsp = derniere(d, "csp_actifs_total");

  const ligne = (label: string, v: ReturnType<typeof taux>) => v && (
    <Ligne label={label} value={fmt.pct1(v.valeur)} hint={v.fr != null ? `France ${fmt.pct1(v.fr)}` : undefined} />
  );

  return (
    <section>
      <SectionTitle
        title={`Emploi (recensement ${chomage.annee})`}
        sub="Taux calculés sur l'ensemble des habitants de 15 à 64 ans du département (sommes des communes)"
      />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel title="Activité et chômage" source="Source : INSEE, recensement — chômage au sens du recensement (déclaratif)">
          {ligne("Taux de chômage", chomage)}
          {ligne("Chômage des 15-24 ans", jeunes)}
          {ligne("Taux d'activité", activite)}
          {ligne("Taux d'emploi", emploi)}
          {emplois && actifsOcc && (
            <Ligne label="Emplois pour 100 actifs occupés résidents" value={fmt.ratio((emplois.valeur / actifsOcc.valeur) * 100)} />
          )}
          {ligne("Part de salariés dans les emplois", salaries)}
          <p className="mt-3 text-[12px] leading-relaxed text-slate-500">
            Le chômage du recensement est déclaré par les habitants : il est plus élevé que le taux du BIT publié chaque trimestre.
          </p>
        </Panel>
        {totSect > 0 && (
          <Panel title="Emplois par secteur" source="Emplois situés dans le département">
            <BarresVsFrance
              format={fmt.pct1} max={100}
              items={secteurs.sort((a, b) => b.valeur - a.valeur).map((s) => ({
                label: SECTEURS_EMPLOI[s.cle] ?? s.cle,
                valeur: (s.valeur / totSect) * 100,
                fr: s.fr != null && totSectFr ? (s.fr / totSectFr) * 100 : null,
              }))}
            />
            {emplois && <p className="mt-3 text-xs text-slate-500">{fmt.nb(emplois.valeur)} emplois au total</p>}
          </Panel>
        )}
        {totCsp && csp.length > 0 && (
          <Panel title="Catégories socio-professionnelles" source="Actifs de 15 à 64 ans résidant dans le département">
            <BarresVsFrance
              format={fmt.pct1} max={50}
              items={csp.sort((a, b) => b.valeur - a.valeur).map((c) => ({
                label: CSP[c.cle] ?? c.cle,
                valeur: (c.valeur / totCsp.valeur) * 100,
                fr: c.fr != null && totCsp.fr ? (c.fr / totCsp.fr) * 100 : null,
              }))}
            />
          </Panel>
        )}
      </div>
    </section>
  );
}

function Entreprises({ d }: { d: DepartementData }) {
  const actifs = derniere(d, "sirene_actifs");
  if (!actifs) return null;
  const pop = d.stats.population?.dept.at(-1)?.valeur;
  const popFr = d.stats.population?.fr.at(-1)?.valeur;
  const employeurs = aLAnnee(d, "sirene_employeurs", actifs.annee);
  const sections = famille(d, "sirene_actifs:", actifs.annee).sort((a, b) => b.valeur - a.valeur);
  const creations = serie(d, "sirene_creations");
  // France ramenée à la même base que le département la première année
  const frCrea = d.stats.sirene_creations?.fr ?? [];
  const fr0 = frCrea.find((p) => p.annee === creations[0]?.annee)?.valeur;
  const refCrea = fr0
    ? creations.map((c) => {
        const f = frCrea.find((p) => p.annee === c.annee)?.valeur;
        return f != null ? (f / fr0) * creations[0].valeur : null;
      })
    : [];
  const maxCrea = Math.max(...creations.map((c) => c.valeur), ...refCrea.filter((v): v is number => v != null), 1);

  return (
    <section>
      <SectionTitle title="Entreprises et établissements" sub="Répertoire SIRENE de l'INSEE" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel title="Établissements actifs" source="Source : INSEE, SIRENE">
          <p className="text-2xl font-bold text-white tabular-nums">{fmt.nb(actifs.valeur)}</p>
          {pop && (
            <p className="text-xs text-slate-500 mb-3">
              soit {fmt.ratio((actifs.valeur / pop) * 1000)} pour 1 000 habitants
              {actifs.fr != null && popFr && <> · France {fmt.ratio((actifs.fr / popFr) * 1000)}</>}
            </p>
          )}
          {employeurs != null && (
            <Ligne label="dont établissements employeurs" value={`${fmt.nb(employeurs)} (${fmt.pct1((employeurs / actifs.valeur) * 100)})`} />
          )}
          <p className="mt-3 text-[12px] leading-relaxed text-slate-500">
            Le répertoire compte tous les établissements déclarés actifs, y compris les micro-entreprises et
            ceux sans salarié : le total est bien plus élevé que le nombre d&apos;entreprises « visibles ».
          </p>
        </Panel>
        {creations.length > 1 && (
          <Panel title="Créations d'établissements par an" source="Source : INSEE, SIRENE (date de création)">
            <div className="relative flex items-end gap-1 h-36">
              {refCrea.length > 0 && (
                <svg className="absolute inset-x-0 top-0 h-[calc(100%-16px)] w-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                  <polyline
                    fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeDasharray="4 3" vectorEffect="non-scaling-stroke"
                    points={refCrea.map((v, i) => v == null ? null : `${((i + 0.5) / creations.length) * 100},${100 - (v / maxCrea) * 100}`).filter(Boolean).join(" ")}
                  />
                </svg>
              )}
              {creations.map((c) => (
                <div key={c.annee} className="flex-1 flex flex-col items-center justify-end h-full" title={`${c.annee} : ${fmt.nb(c.valeur)}`}>
                  <div className="w-full rounded-t bg-blue-500/80" style={{ height: `${(c.valeur / maxCrea) * 100}%` }} />
                  <span className="mt-1 text-[9px] text-slate-500 tabular-nums">{String(c.annee).slice(2)}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {fmt.nb(creations.at(-1)!.valeur)} créations en {creations.at(-1)!.annee}
              {creations.length > 5 && <> ({fmt.ecart((creations.at(-1)!.valeur / creations.at(-6)!.valeur - 1) * 100)} en 5 ans)</>}
            </p>
            {refCrea.length > 0 && (
              <p className="text-[11px] text-slate-500 flex items-center gap-2 mt-1">
                <span className="inline-block w-6 border-t-2 border-dashed border-slate-300" />
                France, ramenée au même niveau la première année
              </p>
            )}
          </Panel>
        )}
        {sections.length > 0 && (
          <Panel title="Établissements par secteur" source="Sections de la nomenclature d'activités (NAF)">
            <BarresVsFrance
              format={fmt.pct1}
              items={sections.slice(0, 10).map((s) => ({
                label: NAF[s.cle] ?? s.cle,
                valeur: (s.valeur / actifs.valeur) * 100,
                fr: s.fr != null && actifs.fr ? (s.fr / actifs.fr) * 100 : null,
              }))}
            />
          </Panel>
        )}
      </div>
    </section>
  );
}

export function OngletEconomie({ d }: { d: DepartementData }) {
  if (!d.stats.emploi_actifs && !d.stats.sirene_actifs) {
    return <Vide label="Pas de données économiques pour ce département." />;
  }
  return (
    <div className="space-y-8">
      <Emploi d={d} />
      <Entreprises d={d} />
    </div>
  );
}
