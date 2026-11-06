/**
 * Phrases d'analyse de l'onglet « Général » : transforme les chiffres de
 * /geo/commune/{code}/seo (comparaisons, rangs, historiques) en texte.
 *
 * Module pur, sans React : réutilisé par l'affichage, la FAQ et la meta
 * description. Le ton reste factuel : on situe la commune, on ne la juge pas
 * (une dépense élevée n'est ni bonne ni mauvaise en soi).
 */
import type { AgregatSeo, CommuneInfo, CommuneSeo, PointSerie } from "@/src/types";

import { fmt, ordinal, majuscule } from "@/src/utils/texte";
export { fmt, ordinal };

// ── Grammaire des noms de communes ────────────────────────────────────────────

/** « de Lyon », « d'Annecy », « du Havre », « des Ulis », « de La Rochelle ». */
export function deNom(nom: string): string {
  if (/^Le /.test(nom)) return `du ${nom.slice(3)}`;
  if (/^Les /.test(nom)) return `des ${nom.slice(4)}`;
  if (/^[AEIOUYHÂÀÉÈÊÎÔÛaeiouyh]/.test(nom) && !/^L'/.test(nom)) return `d'${nom}`;
  return `de ${nom}`;
}

/** « à Lyon », « au Havre », « aux Ulis ». */
export function aNom(nom: string): string {
  if (/^Le /.test(nom)) return `au ${nom.slice(3)}`;
  if (/^Les /.test(nom)) return `aux ${nom.slice(4)}`;
  return `à ${nom}`;
}

/** Libellé de la tranche de population, pour « les communes de … ». */
export function trancheTexte(tranche: string | null | undefined): string | null {
  const t: Record<string, string> = {
    "0": "de moins de 100 habitants",
    "1": "de 100 à 499 habitants",
    "2": "de 500 à 999 habitants",
    "3": "de 1 000 à 1 999 habitants",
    "4": "de 2 000 à 3 499 habitants",
    "5": "de 3 500 à 4 999 habitants",
    "6": "de 5 000 à 9 999 habitants",
    "7": "de 10 000 à 19 999 habitants",
    "8": "de 20 000 à 49 999 habitants",
    "9": "de 50 000 à 99 999 habitants",
    "10": "de 100 000 habitants et plus",
  };
  return tranche != null ? t[tranche] ?? null : null;
}

// ── Indicateurs comparés ──────────────────────────────────────────────────────

export interface Indicateur {
  cle: AgregatSeo;
  label: string;
  /** Sujet de phrase : « l'encours de dette par habitant » */
  sujet: string;
  /** Sujet au pluriel (accord du verbe) */
  pluriel?: boolean;
  /** « parmi les 10 % de communes … » quand la valeur est haute / basse */
  haut: string;
  bas: string;
}

export const INDICATEURS: Indicateur[] = [
  {
    cle: "Encours de dette", label: "Dette par habitant",
    sujet: "l'encours de dette par habitant",
    haut: "les plus endettées par habitant", bas: "les moins endettées par habitant",
  },
  {
    cle: "Impôts et taxes", label: "Impôts et taxes",
    sujet: "le produit des impôts et taxes par habitant",
    haut: "percevant le plus d'impôts et taxes par habitant",
    bas: "percevant le moins d'impôts et taxes par habitant",
  },
  {
    cle: "Dépenses de fonctionnement", label: "Dépenses de fonctionnement",
    sujet: "les dépenses de fonctionnement par habitant", pluriel: true,
    haut: "dépensant le plus en fonctionnement", bas: "dépensant le moins en fonctionnement",
  },
  {
    cle: "Frais de personnel", label: "Frais de personnel",
    sujet: "les frais de personnel par habitant", pluriel: true,
    haut: "aux frais de personnel les plus élevés", bas: "aux frais de personnel les plus bas",
  },
  {
    cle: "Dépenses d'équipement", label: "Investissement (équipement)",
    sujet: "les dépenses d'équipement par habitant", pluriel: true,
    haut: "investissant le plus", bas: "investissant le moins",
  },
  {
    cle: "Epargne brute", label: "Épargne brute",
    sujet: "l'épargne brute par habitant",
    haut: "dégageant la plus forte épargne", bas: "dégageant la plus faible épargne",
  },
];

// En dessous, une moyenne ou un rang n'a pas de sens statistique.
const MIN_TRANCHE = 10;
const MIN_DEPT = 5;

export function eph(seo: CommuneSeo | null, cle: AgregatSeo): number | null {
  return seo?.finances.agregats[cle]?.euros_par_habitant ?? null;
}
export function montant(seo: CommuneSeo | null, cle: AgregatSeo): number | null {
  return seo?.finances.agregats[cle]?.montant ?? null;
}

/** « dans la moyenne », « nettement au-dessus de la moyenne »… */
export function qualifEcart(pct: number): string {
  const a = Math.abs(pct);
  if (a < 5) return "dans la moyenne";
  const sens = pct > 0 ? "au-dessus de la moyenne" : "en dessous de la moyenne";
  if (a < 15) return `légèrement ${sens}`;
  if (a < 40) return sens;
  return `nettement ${sens}`;
}

export interface LigneComparaison {
  ind: Indicateur;
  valeur: number;
  moyenne: number | null;
  ecart: number | null;
  /** Position dans la distribution nationale de la tranche (0 = plus bas, 1 = plus haut) */
  position: number | null;
  p10: number | null;
  p90: number | null;
  rangDept: number | null;
  nbDept: number | null;
}

export function lignesComparaison(seo: CommuneSeo | null): LigneComparaison[] {
  if (!seo) return [];
  const out: LigneComparaison[] = [];
  for (const ind of INDICATEURS) {
    const valeur = eph(seo, ind.cle);
    if (valeur == null) continue;
    const t = seo.comparaison_tranche?.[ind.cle];
    const d = seo.comparaison_departement?.[ind.cle];
    const trancheOk = t != null && t.nb_communes >= MIN_TRANCHE;
    const deptOk = d != null && d.nb_communes >= MIN_DEPT;
    out.push({
      ind,
      valeur,
      moyenne: trancheOk ? t.moyenne : null,
      ecart: trancheOk ? t.pct_vs_moyenne : null,
      position: trancheOk && t.rang != null ? 1 - (t.rang - 1) / Math.max(t.nb_communes - 1, 1) : null,
      p10: trancheOk ? t.p10 : null,
      p90: trancheOk ? t.p90 : null,
      rangDept: deptOk ? d.rang : null,
      nbDept: deptOk ? d.nb_communes : null,
    });
  }
  return out;
}

/**
 * « C'est la 3e valeur la plus élevée » / « la 2e plus faible » : on compte
 * depuis l'extrémité la plus proche pour éviter un « 1er rang » ambigu.
 */
export function rangTexte(rang: number, nb: number): string {
  if (rang <= Math.ceil(nb / 2)) {
    return rang === 1 ? "la valeur la plus élevée" : `la ${ordinal(rang)} valeur la plus élevée`;
  }
  const inv = nb - rang + 1;
  return inv === 1 ? "la valeur la plus faible" : `la ${ordinal(inv)} valeur la plus faible`;
}


/** Verdict court d'un indicateur, affiché dans sa carte (les chiffres sont à côté). */
export interface Verdict {
  /** « Nettement au-dessus de la moyenne des communes de 500 à 999 habitants (423 €/hab). » */
  tranche: string | null;
  /** « Parmi les 10 % de communes de sa taille les plus endettées par habitant. » */
  decile: string | null;
  /** « 102e valeur la plus élevée sur 266 communes du Rhône. » */
  dept: string | null;
}

export function verdict(seo: CommuneSeo, l: LigneComparaison): Verdict {
  const tranche = trancheTexte(seo.tranche_population);
  const t = seo.comparaison_tranche?.[l.ind.cle];
  let decile: string | null = null;
  if (l.ecart != null && t?.rang != null && t.nb_communes >= 50) {
    const r = t.rang / t.nb_communes;
    if (r <= 0.1) decile = `Parmi les 10 % de communes de sa taille ${l.ind.haut}.`;
    else if (r >= 0.9) decile = `Parmi les 10 % de communes de sa taille ${l.ind.bas}.`;
  }
  return {
    tranche: l.ecart != null && l.moyenne != null && tranche
      ? `${majuscule(qualifEcart(l.ecart))} des communes ${tranche} (${fmt.eph(l.moyenne)}).`
      : null,
    decile,
    dept: l.rangDept != null && l.nbDept != null && seo.departement_nom
      ? `${majuscule(rangTexte(l.rangDept, l.nbDept))} sur ${fmt.nb(l.nbDept)} communes du département (${seo.departement_nom}).`
      : null,
  };
}

// ── Ratios financiers ─────────────────────────────────────────────────────────

export interface Ratios {
  /** Encours de dette / épargne brute, en années */
  desendettement: number | null;
  epargneNegative: boolean;
  /** Épargne brute / recettes de fonctionnement, en % */
  tauxEpargne: number | null;
  /** Frais de personnel / dépenses de fonctionnement, en % */
  partPersonnel: number | null;
}

export function ratios(seo: CommuneSeo | null): Ratios {
  const dette = montant(seo, "Encours de dette");
  const epb = montant(seo, "Epargne brute");
  const rf = montant(seo, "Recettes de fonctionnement");
  const df = montant(seo, "Dépenses de fonctionnement");
  const perso = montant(seo, "Frais de personnel");
  return {
    desendettement: dette != null && epb != null && epb > 0 ? dette / epb : null,
    epargneNegative: epb != null && epb <= 0,
    tauxEpargne: epb != null && rf ? (epb / rf) * 100 : null,
    partPersonnel: perso != null && df ? (perso / df) * 100 : null,
  };
}

export function phrasesRatios(info: CommuneInfo, seo: CommuneSeo | null): string[] {
  const r = ratios(seo);
  const out: string[] = [];
  const dette = montant(seo, "Encours de dette");

  if (r.tauxEpargne != null && !r.epargneNegative) {
    const appr = r.tauxEpargne >= 15 ? "un niveau confortable"
      : r.tauxEpargne >= 8 ? "un niveau correct"
      : "un niveau faible";
    out.push(
      `${info.nom} dégage une épargne brute égale à ${fmt.ratio(r.tauxEpargne)} % de ses recettes de fonctionnement, ${appr} (repères usuels : fragile sous 8 %, confortable au-delà de 15 %).`,
    );
  }
  if (r.epargneNegative) {
    out.push(
      `L'épargne brute ${deNom(info.nom)} est négative : les recettes de fonctionnement ne couvrent pas les dépenses courantes, la commune ne dégage pas d'autofinancement pour investir ou rembourser sa dette.`,
    );
  } else if (dette === 0) {
    out.push(`${info.nom} n'a aucune dette au budget principal.`);
  } else if (r.desendettement != null) {
    const appr = r.desendettement < 6 ? "une situation saine"
      : r.desendettement < 12 ? "une situation à surveiller"
      : "au-delà du seuil d'alerte de 12 ans";
    out.push(
      `Sa capacité de désendettement est de ${fmt.ratio(r.desendettement)} ${r.desendettement < 2 ? "an" : "ans"} : c'est le temps qu'il faudrait pour rembourser toute la dette en y consacrant l'intégralité de l'épargne brute — ${appr}.`,
    );
  }
  if (r.partPersonnel != null) {
    out.push(
      `Les frais de personnel représentent ${fmt.ratio(r.partPersonnel)} % des dépenses de fonctionnement.`,
    );
  }
  return out;
}

