'use client';
import type { CommuneInfo, CommuneSeo } from "@/src/types";
import { CommuneDetailClient } from "@/src/views/CommuneDetail";

// Plus de dynamic(ssr:false) ici : les seuls composants qui touchent `window`
// (les cartes Leaflet) sont isolés dans CommuneMaps et chargés dynamiquement
// depuis CommuneDetail. Le reste de la page est donc rendu côté serveur,
// ce qui est indispensable au référencement des ~35 000 pages commune.
//
// initialInfo / initialSeo sont calculés côté serveur (page.tsx) et passés en
// props : ils alimentent le premier rendu de l'onglet « Général » (présent dans
// le HTML envoyé aux crawlers), avant les re-fetch côté client selon l'année.
export function CommunePageClient({
  codeInsee,
  initialFinTab,
  initialYear,
  initialInfo,
  initialSeo,
}: {
  codeInsee: string;
  initialFinTab?: unknown;
  initialYear?: number;
  initialInfo?: CommuneInfo | null;
  initialSeo?: CommuneSeo | null;
}) {
  return (
    <CommuneDetailClient
      codeInsee={codeInsee}
      initialFinTab={initialFinTab}
      initialYear={initialYear}
      initialInfo={initialInfo}
      initialSeo={initialSeo}
    />
  );
}
