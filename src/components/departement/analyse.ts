/**
 * Lecture des agrégats départementaux (/geo/departement/{code}) et phrases
 * de synthèse. Module pur, sans React.
 *
 * Les phrases prennent « le département » pour sujet : le nom figure dans le
 * titre, et cela évite de gérer l'article de chaque nom (le Rhône, la Gironde,
 * les Landes, l'Ain…).
 */
import type { DepartementData, PointDept } from "@/src/types";
import { fmt, majuscule, ordinal } from "@/src/utils/texte";

// Un rang parmi trop peu de départements (base partielle) n'a pas de sens
const MIN_DEPTS_RANG = 20;

export interface Valeur {
  annee: number;
  valeur: number;
  /** Même indicateur, même année, France entière */
  fr: number | null;
  /** Écart au niveau national, en % */
  ecart: number | null;
  rang: { rang: number; nb: number } | null;
}

export function serie(d: DepartementData, ind: string): PointDept[] {
  return d.stats[ind]?.dept ?? [];
}

/**
 * Dernière valeur d'un indicateur (au plus tard `max` si fourni : sélecteur
 * d'année), avec la France et le rang parmi les départements.
 */
export function derniere(d: DepartementData, ind: string, max?: number): Valeur | null {
  const s = d.stats[ind];
  // Dernière année suffisamment couverte : une année en cours de collecte
  // (ex. 200 communes sur 265) donnerait un agrégat trompeur.
  // Couverture jugée parmi les années ≤ max : une année future mieux mesurée
  // ne doit pas disqualifier toutes les précédentes.
  const candidats = (s?.dept ?? []).filter((p) => max == null || p.annee <= max);
  const maxNb = Math.max(0, ...candidats.map((p) => p.nb ?? 0));
  const complets = candidats.filter((p) => p.nb == null || p.nb >= 0.8 * maxNb);
  const last = complets[complets.length - 1];
  if (!last) return null;
  const fr = s.fr.find((p) => p.annee === last.annee)?.valeur ?? null;
  const r = d.rangs[ind];
  return {
    annee: last.annee,
    valeur: last.valeur,
    fr,
    ecart: fr ? (last.valeur / fr - 1) * 100 : null,
    rang: r && r.annee === last.annee && r.nb >= MIN_DEPTS_RANG ? { rang: r.rang, nb: r.nb } : null,
  };
}

/** Indicateurs d'une même famille (préfixe « energie_mwh: »…), à une année. */
export function famille(d: DepartementData, prefixe: string, annee: number): Array<{ cle: string; valeur: number; fr: number | null }> {
  return Object.entries(d.stats)
    .filter(([k]) => k.startsWith(prefixe))
    .map(([k, s]) => ({
      cle: k.slice(prefixe.length),
      valeur: s.dept.find((p) => p.annee === annee)?.valeur ?? NaN,
      fr: s.fr.find((p) => p.annee === annee)?.valeur ?? null,
    }))
    .filter((x) => Number.isFinite(x.valeur));
}

/**
 * Dernière année disponible pour une famille d'indicateurs (≤ max), en
 * écartant les années en cours de collecte (couverture < 80 % du maximum).
 */
export function derniereAnneeFamille(d: DepartementData, prefixe: string, max?: number): number | null {
  const couverture = new Map<number, number>();
  for (const [k, s] of Object.entries(d.stats)) {
    if (!k.startsWith(prefixe)) continue;
    for (const p of s.dept) {
      if (max != null && p.annee > max) continue;
      couverture.set(p.annee, Math.max(couverture.get(p.annee) ?? 0, p.nb ?? 1));
    }
  }
  const maxNb = Math.max(0, ...couverture.values());
  const annees = [...couverture.entries()]
    .filter(([, nb]) => nb >= 0.8 * maxNb)
    .map(([a]) => a);
  return annees.length ? Math.max(...annees) : null;
}

/** Valeur à une année donnée (ou null). */
export function aLAnnee(d: DepartementData, ind: string, annee: number): number | null {
  return serie(d, ind).find((p) => p.annee === annee)?.valeur ?? null;
}

/** « 12 % au-dessus de la moyenne nationale », « proche de la moyenne nationale » */
export function vsFrance(ecart: number | null, ref = "de la moyenne nationale"): string | null {
  if (ecart == null) return null;
  const a = Math.abs(ecart);
  if (a < 3) return `proche ${ref}`;
  return `${fmt.ratio(a)} % ${ecart > 0 ? "au-dessus" : "en dessous"} ${ref}`;
}

