'use client';
import { useState } from "react";
import type { DepartementData, ResultatCandidat } from "@/src/types";
import { fmt } from "@/src/utils/texte";
import { aLAnnee, derniere, derniereAnneeFamille, famille } from "../analyse";
import { BLOCS, nuance, type Bloc } from "../nuances";
import { Bascule, BarresVsFrance, Ligne, LigneFr, Panel, SectionTitle, Vide } from "../ui";

function Candidats({ dept, fr, max = 8 }: { dept: ResultatCandidat[]; fr: ResultatCandidat[]; max?: number }) {
  const autres = dept.slice(max).reduce((s, c) => s + c.pct, 0);
  return (
    <>
      <BarresVsFrance
        format={fmt.pct1}
        items={dept.slice(0, max).map((c) => ({
          label: c.candidat, valeur: c.pct, fr: fr.find((x) => x.candidat === c.candidat)?.pct ?? null,
        }))}
      />
      {autres > 0.05 && <p className="mt-2 text-[11px] text-slate-500">Autres candidats : {fmt.pct1(autres)}</p>}
    </>
  );
}

function Presidentielles({ d }: { d: DepartementData }) {
  const annees = d.presidentielles.map((p) => p.annee);
  const [annee, setAnnee] = useState(annees[0]);
  const p = d.presidentielles.find((x) => x.annee === annee);
  if (!p) return null;
  const participation = (tour: string) => {
    const v = aLAnnee(d, `participation:${tour}`, annee);
    const fr = d.stats[`participation:${tour}`]?.fr.find((x) => x.annee === annee)?.valeur;
    return v != null ? ` — participation ${fmt.pct1(v)}${fr != null ? ` (France ${fmt.pct1(fr)})` : ""}` : "";
  };
  return (
    <section>
      <SectionTitle
        title="Élection présidentielle"
        sub="Résultats cumulés des communes du département, en % des suffrages exprimés. Le trait blanc marque le score national."
        right={<Bascule options={annees} value={annee} onChange={setAnnee} />}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {p.tours.t1 && (
          <Panel title={`1er tour ${annee}${participation("t1")}`} source="Source : ministère de l'Intérieur">
            <Candidats dept={p.tours.t1.dept} fr={p.tours.t1.fr} />
          </Panel>
        )}
        {p.tours.t2 && (
          <Panel title={`2nd tour ${annee}${participation("t2")}`} source="Source : ministère de l'Intérieur">
            <Candidats dept={p.tours.t2.dept} fr={p.tours.t2.fr} />
          </Panel>
        )}
      </div>
      <ParticipationHistorique d={d} />
    </section>
  );
}

