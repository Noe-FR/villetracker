'use client';
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import type { DepartementData, LigneCommuneDept } from "@/src/types";
import { communeHref } from "@/src/utils/slug";
import { fmt } from "@/src/utils/texte";
import { Bascule, SectionTitle } from "./ui";

// Leaflet touche `window` au chargement : carte chargée côté client uniquement
const Carte = dynamic(
  () => import("@/src/views/CommuneMaps").then((m) => m.DepartementCarteCommunes),
  { ssr: false, loading: () => <div className="h-[460px] rounded-xl bg-slate-800/50 animate-pulse" /> },
);

type Cle = "prix_m2" | "dette_eph" | "taxe_fonciere" | "score" | "evol_pop_10ans";

const INDICATEURS: Array<{ cle: Cle; label: string; format: (n: number) => string; divergent?: boolean }> = [
  { cle: "prix_m2", label: "Prix au m²", format: fmt.eur },
  { cle: "dette_eph", label: "Dette / hab", format: fmt.eph },
  { cle: "taxe_fonciere", label: "Taxe foncière", format: fmt.pct },
  { cle: "score", label: "Santé financière", format: (n) => `${Math.round(n)}/100` },
  { cle: "evol_pop_10ans", label: "Population 10 ans", format: fmt.ecart, divergent: true },
];

// 5 classes : du clair au foncé ; pour l'évolution de population, rouge (baisse) → bleu (hausse)
const SEQUENTIELLE = ["#dbeafe", "#93c5fd", "#3b82f6", "#1d4ed8", "#1e3a8a"];
const DIVERGENTE = ["#b91c1c", "#f87171", "#e2e8f0", "#60a5fa", "#1d4ed8"];
const SANS_DONNEE = "#334155";

/** Bornes des quintiles (4 seuils) d'une liste de valeurs. */
function quintiles(valeurs: number[]): number[] {
  const v = [...valeurs].sort((a, b) => a - b);
  return [0.2, 0.4, 0.6, 0.8].map((q) => v[Math.min(v.length - 1, Math.floor(q * v.length))]);
}

export function CarteCommunes({ d }: { d: DepartementData }) {
  const router = useRouter();
  const dispo = INDICATEURS.filter((i) => d.communes.filter((c) => c[i.cle] != null).length >= 5);
  const [cle, setCle] = useState<Cle>(dispo[0]?.cle ?? "prix_m2");
  const ind = INDICATEURS.find((i) => i.cle === cle)!;

  const parCode = useMemo(() => new Map(d.communes.map((c) => [c.code_insee, c])), [d.communes]);
  const bornes = useMemo(() => {
    const v = d.communes.map((c) => c[cle]).filter((x): x is number => x != null);
    if (!ind.divergent) return quintiles(v);
    // Évolution : classes centrées sur zéro, symétriques
    const m = Math.max(...v.map(Math.abs), 1);
    return [-m * 0.3, -m * 0.02, m * 0.02, m * 0.3];
  }, [d.communes, cle, ind.divergent]);
  const palette = ind.divergent ? DIVERGENTE : SEQUENTIELLE;

  const valeur = useCallback((code: string) => {
    const c = parCode.get(code) as LigneCommuneDept | undefined;
    return c ? (c[cle] as number | null) : null;
  }, [parCode, cle]);

  const couleur = useCallback((code: string) => {
    const v = valeur(code);
    if (v == null) return SANS_DONNEE;
    const i = bornes.findIndex((b) => v < b);
    return palette[i === -1 ? 4 : i];
  }, [valeur, bornes, palette]);

  const libelle = useCallback((code: string, nom: string) => {
    const v = valeur(code);
    return `${nom} : ${v != null ? ind.format(v) : "pas de donnée"}`;
  }, [valeur, ind]);

  const ouvrir = useCallback((code: string, nom: string) => router.push(communeHref(code, nom)), [router]);

  if (!dispo.length) return null;
  const classes = [
    `< ${ind.format(bornes[0])}`,
    ...bornes.slice(0, 3).map((b, i) => `${ind.format(b)} – ${ind.format(bornes[i + 1])}`),
    `≥ ${ind.format(bornes[3])}`,
  ];

  return (
    <section>
      <SectionTitle
        title="Carte des communes"
        sub="Survolez une commune pour voir sa valeur, cliquez pour ouvrir sa fiche"
        right={<Bascule options={dispo.map((i) => i.cle)} value={cle} onChange={setCle} label={(k) => INDICATEURS.find((i) => i.cle === k)!.label} />}
      />
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3">
        <Carte code={d.code} couleur={couleur} libelle={libelle} onClick={ouvrir} />
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[11px] text-slate-400">
          {classes.map((c, i) => (
            <span key={c} className="flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm" style={{ background: palette[i] }} />{c}
            </span>
          ))}
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm" style={{ background: SANS_DONNEE }} />Pas de donnée
          </span>
          {!ind.divergent && <span className="text-slate-600">· 5 classes de même effectif (quintiles)</span>}
        </div>
      </div>
    </section>
  );
}
