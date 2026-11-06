'use client';
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Search, Loader2, MapPinned } from "lucide-react";
import { api, type DepartementSearchResult, type SearchResult } from "../../api/client";
import { formatNumber } from "../../utils/format";

interface Props {
  onSelect: (code: string, nom: string) => void;
  /** « lg » : grande barre (encart d'accueil) */
  taille?: "md" | "lg";
  className?: string;
}

/**
 * Recherche de communes (nom, code INSEE, code postal) et de départements
 * (nom ou code) : un département ouvre directement sa page.
 */
export function SearchBar({ onSelect, taille = "md", className = "w-72" }: Props) {
  const router = useRouter();
  const [query,   setQuery]   = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [depts,   setDepts]   = useState<DepartementSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open,    setOpen]    = useState(false);
  const timerRef     = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const search = (q: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (q.trim().length < 2) { setResults([]); setDepts([]); setOpen(false); return; }

    timerRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await api.searchCommunes(q.trim(), 8);
        setResults(data.results);
        setDepts(data.departements ?? []);
        setOpen(true);
      } catch {
        setResults([]);
        setDepts([]);
      } finally {
        setLoading(false);
      }
    }, 150);
  };

  const isNumeric = (s: string) => /^\d+$/.test(s.trim());
  const grand = taille === "lg";

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className={`flex items-center bg-slate-800/80 border border-slate-700 focus-within:border-blue-500/70 rounded-xl px-3 gap-2 shadow-sm transition-colors ${grand ? "py-1" : ""}`}>
        {loading
          ? <Loader2 size={grand ? 18 : 15} className="text-slate-400 shrink-0 animate-spin" />
          : <Search  size={grand ? 18 : 15} className="text-slate-400 shrink-0" />
        }
        <input
          type="text"
          placeholder="Commune, département, code postal…"
          aria-label="Rechercher une commune ou un département"
          className={`bg-transparent text-slate-100 outline-hidden flex-1 placeholder-slate-500 ${grand ? "text-base py-2.5" : "text-sm py-2"}`}
          value={query}
          onChange={(e) => { setQuery(e.target.value); search(e.target.value); }}
          onFocus={() => (results.length > 0 || depts.length > 0) && setOpen(true)}
        />
      </div>

      {open && (results.length > 0 || depts.length > 0) && (
        <div className="absolute top-full mt-1.5 w-full min-w-[18rem] bg-slate-900 border border-slate-700 rounded-xl shadow-2xl shadow-black/40 overflow-hidden z-[1100]">
          {depts.length > 0 && (
            <div className="border-b border-slate-800">
              <p className="px-4 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Départements</p>
              {depts.map((d) => (
                <button
                  key={d.code}
                  className="w-full flex items-center justify-between px-4 py-2 hover:bg-slate-800 transition-colors text-left"
                  onClick={() => { setOpen(false); router.push(`/departement/${d.code}`); }}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <MapPinned size={14} className="text-blue-400 shrink-0" />
                    <span className="text-sm text-slate-100 font-medium truncate">{d.nom ?? d.code}</span>
                    <span className="text-xs text-slate-500">({d.code})</span>
                  </span>
                  <span className="text-xs text-slate-500 shrink-0 ml-2">{formatNumber(d.nb_communes)} commune{d.nb_communes > 1 ? "s" : ""}</span>
                </button>
              ))}
            </div>
          )}
          {results.length > 0 && depts.length > 0 && (
            <p className="px-4 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Communes</p>
          )}
          {results.map((r) => {
            const matchedCp = isNumeric(query) && r.codes_postaux?.find(cp => cp.startsWith(query.trim()));
            return (
              <button
                key={r.code_insee}
                className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-slate-800 transition-colors text-left group"
                onClick={() => {
                  onSelect(r.code_insee, r.nom);
                  setQuery(r.nom);
                  setOpen(false);
                }}
              >
                <div className="min-w-0 flex-1">
                  <span className="text-sm text-slate-100 font-medium">{r.nom}</span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {r.departement_nom && (
                      <span className="text-xs text-slate-500">
                        {r.departement_nom}{r.departement_code ? ` (${r.departement_code})` : ""}
                      </span>
                    )}
                    {matchedCp && <span className="text-xs text-blue-400 font-mono">{matchedCp}</span>}
                    {isNumeric(query) && query.trim().length === 5 && r.code_insee === query.trim() && (
                      <span className="text-xs text-emerald-400 font-mono">INSEE {r.code_insee}</span>
                    )}
                  </div>
                </div>
                {r.population && (
                  <span className="text-xs text-slate-500 shrink-0 ml-2">{formatNumber(r.population)} hab.</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