function ParticipationHistorique({ d }: { d: DepartementData }) {
  const lignes = (d.stats["participation:t1"]?.dept ?? []).map((p) => ({
    annee: p.annee,
    t1: p.valeur,
    t1fr: d.stats["participation:t1"]?.fr.find((x) => x.annee === p.annee)?.valeur ?? null,
    t2: aLAnnee(d, "participation:t2", p.annee),
  }));
  if (lignes.length < 2) return null;
  return (
    <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900">
      <table className="w-full min-w-[480px] text-sm">
        <thead>
          <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-800">
            <th className="px-4 py-2 text-left font-medium">Participation</th>
            {lignes.map((l) => <th key={l.annee} className="px-3 py-2 text-right font-medium">{l.annee}</th>)}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          <tr className="border-b border-slate-800/60">
            <td className="px-4 py-2 text-slate-400 text-xs">1er tour</td>
            {lignes.map((l) => <td key={l.annee} className="px-3 py-2 text-right text-white">{fmt.pct1(l.t1)}</td>)}
          </tr>
          <tr className="border-b border-slate-800/60">
            <td className="px-4 py-2 text-slate-400 text-xs">1er tour — France</td>
            {lignes.map((l) => <td key={l.annee} className="px-3 py-2 text-right text-slate-500">{l.t1fr != null ? fmt.pct1(l.t1fr) : "—"}</td>)}
          </tr>
          <tr>
            <td className="px-4 py-2 text-slate-400 text-xs">2nd tour</td>
            {lignes.map((l) => <td key={l.annee} className="px-3 py-2 text-right text-white">{l.t2 != null ? fmt.pct1(l.t2) : "—"}</td>)}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function Municipales({ d }: { d: DepartementData }) {
  const annees = [...new Set(
    Object.entries(d.stats).filter(([k]) => k.startsWith("muni_communes:")).flatMap(([, s]) => s.dept.map((p) => p.annee)),
  )].sort((a, b) => b - a);
  const [annee, setAnnee] = useState(annees[0]);
  if (!annees.length) return null;

  const communes = famille(d, "muni_communes:", annee);
  const pops = new Map(famille(d, "muni_population:", annee).map((x) => [x.cle, x.valeur]));
  const totalCommunes = communes.reduce((s, c) => s + c.valeur, 0);
  const totalPop = [...pops.values()].reduce((s, v) => s + v, 0);

  // Agrégation par bloc politique
  const blocs = new Map<Bloc, { communes: number; pop: number }>();
  for (const c of communes) {
    const b = nuance(c.cle).bloc;
    const cur = blocs.get(b) ?? { communes: 0, pop: 0 };
    blocs.set(b, { communes: cur.communes + c.valeur, pop: cur.pop + (pops.get(c.cle) ?? 0) });
  }
  const ordre = (Object.keys(BLOCS) as Bloc[]).filter((b) => blocs.has(b));
  const participation = derniere(d, "participation_muni:t1", annee);

  return (
    <section>
      <SectionTitle
        title="Élections municipales"
        sub="Nuance de la liste arrivée en tête dans chaque commune (le plus de sièges au conseil municipal)"
        right={<Bascule options={annees} value={annee} onChange={setAnnee} />}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel title={`Couleur politique des communes (${annee})`} source="Source : ministère de l'Intérieur">
          {(["communes", "pop"] as const).map((k) => (
            <div key={k} className="mb-4">
              <p className="text-[11px] text-slate-500 mb-1">{k === "communes" ? "En nombre de communes" : "En population gouvernée"}</p>
              <div className="flex h-4 w-full overflow-hidden rounded-full">
                {ordre.map((b) => {
                  const v = blocs.get(b)![k];
                  const tot = k === "communes" ? totalCommunes : totalPop;
                  return tot ? <div key={b} style={{ width: `${(v / tot) * 100}%`, background: BLOCS[b].couleur }} title={BLOCS[b].label} /> : null;
                })}
              </div>
            </div>
          ))}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
            {ordre.map((b) => {
              const v = blocs.get(b)!;
              return (
                <div key={b} className="flex items-center gap-2 py-1 text-xs">
                  <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: BLOCS[b].couleur }} />
                  <span className="flex-1 text-slate-300">{BLOCS[b].label}</span>
                  <span className="tabular-nums text-white">{fmt.nb(v.communes)}</span>
                  <span className="tabular-nums text-slate-500 w-12 text-right">{totalPop ? fmt.pct1((v.pop / totalPop) * 100) : ""}</span>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] text-slate-500">Nombre de communes · part de la population</p>
        </Panel>
        <Panel title={`Détail des nuances (${annee})`} source="Source : ministère de l'Intérieur">
          <div className="space-y-1">
            {communes
              .filter((c) => nuance(c.cle).bloc !== "non_classe")
              .sort((a, b) => b.valeur - a.valeur)
              .map((c) => (
                <div key={c.cle} className="flex items-center gap-2 text-xs py-0.5">
                  <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: BLOCS[nuance(c.cle).bloc].couleur }} />
                  <span className="flex-1 text-slate-300">{nuance(c.cle).label}</span>
                  <span className="tabular-nums text-white">{fmt.nb(c.valeur)} commune{c.valeur > 1 ? "s" : ""}</span>
                </div>
              ))}
          </div>
          {participation && (
            <p className="mt-3 text-[13px] text-slate-400">
              Participation au 1er tour : <span className="text-white font-semibold">{fmt.pct1(participation.valeur)}</span>
              {participation.fr != null && <> (France {fmt.pct1(participation.fr)})</>}.
            </p>
          )}
        </Panel>
      </div>
    </section>
  );
}

function Alternance({ d }: { d: DepartementData }) {
  const bascules = derniere(d, "muni_bascules");
  const comparables = derniere(d, "muni_comparables");
  if (!comparables) return null;
  const nb = bascules?.valeur ?? 0;
  const flux = famille(d, "muni_bascule:", comparables.annee)
    .map((f) => {
      const [de, vers] = f.cle.split(">") as [Bloc, Bloc];
      return { de, vers, nb: f.valeur };
    })
    .sort((a, b) => b.nb - a.nb);
  const annees = [...new Set(
    Object.entries(d.stats).filter(([k]) => k.startsWith("muni_communes:")).flatMap(([, s]) => s.dept.map((p) => p.annee)),
  )].sort((a, b) => a - b);
  const precedente = annees.filter((a) => a < comparables.annee).at(-1);
  return (
    <Panel title={`Alternance${precedente ? ` ${precedente} → ${comparables.annee}` : ""}`} source="Communes dont la liste en tête a une étiquette connue aux deux scrutins">
      <p className="text-2xl font-bold text-white tabular-nums">
        {fmt.nb(nb)} <span className="text-sm font-semibold text-slate-400">commune{nb > 1 ? "s ont" : " a"} changé de bord</span>
      </p>
      <p className="text-xs text-slate-500 mb-3">
        sur {fmt.nb(comparables.valeur)} comparables ({fmt.pct1((nb / comparables.valeur) * 100)})
        {bascules?.fr != null && comparables.fr ? ` · France ${fmt.pct1((bascules.fr / comparables.fr) * 100)}` : ""}
      </p>
      <div className="space-y-1">
        {flux.slice(0, 8).map((f) => (
          <div key={`${f.de}>${f.vers}`} className="flex items-center gap-2 text-xs">
            <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: BLOCS[f.de]?.couleur }} />
            <span className="text-slate-400">{BLOCS[f.de]?.label ?? f.de}</span>
            <span className="text-slate-600">→</span>
            <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: BLOCS[f.vers]?.couleur }} />
            <span className="flex-1 text-slate-300">{BLOCS[f.vers]?.label ?? f.vers}</span>
            <span className="tabular-nums text-white">{fmt.nb(f.nb)}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[12px] leading-relaxed text-slate-500">
        Les petites communes, dont les listes n&apos;ont pas d&apos;étiquette, ne sont pas comptées.
      </p>
    </Panel>
  );
}

