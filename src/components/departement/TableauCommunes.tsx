'use client';
import Link from "next/link";
import { useMemo, useState } from "react";
import type { LigneCommuneDept } from "@/src/types";
import { communeHref } from "@/src/utils/slug";
import { fmt } from "@/src/utils/texte";
import { NOTE_META, type FinancialNote } from "@/src/utils/financialScore";

type Cle = "nom" | "population" | "dette_eph" | "taxe_fonciere" | "score" | "prix_m2" | "evol_pop_10ans";

const COLONNES: Array<{ cle: Cle; label: string; num: boolean; format?: (v: number) => string }> = [
  { cle: "nom", label: "Commune", num: false },
  { cle: "population", label: "Habitants", num: true, format: fmt.nb },
  { cle: "evol_pop_10ans", label: "Pop. 10 ans", num: true, format: fmt.ecart },
  { cle: "dette_eph", label: "Dette / hab", num: true, format: fmt.eph },
  { cle: "taxe_fonciere", label: "Taxe foncière", num: true, format: fmt.pct },
  { cle: "score", label: "Santé fin.", num: true },
  { cle: "prix_m2", label: "Prix m²", num: true, format: fmt.eur },
];

const normaliser = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Toutes les communes du département, triables et filtrables.
 * Le rendu serveur contient la liste complète : c'est aussi le chemin de
 * crawl vers chaque fiche commune.
 */
export function TableauCommunes({ communes }: { communes: LigneCommuneDept[] }) {
  const [tri, setTri] = useState<{ cle: Cle; desc: boolean }>({ cle: "population", desc: true });
  const [q, setQ] = useState("");

  const lignes = useMemo(() => {
    const filtre = normaliser(q.trim());
    const rows = filtre ? communes.filter((c) => normaliser(c.nom).includes(filtre)) : [...communes];
    rows.sort((a, b) => {
      const va = a[tri.cle], vb = b[tri.cle];
      // Valeurs absentes toujours en bas, quel que soit le sens
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      const cmp = typeof va === "string" ? va.localeCompare(vb as string, "fr") : (va as number) - (vb as number);
      return tri.desc ? -cmp : cmp;
    });
    return rows;
  }, [communes, tri, q]);

  const trier = (cle: Cle) =>
    setTri((t) => (t.cle === cle ? { cle, desc: !t.desc } : { cle, desc: cle !== "nom" }));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Rechercher une commune…"
          aria-label="Rechercher une commune"
          className="w-full sm:w-72 rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500/60"
        />
        <p className="text-xs text-slate-500">
          {lignes.length} commune{lignes.length > 1 ? "s" : ""} · cliquez sur un en-tête pour trier
        </p>
      </div>
      <div className="overflow-auto max-h-[640px] rounded-2xl border border-slate-800 bg-slate-900">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="sticky top-0 z-10 bg-slate-900">
            <tr className="border-b border-slate-800">
              {COLONNES.map((col) => (
                <th
                  key={col.cle}
                  scope="col"
                  aria-sort={tri.cle === col.cle ? (tri.desc ? "descending" : "ascending") : undefined}
                  className={`px-3 py-2.5 text-[10px] font-medium uppercase tracking-wider ${col.num ? "text-right" : "text-left"}`}
                >
                  <button
                    type="button"
                    onClick={() => trier(col.cle)}
                    className={`inline-flex items-center gap-1 hover:text-white transition-colors ${tri.cle === col.cle ? "text-blue-300" : "text-slate-500"}`}
                  >
                    {col.label}
                    <span aria-hidden className="text-[9px]">{tri.cle === col.cle ? (tri.desc ? "▼" : "▲") : ""}</span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lignes.map((c) => (
              <tr key={c.code_insee} className="border-b border-slate-800/50 last:border-0 hover:bg-slate-800/40">
                <td className="px-3 py-2">
                  <Link href={communeHref(c.code_insee, c.nom)} className="text-slate-200 hover:text-blue-300 transition-colors">
                    {c.nom}
                  </Link>
                </td>
                {COLONNES.slice(1).map((col) => {
                  const v = c[col.cle] as number | null;
                  if (col.cle === "score") {
                    const meta = c.note ? NOTE_META[c.note as FinancialNote] : null;
                    return (
                      <td key={col.cle} className="px-3 py-2 text-right tabular-nums">
                        {c.score != null && c.note
                          ? <span><span className={`font-semibold ${meta?.text ?? "text-white"}`}>{c.note}</span> <span className="text-slate-500 text-xs">{c.score}</span></span>
                          : <span className="text-slate-600">—</span>}
                      </td>
                    );
                  }
                  return (
                    <td key={col.cle} className="px-3 py-2 text-right tabular-nums text-slate-300">
                      {v != null && col.format ? col.format(v) : <span className="text-slate-600">—</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
