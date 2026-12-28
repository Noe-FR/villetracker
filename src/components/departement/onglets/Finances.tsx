'use client';
import { useMemo, useState } from "react";
import type { DepartementData } from "@/src/types";
import { StatCard } from "@/src/components/Panel/StatCard";
import { AgregatsChart } from "@/src/components/Charts/AgregatsChart";
import { EvolutionChart } from "@/src/components/Charts/EvolutionChart";
import { formatEuro } from "@/src/utils/format";
import { fmt } from "@/src/utils/texte";
import { aLAnnee, derniere, desendettement, famille, repartitionNotes, serie } from "../analyse";
import { BarreNotes } from "../Sections";
import { Bascule, LigneFr, Panel, Vide } from "../ui";

const CHART_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4", "#ec4899", "#84cc16"];

// Mêmes cartes que l'onglet Finances d'une commune
const KEY_STATS = [
  { key: "Recettes de fonctionnement", label: "Recettes fonct.", higherIsBetter: true },
  { key: "Dépenses de fonctionnement", label: "Dépenses fonct.", higherIsBetter: false },
  { key: "Epargne brute", label: "Épargne brute", higherIsBetter: true },
  { key: "Encours de dette", label: "Encours de dette", higherIsBetter: false },
  { key: "Impôts et taxes", label: "Impôts et taxes", higherIsBetter: false },
  { key: "Frais de personnel", label: "Frais de personnel", higherIsBetter: false },
  { key: "Dépenses d'équipement", label: "Dépenses d'équipement", higherIsBetter: true },
  { key: "Dotation globale de fonctionnement", label: "Dotation de l'État (DGF)", higherIsBetter: true },
];

// Séries proposées dans le graphique d'évolution (les 4 premières affichées par défaut)
const EVOLUTION = [
  "Recettes de fonctionnement", "Dépenses de fonctionnement", "Epargne brute",
  "Dépenses d'équipement", "Encours de dette", "Impôts et taxes", "Frais de personnel",
];