function Elus({ d }: { d: DepartementData }) {
  const conseillers = derniere(d, "nb_conseillers");
  if (!conseillers) return null;
  const adjoints = derniere(d, "nb_adjoints");
  const aCsp = derniereAnneeFamille(d, "maires_csp:");
  const csp = aCsp != null ? famille(d, "maires_csp:", aCsp).sort((a, b) => b.valeur - a.valeur) : [];
  const totalMaires = csp.reduce((s, c) => s + c.valeur, 0);
  const totalMairesFr = csp.reduce((s, c) => s + (c.fr ?? 0), 0);
  return (
    <section>
      <SectionTitle title="Élus municipaux en fonction" sub={`Répertoire national des élus, ${conseillers.annee}`} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel title="Conseils municipaux" source="Source : Répertoire national des élus">
          <Ligne label="Conseillers municipaux" value={fmt.nb(conseillers.valeur)} />
          {adjoints && <Ligne label="dont adjoints au maire" value={fmt.nb(adjoints.valeur)} />}
          <Ligne label="Élus par commune (moyenne)" value={fmt.ratio(conseillers.valeur / d.nb_communes)} />
          <LigneFr label="Âge moyen des élus" v={derniere(d, "age_moyen_elus")} format={(n) => `${fmt.ratio(n)} ans`} />
          <LigneFr label="Élus de moins de 40 ans" v={derniere(d, "pct_elus_moins_40")} format={fmt.pct1} />
        </Panel>
        <Panel title="Parité" source="Source : Répertoire national des élus">
          <BarresVsFrance
            format={fmt.pct1} max={60}
            items={[
              { cle: "pct_elus_femmes", label: "Conseillères municipales" },
              { cle: "pct_adjointes", label: "Adjointes au maire" },
              { cle: "pct_maires_femmes", label: "Femmes maires" },
            ].flatMap((x) => {
              const v = derniere(d, x.cle);
              return v ? [{ label: x.label, valeur: v.valeur, fr: v.fr, couleur: "#ec4899" }] : [];
            })}
          />
          <p className="mt-3 text-[13px] leading-relaxed text-slate-400">
            La parité est imposée sur les listes municipales, pas pour la fonction de maire : l&apos;écart entre conseillères et femmes maires le montre.
          </p>
        </Panel>
        {csp.length > 0 && (
          <Panel title="Profession des maires" source="Source : Répertoire national des élus">
            <BarresVsFrance
              format={fmt.pct1}
              items={csp.slice(0, 8).map((c) => ({
                label: c.cle,
                valeur: (c.valeur / totalMaires) * 100,
                fr: c.fr != null && totalMairesFr ? (c.fr / totalMairesFr) * 100 : null,
              }))}
            />
            <LigneFr label="Âge moyen des maires" v={derniere(d, "age_moyen_maires")} format={(n) => `${fmt.ratio(n)} ans`} />
          </Panel>
        )}
      </div>
    </section>
  );
}

export function OngletElections({ d }: { d: DepartementData }) {
  if (!d.presidentielles.length && !d.stats.nb_conseillers) {
    return <Vide label="Pas de données électorales pour ce département." />;
  }
  return (
    <div className="space-y-8">
      <Presidentielles d={d} />
      <Municipales d={d} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4"><Alternance d={d} /></div>
      <Elus d={d} />
    </div>
  );
}
