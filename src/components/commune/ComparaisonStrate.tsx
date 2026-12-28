'use client';
import type { CommuneComparison, ComparisonItem } from "@/src/types";
import { formatEuro } from "@/src/utils/format";
import { fmt } from "@/src/utils/texte";
import { SectionTitle } from "../ui/kit";

/**
 * Onglet « Comparaison » d'une fiche commune : la commune face aux communes
 * de même taille (même présentation que la comparaison des départements) —
 * score, atouts / points faibles, une piste par agrégat (zone des 80 % de
 * communes, moyenne, commune), tableau complet replié.
 */

type Sens = "haut" | "bas" | null;

// Agrégats où l'on peut dire ce qui est « mieux » (comptés dans le score).
// Les autres (recettes, dotations, impôts…) sont affichés sans verdict.
const SENS: Record<string, Sens> = {
  "Encours de dette": "bas",
  "Annuité de la dette": "bas",
  "Charges financières": "bas",
  "Epargne brute": "haut",
  "Epargne nette": "haut",
  "Dépenses d'équipement": "haut",
  "Frais de personnel": "bas",
  "Dépenses de fonctionnement": "bas",
  "Achats et charges externes": "bas",
};

// Agrégats montrés en pistes (les plus parlants), dans cet ordre
const PISTES = [
  "Encours de dette", "Epargne brute", "Dépenses d'équipement", "Dépenses de fonctionnement",
  "Frais de personnel", "Impôts et taxes", "Impôts locaux", "Recettes de fonctionnement",
  "Dotation globale de fonctionnement", "Annuité de la dette", "Charges financières", "Epargne nette",
];

const SEUIL_EGALITE = 3;

interface Ligne {
  c: ComparisonItem;
  sens: Sens;
  verdict: "mieux" | "moins" | "egal" | "neutre";
}

function verdict(c: ComparisonItem): Ligne {
  const sens = SENS[c.agregat] ?? null;
  const e = c.diff_pct;
  const v: Ligne["verdict"] = !sens || e == null ? "neutre"
    : Math.abs(e) < SEUIL_EGALITE ? "egal"
    : (sens === "haut" ? e > 0 : e < 0) ? "mieux" : "moins";
  return { c, sens, verdict: v };
}

/** « parmi les 10 % les plus élevées » quand le rang est extrême */
function positionTexte(c: ComparisonItem): string | null {
  if (!c.nb_communes || c.nb_communes < 20) return null;
  const r = c.rang / c.nb_communes;
  if (r <= 0.1) return "parmi les 10 % les plus élevées";
  if (r >= 0.9) return "parmi les 10 % les plus basses";
  return null;
}

