'use client';
import { useEffect, useState } from "react";
import { api } from "@/src/api/client";
import type { CommuneInfo, CommuneSeo } from "@/src/types";
import {
  Comparaison, Essentiel, Evolution, FaqBlock, LinksBlock, ThemeCards, type Navigation,
} from "./SeoContent";

/**
 * Onglet « Général » d'une fiche commune.
 *
 * Premier rendu avec `initialSeo` (calculé côté serveur, dernier millésime) :
 * le contenu est donc dans le HTML envoyé aux crawlers. Quand le sélecteur
 * d'année change, les chiffres sont rechargés pour cette année.
 */
export function GeneralContent({
  info,
  initialSeo,
  codeInsee,
  year,
  naviguer,
}: {
  info: CommuneInfo;
  initialSeo: CommuneSeo | null;
  codeInsee: string;
  year: number;
  /** Ouvre un autre onglet de la fiche (liens « Voir le détail ») */
  naviguer?: Navigation;
}) {
  const initialYear = initialSeo?.finances.annee ?? null;
  // Données chargées pour une autre année que l'initiale, indexées par année
  // pour ne jamais afficher les chiffres d'une année sous le libellé d'une autre.
  const [fetched, setFetched] = useState<{ year: number; seo: CommuneSeo } | null>(null);
  const isInitial = initialSeo != null && (initialYear == null || year >= initialYear);

  useEffect(() => {
    if (isInitial || fetched?.year === year) return;
    let cancelled = false;
    api
      .getGeneralTab(codeInsee, year)
      .then((seo) => { if (!cancelled) setFetched({ year, seo }); })
      .catch(() => { /* on garde l'affichage courant */ });
    return () => { cancelled = true; };
  }, [isInitial, fetched?.year, year, codeInsee]);

  const seo = isInitial ? initialSeo : fetched?.seo ?? initialSeo;
  const loading = !isInitial && fetched?.year !== year;

  return (
    <div className="space-y-10">
      {loading && (
        <p className="text-xs text-slate-500">Mise à jour des données pour {year}…</p>
      )}
      <Essentiel info={info} seo={seo} />
      <ThemeCards info={info} seo={seo} naviguer={naviguer} />
      <Comparaison info={info} seo={seo} naviguer={naviguer} />
      <Evolution info={info} seo={seo} naviguer={naviguer} />
      <FaqBlock info={info} seo={seo} />
      <LinksBlock info={info} seo={seo} />
    </div>
  );
}
