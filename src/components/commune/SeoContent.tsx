import Link from "next/link";
import type { ReactNode } from "react";
import { communeHref } from "@/src/utils/slug";
import { SITE_URL } from "@/src/constants";
import { trancheLabel } from "@/src/utils/format";
import type { CommuneInfo, CommuneLien, CommuneSeo, PointSerie } from "@/src/types";
import {
  aNom, deNom, eph, evolutions, fmt, lignesComparaison, phrasesEssentiel,
  phrasesRatios, qualifEcart, ratios, trancheTexte, verdict,
  type EvolutionItem, type LigneComparaison,
} from "./analyse";

/**
 * Blocs de l'onglet « Général » d'une fiche commune, et helpers de
 * métadonnées (description, FAQ, JSON-LD).
 *
 * Purement présentiels : rendus côté serveur au premier chargement (le texte
 * est dans le HTML, lisible sans JavaScript), puis côté client quand l'année
 * change. Les phrases viennent de ./analyse.
 */

// ── Meta description ─────────────────────────────────────────────────────────

/** Meta description optimisée pour la requête « nom de la commune ». */
export function buildDescription(info: CommuneInfo, seo: CommuneSeo | null): string {
  const dept = info.departement_code ? ` (${info.departement_code})` : "";
  const lieu = [info.departement_nom, info.region_nom].filter(Boolean).join(", ");
  const bits: string[] = [];
  if (info.population != null) bits.push(`${fmt.nb(info.population)} habitants`);
  const dette = eph(seo, "Encours de dette");
  if (dette != null) bits.push(`dette ${fmt.eph(dette)}`);
  const tfb = seo?.fiscalite?.taux_global_tfb;
  if (tfb != null) bits.push(`taxe foncière ${fmt.pct(tfb)}`);
  if (seo?.score?.note) bits.push(`santé financière ${seo.score.note}`);
  const annee = seo?.finances.annee ?? seo?.fiscalite?.annee ?? null;
  const head = `${info.nom}${dept}${lieu ? ` — ${lieu}` : ""}`;
  const intro = bits.length
    ? `${head} : ${bits.join(", ")}${annee ? ` (${annee})` : ""}.`
    : `${head}.`;
  return `${intro} Budget, impôts locaux, dette, comparaison avec les communes de même taille, immobilier et élus.`;
}

// ── Briques d'interface ──────────────────────────────────────────────────────

function Row({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5 border-b border-slate-800/60 last:border-0">
      <span className="text-xs text-slate-400">{label}</span>
      <span className="text-right">
        <span className="text-sm font-semibold tabular-nums text-white">{value}</span>
        {hint && <span className="block text-[10px] text-slate-500">{hint}</span>}
      </span>
    </div>
  );
}

/** Onglets de la fiche vers lesquels l'onglet Général peut renvoyer. */
export type OngletCible = "finances" | "comparaison" | "immobilier" | "conseil" | "comptable";

/** Ouvre un autre onglet de la fiche ; absent si l'onglet n'existe pas pour cette commune. */
export type Navigation = (onglet: OngletCible) => (() => void) | undefined;

function LienOnglet({ onClick, label = "Voir le détail" }: { onClick?: () => void; label?: string }) {
  if (!onClick) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-medium text-blue-400 hover:text-blue-300 transition-colors"
    >
      {label} <span aria-hidden>→</span>
    </button>
  );
}

function Card({
  title, source, children, texte, details, lien,
}: {
  title: string;
  source?: string;
  children?: ReactNode;
  /** Phrase visible sous les chiffres */
  texte?: string | null;
  /** Explications repliées (« En savoir plus »), toujours présentes dans le HTML */
  details?: string[];
  lien?: { onClick?: () => void; label?: string };
}) {
  return (
    <section className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col">
      <h2 className="text-sm font-semibold text-white mb-3">{title}</h2>
      {children}
      {texte && <p className="mt-3 text-[13px] leading-relaxed text-slate-300">{texte}</p>}
      {details && details.length > 0 && (
        <details className="group mt-2">
          <summary className="cursor-pointer list-none text-xs text-slate-500 hover:text-slate-300 transition-colors [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">En savoir plus</span>
            <span className="hidden group-open:inline">Masquer</span>
          </summary>
          <div className="mt-2 space-y-2 text-[13px] leading-relaxed text-slate-400">
            {details.map((t) => <p key={t}>{t}</p>)}
          </div>
        </details>
      )}
      <div className="mt-auto pt-3 flex items-end justify-between gap-3">
        {source ? <p className="text-[10px] text-slate-600">{source}</p> : <span />}
        {lien && <LienOnglet {...lien} />}
      </div>
    </section>
  );
}