export function OngletFinances({ d, annee }: { d: DepartementData; annee: number }) {
  const [mode, setMode] = useState<"eph" | "montant">("eph");
  const ref = derniere(d, "eph:Recettes de fonctionnement", annee);

  const repartition = useMemo(() => {
    if (!ref) return [];
    const eph = famille(d, "eph:", ref.annee);
    const tot = new Map(famille(d, "total:", ref.annee).map((x) => [x.cle, x.valeur]));
    return eph
      .filter((x) => x.valeur > 0 && !["Recettes totales", "Dépenses totales"].includes(x.cle))
      .map((x) => ({ name: x.cle, eph: x.valeur, montant: tot.get(x.cle) ?? 0, ref_eph: x.fr }))
      .sort((a, b) => b.eph - a.eph)
      .slice(0, 12);
  }, [d, ref]);

  const evolution = useMemo(() => EVOLUTION
    .filter((k) => serie(d, `eph:${k}`).length > 1)
    .map((k, i) => ({
      key: k, label: k, color: CHART_COLORS[i % CHART_COLORS.length],
      data: serie(d, `eph:${k}`).map((p) => ({
        annee: p.annee,
        euros_par_habitant: p.valeur,
        montant: aLAnnee(d, `total:${k}`, p.annee),
      })),
      reference: (d.stats[`eph:${k}`]?.fr ?? []).map((p) => ({
        annee: p.annee, euros_par_habitant: p.valeur, montant: null,
      })),
    })), [d]);

  if (!ref) return <Vide label="Pas de données financières pour ce département." />;
  const y = ref.annee;
  const des = desendettement(d, y);
  const sansDette = aLAnnee(d, "communes_sans_dette", y);
  const notes = repartitionNotes(d, y);
  const medScore = derniere(d, "score_median", y);
  const modeBascule = <Bascule options={["eph", "montant"] as const} value={mode} onChange={setMode} label={(m) => (m === "eph" ? "€/hab" : "Total")} />;

  return (
    <div className="space-y-6">
      <div>
        <div className="mb-4 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-[13px] leading-relaxed text-slate-300">
          <span className="font-semibold text-amber-200">À lire avec précaution.</span>{" "}
          Ces montants additionnent les budgets principaux de toutes les communes, puis les divisent par leur
          population totale : ce sont des cumuls, pas des moyennes de communes. Ils n&apos;incluent ni les
          intercommunalités, ni le département, ni les budgets annexes (eau, assainissement…). Un territoire où
          l&apos;intercommunalité exerce beaucoup de compétences (métropole, communauté urbaine) paraît donc moins
          dépensier et moins endetté qu&apos;il ne l&apos;est.
        </div>
        <p className="text-xs text-slate-500 mb-3">Variation {y - 1} → {y}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {KEY_STATS.map(({ key, label, higherIsBetter }) => {
            const eph = aLAnnee(d, `eph:${key}`, y);
            if (eph == null) return null;
            const prev = aLAnnee(d, `eph:${key}`, y - 1);
            const tot = aLAnnee(d, `total:${key}`, y);
            const fr = d.stats[`eph:${key}`]?.fr.find((p) => p.annee === y)?.valeur;
            return (
              <StatCard
                key={key}
                label={label}
                value={formatEuro(eph)}
                unit="/hab"
                subValue={[tot != null ? formatEuro(tot, true) : null, fr != null ? `France ${formatEuro(fr)}/hab` : null].filter(Boolean).join(" · ") || undefined}
                diff={prev ? (eph / prev - 1) * 100 : null}
                higherIsBetter={higherIsBetter}
                size="sm"
              />
            );
          })}
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-sm font-bold text-white">Répartition {y}</h2>
          {modeBascule}
        </div>
        <AgregatsChart data={repartition} mode={mode} referenceLabel="Moyenne France" />
        {mode === "eph" && <p className="mt-2 text-[11px] text-slate-500">Barres grises : moyenne de l&apos;ensemble des communes de France (€/hab).</p>}
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-sm font-bold text-white">Évolution {evolution[0]?.data[0]?.annee}–{evolution[0]?.data.at(-1)?.annee}</h2>
          {modeBascule}
        </div>
        <EvolutionChart series={evolution} mode={mode} referenceLabel="France" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel title={`Comparé à l'ensemble des communes de France (${y})`} source="Source : OFGL / DGCL">
          <LigneFr label="Encours de dette" v={derniere(d, "eph:Encours de dette", y)} format={fmt.eph} />
          <LigneFr label="Impôts et taxes" v={derniere(d, "eph:Impôts et taxes", y)} format={fmt.eph} />
          <LigneFr label="Dépenses de fonctionnement" v={derniere(d, "eph:Dépenses de fonctionnement", y)} format={fmt.eph} />
          <LigneFr label="Frais de personnel" v={derniere(d, "eph:Frais de personnel", y)} format={fmt.eph} />
          <LigneFr label="Dépenses d'équipement" v={derniere(d, "eph:Dépenses d'équipement", y)} format={fmt.eph} />
          <LigneFr label="Épargne brute" v={derniere(d, "eph:Epargne brute", y)} format={fmt.eph} />
          <div className="mt-3 space-y-1.5 text-[13px] leading-relaxed text-slate-400">
            {des?.ans != null && (
              <p>
                Capacité de désendettement : <span className="text-white font-semibold">{fmt.ratio(des.ans)} ans</span>
                {des.fr != null && <> (France : {fmt.ratio(des.fr)} ans)</>} — le temps qu&apos;il faudrait aux communes pour rembourser leur dette avec toute leur épargne brute.
              </p>
            )}
            {sansDette != null && sansDette > 0 && (
              <p>{fmt.nb(sansDette)} commune{sansDette > 1 ? "s n'ont" : " n'a"} aucune dette.</p>
            )}
          </div>
        </Panel>
        {notes && (
          <Panel title={`Santé financière des communes (${notes.annee})`} source="Score VilleTracker sur 100, calculé pour chaque commune">
            <BarreNotes d={d} annee={y} />
            {medScore && (
              <p className="mt-4 text-[13px] leading-relaxed text-slate-400">
                Score médian : <span className="text-white font-semibold">{Math.round(medScore.valeur)}/100</span>
                {medScore.fr != null && <> (France : {Math.round(medScore.fr)}/100)</>}. La moitié des communes du département ont un score supérieur.
              </p>
            )}
          </Panel>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel title="Impôts locaux (taux moyens des communes)" source="Source : DGFiP — moyennes pondérées par les bases d'imposition, sauf mention">
          <LigneFr label="Taxe foncière sur le bâti (taux global)" v={derniere(d, "tfb_global", y)} format={fmt.pct} />
          <LigneFr label="Taxe d'enlèvement des ordures ménagères" v={derniere(d, "teom", y)} format={fmt.pct} />
          <LigneFr label="Foncier non bâti (taux médian)" v={derniere(d, "tfnb_median", y)} format={fmt.pct} />
          <LigneFr label="Taxe d'habitation (résidences secondaires)" v={derniere(d, "th_global", y)} format={fmt.pct} />
          {(() => {
            const p = derniere(d, "pct_communes_teom", y);
            return p ? (
              <p className="mt-3 text-[12px] leading-relaxed text-slate-500">
                La taxe d&apos;ordures ménagères est levée dans {fmt.pct1(p.valeur)} des communes ; les autres financent
                le service autrement (redevance incitative, budget général). Son taux moyen est pondéré par la base du foncier bâti.
              </p>
            ) : null;
          })()}
        </Panel>
        <DetailScore d={d} annee={y} />
      </div>
    </div>
  );
}

// Dimensions du score VilleTracker et leur maximum (cf. utils/financialScore)
const DIMENSIONS = [
  { cle: "d1_solvabilite", label: "Solvabilité", max: 25 },
  { cle: "d2_equilibre", label: "Équilibre opérationnel", max: 25 },
  { cle: "d3_rigidite", label: "Rigidité structurelle", max: 20 },
  { cle: "d4_investissement", label: "Investissement", max: 15 },
  { cle: "d5_autonomie", label: "Autonomie fiscale", max: 10 },
  { cle: "d6_dynamique", label: "Dynamique (N vs N-1)", max: 5 },
];

function DetailScore({ d, annee }: { d: DepartementData; annee: number }) {
  const dims = DIMENSIONS.map((dim) => ({ ...dim, v: derniere(d, `score_dim:${dim.cle}`, annee) }))
    .filter((x) => x.v);
  if (!dims.length) return null;
  return (
    <Panel title={`Détail du score : commune médiane (${dims[0].v!.annee})`} source="Médiane des points obtenus par les communes sur chaque dimension">
      <div className="space-y-2.5">
        {dims.map((dim) => {
          const pct = (dim.v!.valeur / dim.max) * 100;
          return (
            <div key={dim.cle}>
              <div className="flex justify-between text-xs mb-0.5">
                <span className="text-slate-300">{dim.label}</span>
                <span className="tabular-nums">
                  <span className="text-white font-semibold">{fmt.ratio(dim.v!.valeur)}</span>
                  <span className="text-slate-500"> / {dim.max}</span>
                  {dim.v!.fr != null && <span className="text-slate-500"> · France {fmt.ratio(dim.v!.fr)}</span>}
                </span>
              </div>
              <div className="relative h-2 rounded-full bg-slate-800">
                <div className={`absolute inset-y-0 left-0 rounded-full ${pct >= 66 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${pct}%` }} />
                {dim.v!.fr != null && <div className="absolute -top-0.5 h-3 w-0.5 bg-slate-200" style={{ left: `${(dim.v!.fr / dim.max) * 100}%` }} />}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[12px] leading-relaxed text-slate-500">
        Les dimensions les plus faibles indiquent où se concentrent les difficultés des communes du département.
      </p>
    </Panel>
  );
}