function Piste({ l }: { l: Ligne }) {
  const { c } = l;
  const p10 = c.p10_tranche, p90 = c.p90_tranche;
  // Échelle : de part et d'autre de la zone p10–p90, en incluant la commune et la moyenne
  const vals = [c.commune_eph, c.moyenne_tranche, ...(p10 != null ? [p10] : []), ...(p90 != null ? [p90] : [])];
  const span = Math.max(...vals) - Math.min(...vals) || Math.abs(c.moyenne_tranche) || 1;
  const min = Math.min(...vals) - span * 0.08, max = Math.max(...vals) + span * 0.08;
  const pos = (v: number) => ((v - min) / (max - min)) * 100;
  const couleur = l.verdict === "mieux" ? "bg-emerald-400 ring-emerald-400/30"
    : l.verdict === "moins" ? "bg-rose-400 ring-rose-400/30"
    : l.verdict === "egal" ? "bg-slate-300 ring-slate-300/30" : "bg-blue-400 ring-blue-400/30";
  const sensTxt = l.sens === "haut" ? "plus haut = mieux" : l.sens === "bas" ? "plus bas = mieux" : "ni mieux ni moins bien";
  const position = positionTexte(c);
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_7rem_5.5rem] items-center gap-x-4 gap-y-1 py-2.5">
      <div className="min-w-0">
        <p className="text-sm text-slate-200 truncate">{c.agregat}</p>
        <p className="text-[10px] text-slate-500">{sensTxt}{position ? ` · ${position}` : ""}</p>
      </div>
      <div className="relative h-7" aria-hidden>
        <div className="absolute top-1/2 inset-x-0 h-1 -translate-y-1/2 rounded-full bg-slate-800" />
        {p10 != null && p90 != null && (
          <div className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-slate-600/60"
            style={{ left: `${pos(p10)}%`, width: `${Math.max(pos(p90) - pos(p10), 1)}%` }}
            title={`80 % des communes de même taille : ${formatEuro(p10)} à ${formatEuro(p90)}/hab`} />
        )}
        <div className="absolute top-0.5 bottom-0.5 w-0.5 bg-slate-100/80 rounded" style={{ left: `${pos(c.moyenne_tranche)}%` }}
          title={`Moyenne : ${formatEuro(c.moyenne_tranche)}/hab`} />
        <div className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-4 border-2 border-slate-900 ${couleur}`}
          style={{ left: `${pos(c.commune_eph)}%` }} />
      </div>
      <p className="text-sm font-semibold text-white tabular-nums sm:text-right">
        {formatEuro(c.commune_eph)}<span className="text-[10px] text-slate-500 font-normal">/hab</span>
      </p>
      <p className={`text-xs tabular-nums sm:text-right ${
        l.verdict === "mieux" ? "text-emerald-300" : l.verdict === "moins" ? "text-rose-300" : "text-slate-400"}`}>
        {c.diff_pct != null ? fmt.ecart(c.diff_pct) : "—"}
      </p>
    </div>
  );
}

export function ComparaisonStrate({ comparison, nom }: { comparison: CommuneComparison; nom: string }) {
  const lignes = comparison.comparison.map(verdict);
  const parAgregat = new Map(lignes.map((l) => [l.c.agregat, l]));
  const comptees = lignes.filter((l) => l.verdict !== "neutre");
  const mieux = comptees.filter((l) => l.verdict === "mieux");
  const moins = comptees.filter((l) => l.verdict === "moins");
  const egal = comptees.filter((l) => l.verdict === "egal");
  const atouts = [...mieux].sort((a, b) => Math.abs(b.c.diff_pct ?? 0) - Math.abs(a.c.diff_pct ?? 0)).slice(0, 3);
  const faiblesses = [...moins].sort((a, b) => Math.abs(b.c.diff_pct ?? 0) - Math.abs(a.c.diff_pct ?? 0)).slice(0, 3);
  const pistes = PISTES.map((a) => parAgregat.get(a)).filter((l): l is Ligne => !!l);
  const nb = comparison.comparison[0]?.nb_communes;

  return (
    <div className="space-y-8">
      {/* ── Le match ───────────────────────────────────────────────────── */}
      {comptees.length > 0 && (
        <section className="rounded-2xl border border-blue-900/50 bg-gradient-to-br from-blue-950/70 via-slate-900 to-slate-900 p-5 sm:p-6">
          <p className="text-xs uppercase tracking-widest text-blue-400 font-semibold">Le match</p>
          <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">
            {nom} face aux {nb ? `${fmt.nb(nb)} ` : ""}communes de même taille
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-5">{comparison.tranche_label} · budget {comparison.annee}, montants par habitant</p>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 py-3">
              <p className="text-3xl sm:text-4xl font-black text-emerald-300 tabular-nums">{mieux.length}</p>
              <p className="text-xs text-emerald-200/80">fois mieux</p>
            </div>
            <div className="rounded-xl bg-slate-800/60 border border-slate-700 py-3">
              <p className="text-3xl sm:text-4xl font-black text-slate-200 tabular-nums">{egal.length}</p>
              <p className="text-xs text-slate-400">dans la moyenne</p>
            </div>
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 py-3">
              <p className="text-3xl sm:text-4xl font-black text-rose-300 tabular-nums">{moins.length}</p>
              <p className="text-xs text-rose-200/80">fois moins bien</p>
            </div>
          </div>
          <div className="mt-3 flex h-2 overflow-hidden rounded-full">
            <div className="bg-emerald-500" style={{ width: `${(mieux.length / comptees.length) * 100}%` }} />
            <div className="bg-slate-500" style={{ width: `${(egal.length / comptees.length) * 100}%` }} />
            <div className="bg-rose-500" style={{ width: `${(moins.length / comptees.length) * 100}%` }} />
          </div>
          <p className="mt-3 text-sm text-slate-300">
            Sur {comptees.length} indicateurs où l&apos;on peut dire ce qui est « mieux » (dette, épargne,
            investissement, charges…), {nom} fait mieux que la moyenne des communes de sa taille dans {mieux.length} cas.
          </p>
        </section>
      )}

      {/* ── Atouts / points faibles ────────────────────────────────────── */}
      {(atouts.length > 0 || faiblesses.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[{ titre: "Ses atouts", items: atouts, ton: "emerald" as const },
            { titre: "Ses points faibles", items: faiblesses, ton: "rose" as const }].map(({ titre, items, ton }) => (
            <section key={titre}>
              <h3 className={`text-sm font-semibold mb-2 ${ton === "emerald" ? "text-emerald-300" : "text-rose-300"}`}>{titre}</h3>
              <div className="space-y-2">
                {items.length === 0 && <p className="text-sm text-slate-500">Aucun face aux communes de même taille.</p>}
                {items.map(({ c }) => (
                  <div key={c.agregat} className={`rounded-xl border p-3.5 ${ton === "emerald" ? "border-emerald-500/25 bg-emerald-500/5" : "border-rose-500/25 bg-rose-500/5"}`}>
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-sm text-white font-medium">{c.agregat}</p>
                      <p className="text-sm font-bold text-white tabular-nums shrink-0">{formatEuro(c.commune_eph)}/hab</p>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {fmt.ratio(Math.abs(c.diff_pct ?? 0))} % {(c.diff_pct ?? 0) > 0 ? "au-dessus" : "en dessous"} de la
                      moyenne ({formatEuro(c.moyenne_tranche)}/hab) · rang {fmt.nb(c.rang)} sur {fmt.nb(c.nb_communes)}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* ── Pistes ─────────────────────────────────────────────────────── */}
      {pistes.length > 0 && (
        <section>
          <SectionTitle
            title="Indicateur par indicateur"
            sub="Zone grise : 80 % des communes de même taille. Trait blanc : leur moyenne. Point : la commune (vert si mieux, rouge si moins bien)."
          />
          <div className="bg-slate-900 border border-slate-800 rounded-2xl px-4 sm:px-5 py-2 divide-y divide-slate-800/70">
            {pistes.map((l) => <Piste key={l.c.agregat} l={l} />)}
          </div>
        </section>
      )}

      {/* ── Tableau complet ────────────────────────────────────────────── */}
      <details className="group bg-slate-900 border border-slate-800 rounded-2xl">
        <summary className="cursor-pointer list-none px-5 py-4 flex items-center justify-between text-sm font-semibold text-white [&::-webkit-details-marker]:hidden">
          <span>Tous les agrégats ({comparison.comparison.length}) — tableau détaillé</span>
          <span className="text-slate-500 group-open:rotate-180 transition-transform text-xs" aria-hidden>▼</span>
        </summary>
        <div className="overflow-x-auto border-t border-slate-800">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-800">
                <th className="px-5 py-2.5 text-left font-medium">Agrégat</th>
                <th className="px-3 py-2.5 text-right font-medium">{nom}</th>
                <th className="px-3 py-2.5 text-right font-medium">Moyenne</th>
                <th className="px-3 py-2.5 text-right font-medium">80 % des communes</th>
                <th className="px-3 py-2.5 text-right font-medium">Écart</th>
                <th className="px-5 py-2.5 text-right font-medium">Rang</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {lignes.map(({ c, verdict: v }) => (
                <tr key={c.agregat} className="border-b border-slate-800/60 last:border-0 hover:bg-slate-800/30">
                  <td className="px-5 py-2 text-slate-300">{c.agregat}</td>
                  <td className="px-3 py-2 text-right font-semibold text-white">{formatEuro(c.commune_eph)}</td>
                  <td className="px-3 py-2 text-right text-slate-400">{formatEuro(c.moyenne_tranche)}</td>
                  <td className="px-3 py-2 text-right text-slate-500 text-xs">
                    {c.p10_tranche != null && c.p90_tranche != null ? `${formatEuro(c.p10_tranche)} – ${formatEuro(c.p90_tranche)}` : "—"}
                  </td>
                  <td className={`px-3 py-2 text-right ${v === "mieux" ? "text-emerald-300" : v === "moins" ? "text-rose-300" : "text-slate-400"}`}>
                    {c.diff_pct != null ? fmt.ecart(c.diff_pct) : "—"}
                  </td>
                  <td className="px-5 py-2 text-right text-slate-400">{fmt.nb(c.rang)} / {fmt.nb(c.nb_communes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="px-5 py-2 text-[11px] text-slate-500 border-t border-slate-800">
          Rang 1 = valeur par habitant la plus élevée. Écart de moins de 3 % = dans la moyenne.
        </p>
      </details>
    </div>
  );
}