function SectionTitle({ title, sub, lien }: { title: string; sub?: string; lien?: { onClick?: () => void; label?: string } }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
      <div>
        <h2 className="text-lg font-bold text-white">{title}</h2>
        {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
      </div>
      {lien && <LienOnglet {...lien} />}
    </div>
  );
}

// ── 1. L'essentiel ────────────────────────────────────────────────────────────

/** Résumé en quelques phrases ; les chiffres clés sont déjà dans le bandeau du haut. */
export function Essentiel({ info, seo }: { info: CommuneInfo; seo: CommuneSeo | null }) {
  const phrases = phrasesEssentiel(info, seo);
  if (phrases.length === 0) return null;
  return (
    <section className="relative overflow-hidden rounded-2xl border border-blue-900/50 bg-gradient-to-br from-blue-950/60 via-slate-900 to-slate-900 p-5 sm:p-6">
      <div className="absolute inset-y-0 left-0 w-1 bg-blue-500/70" aria-hidden />
      <h2 className="text-lg font-bold text-white mb-3">L&apos;essentiel sur {info.nom}</h2>
      <ul className="space-y-2 text-sm leading-relaxed text-slate-300 max-w-4xl">
        {phrases.map((p) => (
          <li key={p} className="flex gap-2.5">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-400" aria-hidden />
            <span>{p}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── 2. Cartes thématiques ────────────────────────────────────────────────────

export function ThemeCards({
  info, seo, naviguer,
}: { info: CommuneInfo; seo: CommuneSeo | null; naviguer?: Navigation }) {
  const nom = info.nom;
  const annee = seo?.finances.annee ?? null;
  const ag = (k: Parameters<typeof eph>[1]) => seo?.finances.agregats[k] ?? null;
  const recTot = ag("Recettes totales");
  const depTot = ag("Dépenses totales");
  const epb = ag("Epargne brute");
  const dette = ag("Encours de dette");
  const impots = ag("Impôts et taxes");
  const hasFinances = [recTot, depTot, epb, dette, impots].some((a) => a != null);
  const r = ratios(seo);

  // Budget : une phrase de synthèse visible, les explications repliées
  const resume = [
    r.epargneNegative
      ? "épargne brute négative"
      : r.tauxEpargne != null ? `épargne brute à ${fmt.ratio(r.tauxEpargne)} % des recettes de fonctionnement` : null,
    r.desendettement != null ? `dette remboursable en ${fmt.ratio(r.desendettement)} ans d'épargne` : null,
  ].filter(Boolean);
  const texteBudget = resume.length
    ? `${majusculeInit(resume.join(", "))}.`
    : null;

  const fisc = seo?.fiscalite ?? null;
  const hasFisc = fisc != null && (fisc.taux_commune_tfb != null || fisc.taux_global_tfb != null || fisc.taux_global_th != null);
  const detailsFisc: string[] = [];
  if (fisc?.taux_global_tfb != null) {
    detailsFisc.push("Le taux s'applique à la base d'imposition du logement, égale à la moitié de sa valeur locative cadastrale. Le taux global additionne les parts de la commune et des autres collectivités.");
  }
  if (fisc?.taux_global_th != null && fisc.annee >= 2023) {
    detailsFisc.push("Depuis 2023, la taxe d'habitation ne concerne plus que les résidences secondaires et certains locaux.");
  }

  const immo = seo?.immobilier ?? null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
      {hasFinances && (
        <Card
          title={`Budget et dette${annee ? ` en ${annee}` : ""}`}
          source="Source : OFGL / DGCL"
          texte={texteBudget}
          details={phrasesRatios(info, seo)}
          lien={{ onClick: naviguer?.("finances") }}
        >
          {recTot?.montant != null && <Row label="Recettes totales" value={fmt.eur(recTot.montant)} hint={recTot.euros_par_habitant != null ? fmt.eph(recTot.euros_par_habitant) : undefined} />}
          {depTot?.montant != null && <Row label="Dépenses totales" value={fmt.eur(depTot.montant)} hint={depTot.euros_par_habitant != null ? fmt.eph(depTot.euros_par_habitant) : undefined} />}
          {epb?.montant != null && <Row label="Épargne brute" value={fmt.eur(epb.montant)} hint={epb.euros_par_habitant != null ? fmt.eph(epb.euros_par_habitant) : undefined} />}
          {dette?.montant != null && <Row label="Encours de dette" value={fmt.eur(dette.montant)} hint={dette.euros_par_habitant != null ? fmt.eph(dette.euros_par_habitant) : undefined} />}
        </Card>
      )}

      {hasFisc && fisc && (
        <Card
          title={`Impôts locaux (${fisc.annee})`}
          source="Source : DGFiP"
          texte={fisc.taux_global_tfb != null
            ? `${majusculeInit(aNom(nom))}, le taux global de taxe foncière est de ${fmt.pct(fisc.taux_global_tfb)}${fisc.taux_commune_tfb != null ? `, dont ${fmt.pct(fisc.taux_commune_tfb)} voté par la commune` : ""}.`
            : null}
          details={detailsFisc}
          lien={{ onClick: naviguer?.("comptable"), label: "Fiscalité détaillée" }}
        >
          {fisc.taux_global_tfb != null && <Row label="Taxe foncière (taux global)" value={fmt.pct(fisc.taux_global_tfb)} />}
          {fisc.taux_commune_tfb != null && <Row label="dont part communale" value={fmt.pct(fisc.taux_commune_tfb)} />}
          {fisc.taux_global_th != null && <Row label="Taxe d'habitation (taux global)" value={fmt.pct(fisc.taux_global_th)} />}
          {impots?.euros_par_habitant != null && <Row label="Impôts et taxes perçus" value={fmt.eph(impots.euros_par_habitant)} hint={annee ? `budget ${annee}` : undefined} />}
        </Card>
      )}

      {immo?.prix_m2_moyen != null && (
        <Card
          title={`Immobilier (${immo.annee})`}
          source="Source : DVF"
          texte={`Prix moyen des ventes ${aNom(nom)} en ${immo.annee}${immo.nb_mutations ? `, sur ${fmt.nb(immo.nb_mutations)} ventes` : ""}.`}
          lien={{ onClick: naviguer?.("immobilier") }}
        >
          <Row label="Prix moyen au m²" value={fmt.eur(immo.prix_m2_moyen)} />
          {immo.nb_mutations != null && <Row label="Ventes" value={fmt.nb(immo.nb_mutations)} />}
        </Card>
      )}

      {seo?.maire && (
        <Card
          title="Élus"
          source="Source : RNE"
          lien={{ onClick: naviguer?.("conseil"), label: "Conseil municipal" }}
        >
          <Row label="Maire" value={`${seo.maire.prenom} ${seo.maire.nom}`} />
        </Card>
      )}
    </div>
  );
}

const majusculeInit = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

// ── 3. Comparaison ───────────────────────────────────────────────────────────

/** Barre de position dans la distribution nationale de la strate. */
function PositionBar({ position }: { position: number }) {
  const pct = Math.min(Math.max(position, 0), 1) * 100;
  return (
    <div>
      <div className="relative h-1.5 w-full rounded-full bg-slate-800" aria-hidden>
        <div className="absolute inset-y-0 left-[10%] right-[10%] rounded-full bg-slate-700" />
        <div className="absolute left-1/2 top-[-3px] h-[12px] w-px bg-slate-500" />
        <div
          className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900 bg-blue-400"
          style={{ left: `${pct}%` }}
        />
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-slate-600" aria-hidden>
        <span>plus bas</span><span>médiane</span><span>plus haut</span>
      </div>
    </div>
  );
}

function EcartChip({ ecart }: { ecart: number }) {
  const a = Math.abs(ecart);
  const cls = a < 5
    ? "bg-slate-800 text-slate-300"
    : ecart > 0
      ? a >= 40 ? "bg-amber-500/20 text-amber-300" : "bg-amber-500/10 text-amber-200"
      : a >= 40 ? "bg-sky-500/20 text-sky-300" : "bg-sky-500/10 text-sky-200";
  return <span className={`inline-block rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums ${cls}`}>{fmt.ecart(ecart)}</span>;
}

function CarteIndicateur({ seo, l }: { seo: CommuneSeo; l: LigneComparaison }) {
  const v = verdict(seo, l);
  return (
    <article className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-xs font-medium text-slate-400">{l.ind.label}</h3>
          <p className="text-xl font-bold text-white tabular-nums">{fmt.eph(l.valeur)}</p>
        </div>
        {l.ecart != null && <EcartChip ecart={l.ecart} />}
      </div>
      {l.position != null && <PositionBar position={l.position} />}
      <div className="space-y-1.5 text-[13px] leading-snug">
        {v.tranche && <p className="text-slate-300">{v.tranche}</p>}
        {v.decile && (
          <p className="rounded-lg bg-blue-500/10 border border-blue-500/20 px-2.5 py-1.5 text-blue-200">{v.decile}</p>
        )}
        {v.dept && <p className="text-slate-500">{v.dept}</p>}
      </div>
    </article>
  );
}

export function Comparaison({
  info, seo, naviguer,
}: { info: CommuneInfo; seo: CommuneSeo | null; naviguer?: Navigation }) {
  const lignes = lignesComparaison(seo).filter((l) => l.ecart != null || l.rangDept != null);
  if (!seo || lignes.length === 0) return null;
  const avecTranche = lignes.some((l) => l.ecart != null);
  const tranche = trancheTexte(seo.tranche_population);
  const nbTranche = Object.values(seo.comparaison_tranche ?? {})[0]?.nb_communes;

  return (
    <section>
      <SectionTitle
        title={`Comment se situe ${info.nom} ?`}
        lien={{ onClick: naviguer?.("comparaison"), label: "Comparaison détaillée" }}
        sub={[
          avecTranche && tranche
            ? `Montants par habitant comparés aux ${nbTranche ? fmt.nb(nbTranche) + " " : ""}communes ${tranche} en France`
            : "Montants par habitant comparés aux communes du département",
          seo.finances.annee ? `budget ${seo.finances.annee}` : null,
        ].filter(Boolean).join(" — ")}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {lignes.map((l) => <CarteIndicateur key={l.ind.cle} seo={seo} l={l} />)}
      </div>
    </section>
  );
}

// ── 4. Évolution ─────────────────────────────────────────────────────────────

function Sparkline({ serie }: { serie: Array<{ annee: number; valeur: number }> }) {
  const w = 160, h = 44, pad = 4;
  const vals = serie.map((p) => p.valeur);
  const min = Math.min(...vals), max = Math.max(...vals);
  const span = max - min || 1;
  const pts = serie.map((p, i) => {
    const x = pad + (i / Math.max(serie.length - 1, 1)) * (w - 2 * pad);
    const y = h - pad - ((p.valeur - min) / span) * (h - 2 * pad);
    return [x, y] as const;
  });
  const last = pts[pts.length - 1];
  const line = pts.map(([x, y]) => `${x},${y}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-11" preserveAspectRatio="none" aria-hidden>
      <polygon points={`${pad},${h} ${line} ${w - pad},${h}`} className="fill-blue-500/10" />
      <polyline points={line} fill="none" stroke="currentColor" strokeWidth="2"
        vectorEffect="non-scaling-stroke" className="text-blue-400" />
      <circle cx={last[0]} cy={last[1]} r="2.5" className="fill-blue-300" />
    </svg>
  );
}

const SENS_CLS: Record<EvolutionItem["sens"], string> = {
  hausse: "bg-amber-500/10 text-amber-200",
  baisse: "bg-sky-500/10 text-sky-200",
  stable: "bg-slate-800 text-slate-300",
};

function CarteEvolution({ e }: { e: EvolutionItem }) {
  const a = e.serie[0], b = e.serie[e.serie.length - 1];
  return (
    <article className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-xs font-medium text-slate-400">{e.label}</h3>
        <span className={`rounded-md px-1.5 py-0.5 text-xs font-semibold tabular-nums ${SENS_CLS[e.sens]}`}>{e.variation}</span>
      </div>
      <Sparkline serie={e.serie} />
      <div className="flex justify-between text-[11px] tabular-nums">
        <span className="text-slate-500">{a.annee} · {e.format(a.valeur)}</span>
        <span className="text-white font-semibold">{b.annee} · {e.format(b.valeur)}</span>
      </div>
      <p className="text-[13px] leading-snug text-slate-400">{e.texte}</p>
    </article>
  );
}

export function Evolution({
  info, seo, naviguer,
}: { info: CommuneInfo; seo: CommuneSeo | null; naviguer?: Navigation }) {
  const items = evolutions(seo);
  if (items.length === 0) return null;
  const premiere = Math.min(...items.map((e) => e.serie[0].annee));
  return (
    <section>
      <SectionTitle
        title={`Évolution ${deNom(info.nom)} depuis ${premiere}`}
        lien={{ onClick: naviguer?.("finances"), label: "Toutes les séries" }}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {items.map((e) => <CarteEvolution key={e.id} e={e} />)}
      </div>
    </section>
  );
}

// ── 5. FAQ ───────────────────────────────────────────────────────────────────

/**
 * FAQ commune (5 questions max) — affichée en accordéon et injectée en JSON-LD
 * FAQPage. Google exige que les questions du JSON-LD soient visibles sur la page :
 * les deux listes restent donc identiques.
 */
export function buildFaq(info: CommuneInfo, seo: CommuneSeo | null): Array<{ q: string; a: string }> {
  const nom = info.nom;
  const de = deNom(nom);
  const annee = seo?.finances.annee ?? null;
  const anneeTxt = annee ? ` en ${annee}` : "";
  const tranche = trancheTexte(seo?.tranche_population);
  const comp = new Map(lignesComparaison(seo).map((l) => [l.ind.cle, l]));
  const vsMoy = (cle: Parameters<typeof eph>[1]) => {
    const l = comp.get(cle);
    return l?.ecart != null && l.moyenne != null && tranche
      ? ` C'est ${qualifEcart(l.ecart)} des communes ${tranche} (${fmt.eph(l.moyenne)}).`
      : "";
  };
  const faq: Array<{ q: string; a: string }> = [];

  const recTot = seo?.finances.agregats["Recettes totales"]?.montant;
  const depTot = seo?.finances.agregats["Dépenses totales"]?.montant;
  if (recTot != null || depTot != null) {
    const parts: string[] = [];
    if (recTot != null) parts.push(`${fmt.eur(recTot)} de recettes`);
    if (depTot != null) parts.push(`${fmt.eur(depTot)} de dépenses`);
    faq.push({
      q: `Quel est le budget ${de}${anneeTxt} ?`,
      a: `Le budget principal ${de}${anneeTxt} totalise ${parts.join(" et ")}.`,
    });
  }

  const dette = seo?.finances.agregats["Encours de dette"];
  if (dette?.euros_par_habitant != null) {
    const r = ratios(seo);
    faq.push({
      q: `Quelle est la dette ${de} ?`,
      a: `L'encours de dette ${de}${anneeTxt} est de ${fmt.eph(dette.euros_par_habitant)}${dette.montant != null ? `, soit ${fmt.eur(dette.montant)} au total` : ""}.${vsMoy("Encours de dette")}${r.desendettement != null ? ` Sa capacité de désendettement est de ${fmt.ratio(r.desendettement)} ans.` : ""}`,
    });
  }

  if (seo?.score?.score != null && seo.score.note) {
    const r = phrasesRatios(info, seo);
    faq.push({
      q: `${nom} est-elle bien gérée financièrement ?`,
      a: `Le score de santé financière VilleTracker ${de} est de ${seo.score.score}/100 (note ${seo.score.note}) en ${seo.score.annee}.${r.length ? " " + r.slice(0, 2).join(" ") : ""}`,
    });
  }

  const tfb = seo?.fiscalite?.taux_global_tfb ?? null;
  if (tfb != null) {
    faq.push({
      q: `Quel est le taux de taxe foncière ${aNom(nom)} ?`,
      a: `Le taux global de taxe foncière sur les propriétés bâties ${aNom(nom)} est de ${fmt.pct(tfb)} en ${seo!.fiscalite!.annee}${seo!.fiscalite!.taux_commune_tfb != null ? `, dont ${fmt.pct(seo!.fiscalite!.taux_commune_tfb)} pour la commune` : ""}.`,
    });
  }



  if (seo?.maire) {
    faq.push({
      q: `Qui est le maire ${de} ?`,
      a: `Le maire ${de} est ${seo.maire.prenom} ${seo.maire.nom}.`,
    });
  }





  return faq;
}

export function FaqBlock({ info, seo }: { info: CommuneInfo; seo: CommuneSeo | null }) {
  const faq = buildFaq(info, seo);
  if (faq.length === 0) return null;
  return (
    <section>
      <SectionTitle title={`Questions fréquentes sur ${info.nom}`} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {faq.map((f) => (
          <details key={f.q} className="group bg-slate-900 border border-slate-800 rounded-xl px-4 py-3 self-start open:bg-slate-800/60 transition-colors">
            <summary className="cursor-pointer list-none flex items-center justify-between gap-2 text-sm font-semibold text-white [&::-webkit-details-marker]:hidden">
              {f.q}
              <span className="text-slate-500 group-open:rotate-180 transition-transform text-xs" aria-hidden>▼</span>
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

// ── 6. Maillage interne (« Voir aussi ») ─────────────────────────────────────

function LinkCard({ c }: { c: CommuneLien }) {
  return (
    <Link
      href={communeHref(c.code_insee, c.nom)}
      className="group bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 hover:border-blue-500/40 hover:bg-slate-800/80 transition-colors"
    >
      <span className="block text-sm font-medium text-slate-200 group-hover:text-white truncate">{c.nom}</span>
      {c.population != null && (
        <span className="block text-[11px] text-slate-500 tabular-nums">{fmt.nb(c.population)} hab.</span>
      )}
    </Link>
  );
}

function LinkGroup({ title, items }: { title: string; items: CommuneLien[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2.5">{title}</h3>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {items.map((c) => <LinkCard key={c.code_insee} c={c} />)}
      </div>
    </div>
  );
}

/** Bloc « Voir aussi » : communes comparables, top département, CP communs. */
export function LinksBlock({ info, seo }: { info: CommuneInfo; seo: CommuneSeo | null }) {
  const comparables = seo?.comparables ?? [];
  const comparablesIds = new Set(comparables.map((c) => c.code_insee));
  const topDept = (seo?.top_departement ?? []).filter((c) => !comparablesIds.has(c.code_insee));
  const partageCp = seo?.partage_code_postal ?? [];

  return (
    <nav aria-label="Communes liées" className="space-y-5">
      <SectionTitle title="Voir aussi" />
      <LinkGroup
        title={`Communes de taille proche${info.departement_nom ? ` — ${info.departement_nom}` : ""}`}
        items={comparables}
      />
      <LinkGroup
        title={`Principales communes${info.departement_nom ? ` — ${info.departement_nom}` : ""}`}
        items={topDept}
      />
      <LinkGroup title={`Même code postal que ${info.nom}`} items={partageCp} />
      {info.departement_code && (
        <Link
          href={`/departement/${info.departement_code}`}
          className="inline-flex items-center gap-2 bg-blue-600/15 border border-blue-500/30 text-blue-300 hover:bg-blue-600/25 hover:text-blue-200 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors"
        >
          Toutes les communes du département {info.departement_nom ?? info.departement_code} ({info.departement_code})
          <span aria-hidden>→</span>
        </Link>
      )}
    </nav>
  );
}

// ── JSON-LD ──────────────────────────────────────────────────────────────────

/** JSON-LD de la fiche : City + BreadcrumbList + FAQPage. */
export function buildJsonLd(info: CommuneInfo, seo: CommuneSeo | null, codeInsee: string) {
  const url = `${SITE_URL}${communeHref(codeInsee, info.nom)}`;
  const faq = buildFaq(info, seo);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "City",
        "@id": `${url}#city`,
        name: info.nom,
        url,
        identifier: { "@type": "PropertyValue", propertyID: "INSEE", value: info.code_insee },
        // schema.org n'a pas de propriété `population` sur City/Place
        ...(info.population != null
          ? { additionalProperty: { "@type": "PropertyValue", name: "Population", value: info.population } }
          : {}),
        address: {
          "@type": "PostalAddress",
          addressLocality: info.nom,
          ...(info.departement_nom ? { addressRegion: info.departement_nom } : {}),
          addressCountry: "FR",
          ...(info.codes_postaux?.length ? { postalCode: info.codes_postaux[0] } : {}),
        },
        ...(info.departement_code
          ? {
              containedInPlace: {
                "@type": "AdministrativeArea",
                name: info.departement_nom,
                url: `${SITE_URL}/departement/${info.departement_code}`,
              },
            }
          : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Accueil", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Départements", item: `${SITE_URL}/departements` },
          ...(info.departement_code
            ? [{ "@type": "ListItem", position: 3, name: info.departement_nom, item: `${SITE_URL}/departement/${info.departement_code}` }]
            : []),
          { "@type": "ListItem", position: info.departement_code ? 4 : 3, name: info.nom, item: url },
        ],
      },
      ...(faq.length
        ? [{
            "@type": "FAQPage",
            mainEntity: faq.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          }]
        : []),
    ],
  } as Record<string, unknown>;
}