/** « 3e département le plus endetté » / « 5e plus faible » */
export function rangTexte(rang: { rang: number; nb: number }, haut: string, bas: string): string {
  if (rang.rang <= Math.ceil(rang.nb / 2)) {
    return rang.rang === 1 ? `le département ${haut}` : `le ${ordinal(rang.rang)} département ${haut}`;
  }
  const inv = rang.nb - rang.rang + 1;
  return inv === 1 ? `le département ${bas}` : `le ${ordinal(inv)} département ${bas}`;
}

/** Évolution de la population sur `ans` années (en %), département et France. */
export function evolutionPopulation(d: DepartementData, ans = 10) {
  const s = serie(d, "population");
  const last = s[s.length - 1];
  if (!last) return null;
  const avant = s.find((p) => p.annee === last.annee - ans);
  if (!avant) return null;
  const fr = d.stats.population?.fr ?? [];
  const frLast = fr.find((p) => p.annee === last.annee)?.valeur;
  const frAvant = fr.find((p) => p.annee === last.annee - ans)?.valeur;
  return {
    de: avant.annee,
    a: last.annee,
    pct: (last.valeur / avant.valeur - 1) * 100,
    fr: frLast && frAvant ? (frLast / frAvant - 1) * 100 : null,
  };
}

const ORDRE_NOTES = ["AAA", "AA", "A", "BBB", "BB", "B", "CCC"] as const;

/** Répartition des communes par note de santé financière, dernière année. */
export function repartitionNotes(d: DepartementData, max?: number) {
  const annee = derniere(d, "score_median", max)?.annee;
  if (annee == null) return null;
  const notes = ORDRE_NOTES.map((note) => ({ note, nb: aLAnnee(d, `note:${note}`, annee) ?? 0 }));
  const total = notes.reduce((s, n) => s + n.nb, 0);
  if (!total) return null;
  return { annee, total, notes };
}

/** Capacité de désendettement agrégée : dette totale / épargne brute totale. */
export function desendettement(d: DepartementData, max?: number) {
  const dette = derniere(d, "total:Encours de dette", max);
  if (!dette) return null;
  const epargne = aLAnnee(d, "total:Epargne brute", dette.annee);
  const frEp = d.stats["total:Epargne brute"]?.fr.find((p) => p.annee === dette.annee)?.valeur;
  return {
    annee: dette.annee,
    ans: epargne && epargne > 0 ? dette.valeur / epargne : null,
    fr: dette.fr && frEp && frEp > 0 ? dette.fr / frEp : null,
  };
}

// ── Résumé ───────────────────────────────────────────────────────────────────

export function phrasesEssentiel(d: DepartementData): string[] {
  const out: string[] = [];

  const pop = derniere(d, "population");
  const evo = evolutionPopulation(d);
  if (pop) {
    let p = `Le département compte ${fmt.nb(pop.valeur)} habitants répartis dans ${fmt.nb(d.nb_communes)} communes (${pop.annee})`;
    if (evo) {
      p += `. Sa population a ${evo.pct >= 0 ? "augmenté" : "baissé"} de ${fmt.ratio(Math.abs(evo.pct))} % en ${evo.a - evo.de} ans`;
      if (evo.fr != null) p += ` (France : ${fmt.ecart(evo.fr)})`;
    }
    out.push(p + ".");
  }

  const dette = derniere(d, "eph:Encours de dette");
  if (dette) {
    let p = `La dette cumulée des communes représente ${fmt.eph(dette.valeur)} en ${dette.annee}`;
    const vs = vsFrance(dette.ecart);
    if (vs && dette.fr != null) p += `, ${vs} (${fmt.eph(dette.fr)})`;
    if (dette.rang) p += ` : c'est ${rangTexte(dette.rang, "le plus endetté", "le moins endetté")}`;
    out.push(p + ".");
  }

  const notes = repartitionNotes(d);
  if (notes) {
    const bonnes = notes.notes.filter((n) => ["AAA", "AA", "A"].includes(n.note)).reduce((s, n) => s + n.nb, 0);
    const fragiles = notes.notes.filter((n) => ["BB", "B", "CCC"].includes(n.note)).reduce((s, n) => s + n.nb, 0);
    out.push(
      `${fmt.ratio((bonnes / notes.total) * 100)} % des communes ont une santé financière notée A ou mieux en ${notes.annee}${fragiles ? ` ; ${fmt.nb(fragiles)} sont jugées fragiles ou en difficulté (BB à CCC)` : ""}.`,
    );
  }

  const tfb = derniere(d, "tfb_global");
  if (tfb) {
    let p = `Le taux global moyen de taxe foncière est de ${fmt.pct(tfb.valeur)} (${tfb.annee})`;
    if (tfb.fr != null) p += `, contre ${fmt.pct(tfb.fr)} en moyenne en France`;
    out.push(p + ".");
  }

  const prix = derniere(d, "prix_m2");
  if (prix) {
    let p = `Le prix moyen de l'immobilier est de ${fmt.eur(prix.valeur)} le m² (${prix.annee})`;
    const vs = vsFrance(prix.ecart);
    if (vs) p += `, ${vs}`;
    out.push(p + ".");
  }

  const rev = derniere(d, "revenu_median");
  const pauv = rev ? aLAnnee(d, "taux_pauvrete", rev.annee) : null;
  if (rev) {
    // Filosofi ne publie pas de médiane départementale dans nos données :
    // c'est une moyenne des médianes communales, à présenter comme telle.
    let p = `En moyenne, le revenu médian des communes est d'environ ${fmt.eur(rev.valeur)} par an et par unité de consommation (${rev.annee})`;
    if (pauv != null) p += `, et leur taux de pauvreté moyen de ${fmt.pct1(pauv)}`;
    out.push(p + ".");
  }

  const derniereElection = d.presidentielles[0];
  const pres = derniereElection?.tours.t1;
  if (pres?.dept.length) {
    const tete = pres.dept[0];
    const fr = pres.fr.find((c) => c.candidat === tete.candidat);
    out.push(
      `Au 1er tour de la présidentielle ${derniereElection.annee}, ${tete.candidat} est arrivé en tête avec ${fmt.pct1(tete.pct)} des voix${fr ? ` (France : ${fmt.pct1(fr.pct)})` : ""}.`,
    );
  }
  return out;
}