// ── Évolutions ────────────────────────────────────────────────────────────────

function serieValide(s: PointSerie[] | undefined): Array<{ annee: number; valeur: number }> {
  return (s ?? []).filter((p): p is { annee: number; valeur: number } => p.valeur != null);
}

/** Nombre d'années consécutives de hausse (>0) ou de baisse (<0) jusqu'à la dernière. */
function tendanceConsecutive(s: Array<{ valeur: number }>): number {
  let n = 0;
  for (let i = s.length - 1; i > 0; i--) {
    const d = s[i].valeur - s[i - 1].valeur;
    if (d === 0) break;
    if (n === 0) n = d > 0 ? 1 : -1;
    else if ((d > 0) === (n > 0)) n += n > 0 ? 1 : -1;
    else break;
  }
  return n;
}

export interface EvolutionItem {
  id: string;
  label: string;
  serie: Array<{ annee: number; valeur: number }>;
  format: (n: number) => string;
  /** Variation résumée : « −4,7 % », « +2 pts », « stable » */
  variation: string;
  sens: "hausse" | "baisse" | "stable";
  texte: string;
}

/** Complément de tendance récente, cohérent avec la variation globale. */
function tendanceTexte(s: Array<{ valeur: number }>, sensGlobal: EvolutionItem["sens"]): string {
  const t = tendanceConsecutive(s);
  if (Math.abs(t) < 3) return "";
  const sens = t > 0 ? "hausse" : "baisse";
  return sens === sensGlobal
    ? ` ${majuscule(sens)} continue depuis ${Math.abs(t)} ans.`
    : ` En ${sens} sur les ${Math.abs(t)} dernières années.`;
}

