'use client';
/**
 * Fiche département : les blocs « cadre de vie » de la fiche commune, nourris par les agrégats
 * départementaux et comparés à la France.
 */
import { useEffect, useState } from "react";
import { api } from "@/src/api/client";
import type { DepartementData, ReperesDepartement } from "@/src/types";
import type { Millesimes } from "../commune/CadreDeVie";

/** Séries « men:… », « log:… », « apl:… » remises au format d'un recensement par ligne, avec la France pour repère. */
export function millesimes(d: DepartementData, prefixe: string, colonne: (k: string) => string = (k) => k): Millesimes {
  const lignes = new Map<number, Record<string, number | null>>();
  const reperes: Record<string, ReperesDepartement["indicateurs"]> = {};
  for (const [ind, s] of Object.entries(d.stats)) {
    if (!ind.startsWith(prefixe)) continue;
    for (const p of s.dept) {
      lignes.set(p.annee, { ...lignes.get(p.annee), [colonne(ind.slice(prefixe.length))]: p.valeur });
    }
    for (const p of s.fr) (reperes[p.annee] ??= {})[ind] = { annee: p.annee, dept: p.valeur, fr: null };
  }
  return {
    annees: [...lignes].sort(([a], [b]) => a - b).map(([annee, l]) => ({ ...l, annee }) as Millesimes["annees"][number]),
    reperes,
  };
}

/** La France à la place du département dans les repères des blocs partagés. */
export function repereFrance(d: DepartementData): ReperesDepartement {
  const densite = d.stats.densite?.fr.at(-1);
  return { code: "FR", nom: "France", indicateurs: densite ? { densite: { annee: densite.annee, dept: densite.valeur, fr: null } } : {} };
}

export type RessourceCadre = "demenagements" | "delinquance" | "risques";

/** Données lourdes, demandées à l'ouverture de l'onglet seulement. */
export function useCadre<T>(code: string, ressource: RessourceCadre): { data: T | null; etat: "charge" | "pret" | "erreur" } {
  const [r, setR] = useState<{ data: T | null; etat: "charge" | "pret" | "erreur" }>({ data: null, etat: "charge" });
  useEffect(() => {
    let annule = false;
    api.getCadreDepartement<T>(code, ressource)
      .then((data) => { if (!annule) setR({ data, etat: "pret" }); })
      .catch(() => { if (!annule) setR({ data: null, etat: "erreur" }); });
    return () => { annule = true; };
  }, [code, ressource]);
  return r;
}
