import type { ReactNode } from "react";
import { fmt } from "@/src/utils/texte";
import type { Valeur } from "../departement/analyse";

/** Briques d'interface communes aux pages commune et département (panneaux, écarts, barres). */

export function SectionTitle({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div>
        <h2 className="text-lg font-bold text-white">{title}</h2>
        {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Panel({
  title, children, source, right, className = "",
}: { title: ReactNode; children: ReactNode; source?: string; right?: ReactNode; className?: string }) {
  return (
    <section className={`bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col ${className}`}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <h3 className="text-sm font-semibold text-white">{title}</h3>
        {right}
      </div>
      {children}
      {source && <p className="mt-auto pt-3 text-[10px] text-slate-600">{source}</p>}
    </section>
  );
}

export function EcartChip({ ecart }: { ecart: number | null }) {
  if (ecart == null) return null;
  const a = Math.abs(ecart);
  const cls = a < 3
    ? "bg-slate-800 text-slate-300"
    : ecart > 0 ? "bg-amber-500/10 text-amber-200" : "bg-sky-500/10 text-sky-200";
  return <span className={`inline-block rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${cls}`}>{fmt.ecart(ecart)}</span>;
}

/** Ligne « indicateur | valeur (France) | écart » */
export function LigneFr({ label, v, format }: { label: string; v: Valeur | null; format: (n: number) => string }) {
  if (!v) return null;
  return (
    <div className="grid grid-cols-[1fr_auto_auto] items-baseline gap-x-3 py-1.5 border-b border-slate-800/60 last:border-0">
      <span className="text-xs text-slate-400">{label}</span>
      <span className="text-right">
        <span className="text-sm font-semibold tabular-nums text-white">{format(v.valeur)}</span>
        {v.fr != null && <span className="block text-[10px] text-slate-500 tabular-nums">France {format(v.fr)}</span>}
      </span>
      <span className="w-14 text-right"><EcartChip ecart={v.ecart} /></span>
    </div>
  );
}

/** Ligne simple « libellé | valeur » */
export function Ligne({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5 border-b border-slate-800/60 last:border-0">
      <span className="text-xs text-slate-400">{label}</span>
      <span className="text-right">
        <span className="text-sm font-semibold tabular-nums text-white">{value}</span>
        {hint && <span className="block text-[10px] text-slate-500">{hint}</span>}
      </span>
    </div>
  );
}

/**
 * Barres horizontales « valeur vs référence » : barre pleine pour la valeur,
 * trait blanc pour la référence (la France par défaut ; le département sur
 * la fiche commune, via `refLabel`).
 */
export function BarresVsFrance({
  items, format, max: maxOpt, refLabel = "France",
}: {
  items: Array<{ label: string; valeur: number; fr?: number | null; couleur?: string }>;
  format: (n: number) => string;
  max?: number;
  refLabel?: string;
}) {
  if (!items.length) return null;
  const max = maxOpt ?? (Math.max(...items.map((i) => Math.max(i.valeur, i.fr ?? 0))) || 1);
  return (
    <div className="space-y-2">
      {items.map((i) => (
        <div key={i.label}>
          <div className="flex justify-between gap-3 text-xs mb-0.5">
            <span className="text-slate-300 truncate">{i.label}</span>
            <span className="tabular-nums shrink-0">
              <span className="text-white font-semibold">{format(i.valeur)}</span>
              {i.fr != null && <span className="text-slate-500"> · {refLabel} {format(i.fr)}</span>}
            </span>
          </div>
          <div className="relative h-2 rounded-full bg-slate-800">
            <div
              className="absolute inset-y-0 left-0 rounded-full"
              style={{ width: `${(i.valeur / max) * 100}%`, background: i.couleur ?? "#3b82f6" }}
            />
            {i.fr != null && (
              <div className="absolute -top-0.5 h-3 w-0.5 bg-slate-200" style={{ left: `${Math.min(i.fr / max, 1) * 100}%` }} />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Petit sélecteur à boutons (€/hab | Total, années…) */
export function Bascule<T extends string | number>({
  options, value, onChange, label = (v: T) => String(v),
}: { options: T[]; value: T; onChange: (v: T) => void; label?: (v: T) => string }) {
  return (
    <div className="flex flex-wrap gap-1 bg-slate-800 rounded-lg p-1">
      {options.map((o) => (
        <button
          key={String(o)}
          type="button"
          onClick={() => onChange(o)}
          className={`px-3 py-1 text-xs rounded-md transition-colors ${
            value === o ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
          }`}
        >
          {label(o)}
        </button>
      ))}
    </div>
  );
}

export function Vide({ label }: { label: string }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500">
      {label}
    </div>
  );
}