function evolutionRelative(
  id: string, label: string, serie: PointSerie[] | undefined, sujet: string,
  format: (n: number) => string, pluriel = false,
): EvolutionItem | null {
  const s = serieValide(serie);
  if (s.length < 2 || s[0].valeur === 0) return null;
  const a = s[0], b = s[s.length - 1];
  const pct = (b.valeur / a.valeur - 1) * 100;
  const sens = Math.abs(pct) < 3 ? "stable" : pct > 0 ? "hausse" : "baisse";
  const S = majuscule(sujet);
  const texte = sens === "stable"
    ? `${S} ${pluriel ? "sont restés stables" : "est resté stable"} entre ${a.annee} et ${b.annee}.`
    : `${S} ${pluriel ? "ont" : "a"} ${sens === "hausse" ? "augmenté" : "baissé"} de ${fmt.ratio(Math.abs(pct))} % entre ${a.annee} et ${b.annee}.`;
  return {
    id, label, serie: s, format, sens,
    variation: sens === "stable" ? "stable" : fmt.ecart(pct),
    texte: texte + tendanceTexte(s, sens),
  };
}

export function evolutions(seo: CommuneSeo | null): EvolutionItem[] {
  const h = seo?.historique;
  if (!h) return [];
  const items: Array<EvolutionItem | null> = [
    evolutionRelative("dette", "Dette par habitant", h.finances["Encours de dette"],
      "l'encours de dette par habitant", fmt.eph),
    evolutionRelative("impots", "Impôts et taxes par habitant", h.finances["Impôts et taxes"],
      "le produit des impôts et taxes par habitant", fmt.eph),
    evolutionRelative("fonct", "Dépenses de fonctionnement par habitant", h.finances["Dépenses de fonctionnement"],
      "les dépenses de fonctionnement par habitant", fmt.eph, true),
    evolutionRelative("prix", "Prix moyen au m²", h.prix_m2,
      "le prix moyen de l'immobilier", fmt.eur),
  ];

  // Taux foncier : variation en points, pas en %
  const tfb = serieValide(h.taux_foncier);
  if (tfb.length >= 2) {
    const a = tfb[0], b = tfb[tfb.length - 1];
    const d = b.valeur - a.valeur;
    const sens = Math.abs(d) < 0.01 ? "stable" : d > 0 ? "hausse" : "baisse";
    const pts = `${fmt.ratio(Math.abs(d))} point${Math.abs(d) >= 2 ? "s" : ""}`;
    items.splice(3, 0, {
      id: "tfb", label: "Taxe foncière (taux global)", serie: tfb, format: fmt.pct, sens,
      variation: sens === "stable" ? "stable" : `${d > 0 ? "+" : "−"}${fmt.ratio(Math.abs(d))} pt${Math.abs(d) >= 2 ? "s" : ""}`,
      texte: sens === "stable"
        ? `Le taux global de taxe foncière sur le bâti est inchangé depuis ${a.annee}.`
        : `Le taux global de taxe foncière sur le bâti a ${sens === "hausse" ? "augmenté" : "baissé"} de ${pts} entre ${a.annee} et ${b.annee}.`,
    });
  }

  // Note de santé financière
  const sc = h.score;
  if (sc.length >= 2) {
    const last = sc[sc.length - 1];
    const first = sc[0];
    const best = sc.reduce((m, x) => (x.score > m.score ? x : m), sc[0]);
    const worst = sc.reduce((m, x) => (x.score < m.score ? x : m), sc[0]);
    const d = last.score - first.score;
    let texte = `Note ${last.note} en ${last.annee}`;
    if (best.score > last.score) texte += `, contre ${best.note} au plus haut en ${best.annee}`;
    else texte += `, son meilleur niveau depuis ${first.annee}`;
    if (worst.score < last.score && worst.annee !== best.annee) texte += ` et ${worst.note} au plus bas en ${worst.annee}`;
    items.push({
      id: "score", label: "Score de santé financière",
      serie: sc.map((x) => ({ annee: x.annee, valeur: x.score })),
      format: (n) => `${Math.round(n)}/100`,
      sens: Math.abs(d) < 3 ? "stable" : d > 0 ? "hausse" : "baisse",
      variation: Math.abs(d) < 3 ? "stable" : `${d > 0 ? "+" : "−"}${Math.abs(d)} pts`,
      texte: texte + ".",
    });
  }
  return items.filter((x): x is EvolutionItem => x != null);
}

