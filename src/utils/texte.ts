/** Formatage des nombres dans les textes générés (pages commune et département). */

const fmtNb = new Intl.NumberFormat("fr-FR");
const fmtDec1 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

// Espace insécable avant les unités : pas de « 16,5 » / « % » sur deux lignes
const NB = "\u00a0";

export const fmt = {
  nb: (n: number) => fmtNb.format(Math.round(n)),
  eur: (n: number) => `${fmtNb.format(Math.round(n))}${NB}€`,
  eph: (n: number) => `${fmtNb.format(Math.round(n))}${NB}€/hab`,
  pct: (n: number) => `${n.toFixed(2).replace(".", ",")}${NB}%`,
  pct1: (n: number) => `${fmtDec1.format(n)}${NB}%`,
  ratio: (n: number) => `${fmtDec1.format(n)}`,
  ecart: (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${fmtDec1.format(Math.abs(n))}${NB}%`,
};

/** 1er, 2e, 3e… */
export const ordinal = (n: number) => (n === 1 ? "1er" : `${n}e`);

export const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
