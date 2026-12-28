/**
 * Repères département + France pour les onglets de la fiche commune
 * (même principe que la page département : situer chaque valeur).
 */
import type { ReperesDepartement } from "@/src/types";

export interface Repere {
  dept: number;
  fr: number | null;
  annee: number;
}

/** Valeur d'un indicateur départemental (null si absent). */
export function repere(r: ReperesDepartement | null | undefined, ind: string): Repere | null {
  const v = r?.indicateurs[ind];
  return v ? { dept: v.dept, fr: v.fr, annee: v.annee } : null;
}

/** Ratio de deux comptages (ex. chômeurs / actifs × 100), département et France. */
export function ratio(r: ReperesDepartement | null | undefined, num: string, den: string, facteur = 100): Repere | null {
  const n = repere(r, num), d = repere(r, den);
  if (!n || !d || !d.dept) return null;
  return {
    dept: (n.dept / d.dept) * facteur,
    fr: n.fr != null && d.fr ? (n.fr / d.fr) * facteur : null,
    annee: n.annee,
  };
}

/** Comptage rapporté à la population (pour 10 000 habitants par défaut). */
export function parHabitant(r: ReperesDepartement | null | undefined, ind: string, pour = 10000): Repere | null {
  return ratio(r, ind, "population", pour);
}

/** « Rhône 39 ans · France 40,6 ans » — sous-texte des cartes de chiffres. */
export function texteRepere(
  r: ReperesDepartement | null | undefined, v: Repere | null, format: (n: number) => string,
): string | undefined {
  if (!v) return undefined;
  const nom = r?.nom ?? "Département";
  return [`${nom} ${format(v.dept)}`, v.fr != null ? `France ${format(v.fr)}` : null].filter(Boolean).join(" · ");
}