// ── Résumé « L'essentiel » ────────────────────────────────────────────────────

const NOTE_LABEL: Record<string, string> = {
  AAA: "excellente", AA: "très bonne", A: "bonne", BBB: "correcte",
  BB: "fragile", B: "dégradée", CCC: "critique",
};

export function phrasesEssentiel(info: CommuneInfo, seo: CommuneSeo | null): string[] {
  const out: string[] = [];
  const dept = info.departement_nom
    ? `${info.departement_nom}${info.departement_code ? `, ${info.departement_code}` : ""}`
    : null;
  const lieu = [dept, info.region_nom].filter(Boolean).join(" — ");

  // Identité
  if (info.population != null) {
    let p = `${info.nom} est une commune de ${fmt.nb(info.population)} habitants`;
    if (lieu) p += ` (${lieu})`;
    const rg = seo?.rang_population_departement;
    const nb = seo?.nb_communes_departement;
    if (rg != null && nb != null && nb >= MIN_DEPT) {
      p += rg <= 10
        ? `, ${rg === 1 ? "la plus peuplée" : `la ${ordinal(rg)} plus peuplée`} des ${fmt.nb(nb)} communes du département`
        : `, ${ordinal(rg)} sur ${fmt.nb(nb)} communes du département par sa population`;
    }
    out.push(p + ".");
  }

  // Santé financière
  const sc = seo?.score;
  if (sc?.score != null && sc.note) {
    out.push(`Sa santé financière est jugée ${NOTE_LABEL[sc.note] ?? sc.note} (note ${sc.note}, ${sc.score}/100) en ${sc.annee}.`);
  }

  // Les deux écarts les plus marqués vs communes de même taille
  const tranche = trancheTexte(seo?.tranche_population);
  const marquants = lignesComparaison(seo)
    .filter((l) => l.ecart != null && Math.abs(l.ecart) >= 15)
    .sort((a, b) => Math.abs(b.ecart!) - Math.abs(a.ecart!))
    .slice(0, 2);
  if (marquants.length && tranche) {
    const bouts = marquants.map((l) =>
      `${l.ind.sujet} (${fmt.ecart(l.ecart!)})`);
    out.push(`Par rapport aux autres communes ${tranche}, ce qui la distingue le plus : ${bouts.join(" et ")}${seo?.finances.annee ? `, en ${seo.finances.annee}` : ""}.`);
  } else if (seo?.departement_nom) {
    // Pas d'écart national marquant (ou strate trop petite) : rangs extrêmes du département
    const extremes = lignesComparaison(seo)
      .filter((l) => l.rangDept != null && l.nbDept != null && l.nbDept >= 20)
      .filter((l) => l.rangDept! <= l.nbDept! * 0.1 || l.rangDept! > l.nbDept! * 0.9)
      .slice(0, 2);
    if (extremes.length) {
      const bouts = extremes.map((l) => `${l.ind.sujet} (${rangTexte(l.rangDept!, l.nbDept!)})`);
      out.push(`Dans le département (${seo.departement_nom}), elle se distingue par ${bouts.join(" et ")}${seo.finances.annee ? ` en ${seo.finances.annee}` : ""}.`);
    }
  }

  // Immobilier
  const px = seo?.immobilier?.prix_m2_moyen;
  if (px != null) {
    out.push(`Le prix moyen de l'immobilier y est de ${fmt.eur(px)} le m² (${seo!.immobilier!.annee}).`);
  }
  return out;
}