// ── FAQ ──────────────────────────────────────────────────────────────────────

export function buildFaqDept(d: DepartementData): Array<{ q: string; a: string }> {
  const nom = d.nom ?? d.code;
  const faq: Array<{ q: string; a: string }> = [];

  const pop = derniere(d, "population");
  if (pop) {
    faq.push({
      q: `Combien d'habitants et de communes compte le département ${nom} (${d.code}) ?`,
      a: `Le département compte ${fmt.nb(pop.valeur)} habitants en ${pop.annee}, répartis dans ${fmt.nb(d.nb_communes)} communes.`,
    });
  }
  const dette = derniere(d, "eph:Encours de dette");
  if (dette) {
    const vs = vsFrance(dette.ecart);
    faq.push({
      q: `Les communes du département ${nom} sont-elles endettées ?`,
      a: `En ${dette.annee}, la dette cumulée des communes du département représente ${fmt.eph(dette.valeur)}${vs && dette.fr != null ? `, ${vs} (${fmt.eph(dette.fr)})` : ""}.`,
    });
  }
  const tfb = derniere(d, "tfb_global");
  const cl = d.classements.taxe_fonciere;
  if (tfb) {
    faq.push({
      q: `Quel est le taux de taxe foncière dans le département ${nom} ?`,
      a: `Le taux global moyen de taxe foncière sur le bâti est de ${fmt.pct(tfb.valeur)} en ${tfb.annee}${cl ? `. Il va de ${fmt.pct(cl.bas[0].valeur)} (${cl.bas[0].nom}) à ${fmt.pct(cl.haut[0].valeur)} (${cl.haut[0].nom})` : ""}.`,
    });
  }
  const prix = d.classements.prix_m2;
  if (prix) {
    faq.push({
      q: `Où l'immobilier est-il le plus cher dans le département ${nom} ?`,
      a: `En ${prix.annee}, les prix moyens au m² les plus élevés sont relevés à ${prix.haut.slice(0, 3).map((c) => `${c.nom} (${fmt.eur(c.valeur)})`).join(", ")}.`,
    });
  }
  const pres = d.presidentielles[0];
  if (pres?.tours.t1?.dept.length) {
    const t1 = pres.tours.t1.dept.slice(0, 3);
    faq.push({
      q: `Qui est arrivé en tête de la présidentielle ${pres.annee} dans le département ${nom} ?`,
      a: `Au 1er tour : ${t1.map((c) => `${c.candidat} (${fmt.pct1(c.pct)})`).join(", ")}.${pres.tours.t2?.dept.length ? ` Au 2nd tour : ${pres.tours.t2.dept.map((c) => `${c.candidat} (${fmt.pct1(c.pct)})`).join(", ")}.` : ""}`,
    });
  }
  return faq.map((f) => ({ ...f, a: majuscule(f.a) }));
}
