import Link from "next/link";
import type { CommuneClassee, DepartementData, PointDept } from "@/src/types";
import { communeHref } from "@/src/utils/slug";
import { fmt } from "@/src/utils/texte";
import { NOTE_META, type FinancialNote } from "@/src/utils/financialScore";
import { buildFaqDept, phrasesEssentiel, repartitionNotes } from "./analyse";
import { SectionTitle } from "./ui";

/** Blocs partagés entre plusieurs onglets de la page département. */

// ── L'essentiel ──────────────────────────────────────────────────────────────

export function EssentielDept({ d }: { d: DepartementData }) {
  const phrases = phrasesEssentiel(d);
  if (!phrases.length) return null;
  return (
    <section className="relative overflow-hidden rounded-2xl border border-blue-900/50 bg-gradient-to-br from-blue-950/60 via-slate-900 to-slate-900 p-5 sm:p-6">
      <div className="absolute inset-y-0 left-0 w-1 bg-blue-500/70" aria-hidden />
      <h2 className="text-lg font-bold text-white mb-3">L&apos;essentiel sur le département</h2>
      <ul className="space-y-2 text-sm leading-relaxed text-slate-300 max-w-4xl">
        {phrases.map((p) => (
          <li key={p} className="flex gap-2.5">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-400" aria-hidden />
            <span>{p}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── Répartition des notes de santé financière ───────────────────────────────

export function BarreNotes({ d, annee, compact = false }: { d: DepartementData; annee?: number; compact?: boolean }) {
  const r = repartitionNotes(d, annee);
  if (!r) return null;
  return (
    <div>
      <div className={`flex w-full overflow-hidden rounded-full ${compact ? "h-2" : "h-4"}`} role="img"
        aria-label={r.notes.filter((n) => n.nb).map((n) => `${n.note} : ${n.nb} communes`).join(", ")}>
        {r.notes.filter((n) => n.nb > 0).map((n) => (
          <div key={n.note} className={NOTE_META[n.note as FinancialNote].bar} style={{ width: `${(n.nb / r.total) * 100}%` }} />
        ))}
      </div>
      {!compact && (
        <div className="mt-3 grid grid-cols-4 sm:grid-cols-7 gap-1.5">
          {r.notes.map((n) => (
            <div key={n.note} className="text-center">
              <p className={`text-xs font-bold ${NOTE_META[n.note as FinancialNote].text}`}>{n.note}</p>
              <p className="text-sm font-semibold text-white tabular-nums">{n.nb}</p>
              <p className="text-[10px] text-slate-500 tabular-nums">{fmt.ratio((n.nb / r.total) * 100)} %</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Courbe de population ─────────────────────────────────────────────────────

/**
 * Courbe de population. `reference` (France) est ramenée au même point de
 * départ que le département : les deux courbes partent du même niveau, l'écart
 * montre qui a grandi le plus vite.
 */
export function CourbePopulation({ points, reference }: { points: PointDept[]; reference?: PointDept[] }) {
  if (points.length < 3) return null;
  const w = 800, h = 220, padX = 8, padTop = 18, padBottom = 24;
  const a0 = points[0].annee, a1 = points[points.length - 1].annee;
  const ref0 = reference?.find((p) => p.annee === a0)?.valeur;
  const refPts = ref0
    ? reference!.filter((p) => p.annee >= a0 && p.annee <= a1).map((p) => ({ annee: p.annee, valeur: (p.valeur / ref0) * points[0].valeur }))
    : [];
  const vals = [...points.map((p) => p.valeur), ...refPts.map((p) => p.valeur)];
  const max = Math.max(...vals) * 1.05;
  const min = Math.min(0, ...vals);
  const x = (annee: number) => padX + ((annee - a0) / (a1 - a0 || 1)) * (w - 2 * padX);
  const y = (v: number) => padTop + (1 - (v - min) / (max - min || 1)) * (h - padTop - padBottom);
  const line = points.map((p) => `${x(p.annee)},${y(p.valeur)}`).join(" ");
  const lineRef = refPts.map((p) => `${x(p.annee)},${y(p.valeur)}`).join(" ");
  // Repères : début, fin et quelques recensements espacés
  const reperes = points.filter((p, i) =>
    i === 0 || i === points.length - 1 || [1911, 1954, 1999].includes(p.annee));
  const last = points[points.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" role="img"
      aria-label={`Population de ${fmt.nb(points[0].valeur)} habitants en ${a0} à ${fmt.nb(last.valeur)} en ${a1}`}>
      <polygon points={`${x(a0)},${h - padBottom} ${line} ${x(a1)},${h - padBottom}`} className="fill-blue-500/15" />
      {refPts.length > 2 && (
        <polyline points={lineRef} fill="none" strokeWidth="1.5" strokeDasharray="6 5" className="stroke-slate-400" vectorEffect="non-scaling-stroke" />
      )}
      <polyline points={line} fill="none" strokeWidth="2.5" className="stroke-blue-400" vectorEffect="non-scaling-stroke" />
      {reperes.map((p) => {
        const anchor = p.annee === a0 ? "start" : p.annee === a1 ? "end" : "middle";
        return (
          <g key={p.annee}>
            <line x1={x(p.annee)} x2={x(p.annee)} y1={y(p.valeur)} y2={h - padBottom} className="stroke-slate-700" strokeDasharray="3 3" />
            <circle cx={x(p.annee)} cy={y(p.valeur)} r="3.5" className="fill-blue-300" />
            <text x={x(p.annee)} y={h - 6} textAnchor={anchor} className="fill-slate-500 text-[11px]">{p.annee}</text>
            <text x={x(p.annee)} y={y(p.valeur) - 8} textAnchor={anchor} className="fill-slate-300 text-[11px] font-semibold">{fmt.nb(p.valeur)}</text>
          </g>
        );
      })}
    </svg>
  );
}

// ── Classements de communes (top / flop) ────────────────────────────────────

export const CLASSEMENTS: Array<{
  cle: string; titreHaut: string; titreBas: string; format: (n: number) => string; note: string;
}> = [
  { cle: "dette", titreHaut: "Les plus endettées", titreBas: "Les moins endettées", format: fmt.eph, note: "Dette par habitant, communes de 500 habitants et plus" },
  { cle: "taxe_fonciere", titreHaut: "Taxe foncière la plus élevée", titreBas: "Taxe foncière la plus basse", format: fmt.pct, note: "Taux global sur le bâti" },
  { cle: "score", titreHaut: "Meilleure santé financière", titreBas: "Santé financière la plus fragile", format: (n) => `${Math.round(n)}/100`, note: "Score VilleTracker, communes de 500 habitants et plus" },
  { cle: "croissance", titreHaut: "Plus forte croissance", titreBas: "Plus forte baisse", format: fmt.ecart, note: "Population sur 10 ans, communes de 500 habitants et plus" },
  { cle: "prix_m2", titreHaut: "Immobilier le plus cher", titreBas: "Immobilier le moins cher", format: fmt.eur, note: "Prix moyen au m², au moins 10 ventes" },
  { cle: "revenu", titreHaut: "Revenus les plus élevés", titreBas: "Revenus les plus modestes", format: fmt.eur, note: "Revenu médian par unité de consommation" },
];

export function ListeCommunes({ titre, items, format }: { titre: string; items: CommuneClassee[]; format: (n: number) => string }) {
  return (
    <div>
      <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">{titre}</h4>
      <ol className="space-y-0.5">
        {items.map((c, i) => (
          <li key={c.code_insee} className="flex items-baseline gap-2 text-[13px]">
            <span className="w-4 text-right text-slate-600 tabular-nums">{i + 1}</span>
            <Link href={communeHref(c.code_insee, c.nom)} className="flex-1 truncate text-slate-200 hover:text-blue-300 transition-colors">{c.nom}</Link>
            <span className="tabular-nums text-slate-400">{format(c.valeur)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// Repère national de chaque palmarès (indicateur départemental équivalent)
const REPERE_FRANCE: Record<string, { ind: string; label: string }> = {
  dette: { ind: "eph:Encours de dette", label: "Moyenne France" },
  taxe_fonciere: { ind: "tfb_global", label: "Taux moyen France" },
  score: { ind: "score_median", label: "Médiane France" },
  prix_m2: { ind: "prix_m2", label: "Moyenne France" },
  revenu: { ind: "revenu_median", label: "Moyenne France" },
};

function repereFrance(d: DepartementData, cle: string, annee: number): { label: string; valeur: number } | null {
  if (cle === "croissance") {
    const fr = d.stats.population?.fr ?? [];
    const a = fr.find((p) => p.annee === annee)?.valeur, b = fr.find((p) => p.annee === annee - 10)?.valeur;
    return a && b ? { label: "France", valeur: (a / b - 1) * 100 } : null;
  }
  const r = REPERE_FRANCE[cle];
  const pts = r ? d.stats[r.ind]?.fr ?? [] : [];
  const p = pts.find((x) => x.annee === annee) ?? pts.at(-1);
  return r && p ? { label: r.label, valeur: p.valeur } : null;
}

export function CarteClassement({ d, cle }: { d: DepartementData; cle: string }) {
  const c = CLASSEMENTS.find((x) => x.cle === cle);
  const cl = d.classements[cle];
  if (!c || !cl) return null;
  const repere = repereFrance(d, cle, cl.annee);
  return (
    <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
      <p className="text-[11px] text-slate-500 mb-3">{c.note} — {cl.annee}</p>
      <div className="space-y-4">
        <ListeCommunes titre={c.titreHaut} items={cl.haut} format={c.format} />
        <ListeCommunes titre={c.titreBas} items={cl.bas} format={c.format} />
      </div>
      {repere && (
        <p className="mt-3 pt-2 border-t border-slate-800 text-[11px] text-slate-500 flex justify-between">
          <span>{repere.label}</span>
          <span className="tabular-nums text-slate-300">{c.format(repere.valeur)}</span>
        </p>
      )}
    </section>
  );
}

// ── FAQ ──────────────────────────────────────────────────────────────────────

export function FaqDept({ d }: { d: DepartementData }) {
  const faq = buildFaqDept(d);
  if (!faq.length) return null;
  return (
    <section>
      <SectionTitle title="Questions fréquentes" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {faq.map((f) => (
          <details key={f.q} className="group bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 self-start open:bg-slate-800/60 transition-colors">
            <summary className="cursor-pointer list-none flex items-center justify-between gap-2 text-sm font-semibold text-white [&::-webkit-details-marker]:hidden">
              {f.q}
              <span className="text-slate-500 group-open:rotate-180 transition-transform text-xs" aria-hidden>▼</span>
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
