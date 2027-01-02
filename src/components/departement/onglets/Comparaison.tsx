'use client';
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/src/api/client";
import type { ComparaisonDepartements, DepartementData } from "@/src/types";
import { fmt, ordinal } from "@/src/utils/texte";
import { Bascule, Panel, SectionTitle, Vide } from "../ui";
import { voisinsDe } from "../voisins";

/**
 * Onglet « Comparaison des départements » : le département face à un groupe
 * (ses voisins par défaut) — score global, atouts / points faibles, duels
 * indicateur par indicateur, face-à-face avec un voisin, classement national.
 */

type Sens = "haut" | "bas" | null;
type Theme = "Finances des communes" | "Habitants et emploi" | "Logement et cadre de vie" | "Santé et sécurité" | "Vie démocratique";

interface Indic {
  cle: string;
  label: string;
  court: string;
  format: (n: number) => string;
  /** Sens dans lequel la valeur est « meilleure » ; null = ni bon ni mauvais (pas compté dans le score) */
  sens: Sens;
  theme: Theme;
}

const INDICS: Indic[] = [
  { cle: "eph:Encours de dette", label: "Dette des communes par habitant", court: "Dette / hab", format: fmt.eph, sens: "bas", theme: "Finances des communes" },
  { cle: "score_median", label: "Santé financière (commune médiane)", court: "Santé financière", format: (n) => `${Math.round(n)}/100`, sens: "haut", theme: "Finances des communes" },
  { cle: "eph:Epargne brute", label: "Épargne des communes par habitant", court: "Épargne / hab", format: fmt.eph, sens: "haut", theme: "Finances des communes" },
  { cle: "eph:Dépenses d'équipement", label: "Investissement par habitant", court: "Investissement / hab", format: fmt.eph, sens: "haut", theme: "Finances des communes" },
  { cle: "tfb_global", label: "Taxe foncière (taux moyen)", court: "Taxe foncière", format: fmt.pct, sens: "bas", theme: "Finances des communes" },
  { cle: "eph:Impôts et taxes", label: "Impôts et taxes perçus par habitant", court: "Impôts / hab", format: fmt.eph, sens: null, theme: "Finances des communes" },
  { cle: "evol_pop_10ans", label: "Croissance démographique sur 10 ans", court: "Croissance 10 ans", format: fmt.ecart, sens: "haut", theme: "Habitants et emploi" },
  { cle: "taux_chomage", label: "Taux de chômage (recensement)", court: "Chômage", format: fmt.pct1, sens: "bas", theme: "Habitants et emploi" },
  { cle: "revenu_median", label: "Revenu médian (moyenne des communes)", court: "Revenu médian", format: fmt.eur, sens: "haut", theme: "Habitants et emploi" },
  { cle: "taux_pauvrete", label: "Taux de pauvreté (moyen)", court: "Pauvreté", format: fmt.pct1, sens: "bas", theme: "Habitants et emploi" },
  { cle: "etablissements_1000hab", label: "Établissements pour 1 000 habitants", court: "Entreprises / 1 000 hab", format: (n) => fmt.ratio(n), sens: "haut", theme: "Habitants et emploi" },
  { cle: "age_moyen", label: "Âge moyen", court: "Âge moyen", format: (n) => `${fmt.ratio(n)} ans`, sens: null, theme: "Habitants et emploi" },
  { cle: "diplome:bac5_plus", label: "Habitants diplômés d'un bac +5 ou plus", court: "Bac +5", format: fmt.pct1, sens: null, theme: "Habitants et emploi" },
  { cle: "pct_monoparentales", label: "Part de familles monoparentales", court: "Monoparentales", format: fmt.pct1, sens: null, theme: "Habitants et emploi" },
  { cle: "pct_menages_une_personne", label: "Part de ménages d'une seule personne", court: "Vivent seuls", format: fmt.pct1, sens: null, theme: "Habitants et emploi" },
  { cle: "densite", label: "Densité de population", court: "Densité", format: (n) => `${fmt.nb(n)} hab/km²`, sens: null, theme: "Habitants et emploi" },
  { cle: "prix_m2", label: "Prix moyen de l'immobilier au m²", court: "Prix au m²", format: fmt.eur, sens: null, theme: "Logement et cadre de vie" },
  { cle: "loyer_m2:appartement", label: "Loyer moyen d'un appartement au m²", court: "Loyer / m²", format: (n) => `${fmt.ratio(n)} €`, sens: null, theme: "Logement et cadre de vie" },
  { cle: "pct_residences_secondaires", label: "Part de résidences secondaires", court: "Résid. secondaires", format: fmt.pct1, sens: null, theme: "Logement et cadre de vie" },
  { cle: "ges_par_habitant", label: "Émissions de gaz à effet de serre par habitant", court: "GES / hab", format: (n) => `${fmt.ratio(n)} t`, sens: "bas", theme: "Logement et cadre de vie" },
  { cle: "eau_durete", label: "Dureté de l'eau du robinet", court: "Dureté de l'eau", format: (n) => `${fmt.ratio(n)} °f`, sens: "bas", theme: "Logement et cadre de vie" },
  { cle: "apl:generalistes", label: "Consultations de généraliste accessibles, par an et par habitant", court: "Généralistes", format: (n) => n.toFixed(1).replace(".", ","), sens: "haut", theme: "Santé et sécurité" },
  { cle: "apl:dentistes", label: "Dentistes accessibles (ETP pour 100 000 habitants)", court: "Dentistes", format: fmt.nb, sens: "haut", theme: "Santé et sécurité" },
  { cle: "delinquance_cambriolages", label: "Cambriolages enregistrés pour 1 000 logements", court: "Cambriolages", format: (n) => fmt.ratio(n), sens: "bas", theme: "Santé et sécurité" },
  { cle: "delinquance_violences", label: "Violences physiques hors famille enregistrées pour 1 000 habitants", court: "Violences", format: (n) => fmt.ratio(n), sens: "bas", theme: "Santé et sécurité" },
  { cle: "delinquance_vols", label: "Vols sans violence enregistrés pour 1 000 habitants", court: "Vols", format: (n) => fmt.ratio(n), sens: "bas", theme: "Santé et sécurité" },
  { cle: "participation:t1", label: "Participation à la présidentielle (1er tour)", court: "Participation", format: fmt.pct1, sens: "haut", theme: "Vie démocratique" },
  { cle: "pct_maires_femmes", label: "Part de femmes maires", court: "Femmes maires", format: fmt.pct1, sens: "haut", theme: "Vie démocratique" },
  { cle: "pct_elus_femmes", label: "Part de conseillères municipales", court: "Conseillères", format: fmt.pct1, sens: "haut", theme: "Vie démocratique" },
];

const THEMES: Theme[] = ["Finances des communes", "Habitants et emploi", "Logement et cadre de vie", "Santé et sécurité", "Vie démocratique"];

type Groupe = "voisins" | "region" | "taille" | "tous";
const GROUPES: Record<Groupe, { bouton: string; titre: (n: number) => string; moyenne: string; points: string }> = {
  voisins: { bouton: "Voisins", titre: (n) => `face à ses ${n} départements voisins`, moyenne: "des voisins", points: "un département voisin" },
  region: { bouton: "Même région", titre: (n) => `face aux ${n} autres départements de sa région`, moyenne: "de la région", points: "un département de la région" },
  taille: { bouton: "Taille comparable", titre: (n) => `face aux ${n} départements de taille comparable`, moyenne: "des départements comparables", points: "un département de taille comparable" },
  tous: { bouton: "Toute la France", titre: (n) => `face aux ${n} autres départements`, moyenne: "des départements", points: "un département" },
};

// En dessous de 2 % d'écart (0,5 point pour la croissance), on parle d'égalité
const SEUIL_EGALITE = 2;
const SEUIL_EGALITE_POINTS = 0.5;
const MEDAILLES = ["🥇", "🥈", "🥉"];

interface Duel {
  ind: Indic;
  annee: number;
  valeur: number;
  moyenne: number;
  fr: number | null;
  /** Écart à la moyenne du groupe : en % (en points pour la croissance) */
  ecart: number;
  verdict: "mieux" | "moins" | "egal" | "neutre";
  /** Rang dans le groupe (1 = meilleur dans le sens de l'indicateur, ou plus élevé si neutre) */
  rang: number;
  taille: number;
  autres: Array<{ code: string; valeur: number }>;
}

const enPoints = (ind: Indic) => ind.cle === "evol_pop_10ans";

export function OngletComparaison({ d, initial }: { d: DepartementData; initial?: ComparaisonDepartements }) {
  const [c, setC] = useState<ComparaisonDepartements | null>(initial ?? null);
  const [erreur, setErreur] = useState(false);
  const [groupeChoisi, setGroupe] = useState<Groupe | null>(null);
  const [adversaire, setAdversaire] = useState<string | null>(null);
  const [indicNational, setIndicNational] = useState(INDICS[0].cle);

  useEffect(() => {
    if (initial) return;
    let annule = false;
    api.getDepartementsComparaison()
      .then((r) => { if (!annule) setC(r); })
      .catch(() => { if (!annule) setErreur(true); });
    return () => { annule = true; };
  }, [initial]);

  const infos = useMemo(() => new Map((c?.departements ?? []).map((x) => [x.code, x])), [c]);
  const nom = (code: string) => (code === "FR" ? "France" : infos.get(code)?.nom ?? code);

  // Membres de chaque groupe disponibles dans les données
  const groupes = useMemo(() => {
    if (!c) return null;
    const dispo = new Set(c.departements.map((x) => x.code));
    const pop = (code: string) => c.indicateurs.population?.valeurs[code] ?? infos.get(code)?.population ?? 0;
    return {
      voisins: voisinsDe(d.code).filter((x) => dispo.has(x)),
      region: c.departements.filter((x) => x.region && x.region === d.region && x.code !== d.code).map((x) => x.code),
      taille: c.departements.filter((x) => x.code !== d.code)
        .sort((a, b) => Math.abs(pop(a.code) - pop(d.code)) - Math.abs(pop(b.code) - pop(d.code)))
        .slice(0, 6).map((x) => x.code),
      tous: c.departements.filter((x) => x.code !== d.code).map((x) => x.code),
    } as Record<Groupe, string[]>;
  }, [c, d.code, d.region, infos]);

  const groupe: Groupe = groupeChoisi
    ?? (groupes?.voisins.length ? "voisins" : groupes?.region.length ? "region" : "taille");
  const membres = useMemo(() => groupes?.[groupe] ?? [], [groupes, groupe]);

  const duels: Duel[] = useMemo(() => {
    if (!c) return [];
    return INDICS.flatMap((ind) => {
      const s = c.indicateurs[ind.cle];
      const v = s?.valeurs[d.code];
      if (!s || v == null) return [];
      const autres = membres.flatMap((code) => (s.valeurs[code] != null ? [{ code, valeur: s.valeurs[code] }] : []));
      if (!autres.length) return [];
      const moyenne = autres.reduce((a, x) => a + x.valeur, 0) / autres.length;
      const ecart = enPoints(ind) ? v - moyenne : moyenne ? (v / moyenne - 1) * 100 : 0;
      const seuil = enPoints(ind) ? SEUIL_EGALITE_POINTS : SEUIL_EGALITE;
      const verdict: Duel["verdict"] = !ind.sens ? "neutre"
        : Math.abs(ecart) < seuil ? "egal"
        : (ind.sens === "haut" ? ecart > 0 : ecart < 0) ? "mieux" : "moins";
      const tous = [v, ...autres.map((x) => x.valeur)];
      const devant = ind.sens === "bas" ? tous.filter((x) => x < v) : tous.filter((x) => x > v);
      return [{
        ind, annee: s.annee, valeur: v, moyenne, fr: s.valeurs.FR ?? null, ecart, verdict,
        rang: devant.length + 1, taille: tous.length, autres,
      }];
    });
  }, [c, d.code, membres]);

  if (erreur) return <Vide label="Comparaison indisponible pour le moment." />;
  if (!c || !groupes) return <Vide label="Chargement de la comparaison…" />;
  if (c.departements.length < 2) return <Vide label="La comparaison nécessite les données de plusieurs départements." />;

  const nomDept = d.nom ?? d.code;
  const mieux = duels.filter((x) => x.verdict === "mieux");
  const moins = duels.filter((x) => x.verdict === "moins");
  const egal = duels.filter((x) => x.verdict === "egal");
  const comptes = mieux.length + moins.length + egal.length;
  const premiers = duels.filter((x) => x.rang === 1 && x.verdict !== "neutre");
  const atouts = [...mieux].sort((a, b) => Math.abs(b.ecart) - Math.abs(a.ecart)).slice(0, 3);
  const faiblesses = [...moins].sort((a, b) => Math.abs(b.ecart) - Math.abs(a.ecart)).slice(0, 3);
  const g = GROUPES[groupe];
  const adv = adversaire && membres.includes(adversaire) ? adversaire : membres[0];

  const ecartTexte = (x: Duel) => enPoints(x.ind)
    ? `${fmt.ratio(Math.abs(x.ecart))} point${Math.abs(x.ecart) >= 2 ? "s" : ""} ${x.ecart > 0 ? "au-dessus" : "en dessous"} de la moyenne ${g.moyenne}`
    : `${fmt.ratio(Math.abs(x.ecart))} % ${x.ecart > 0 ? "au-dessus" : "en dessous"} de la moyenne ${g.moyenne}`;

  return (
    <div className="space-y-8">
      {/* ── Le match ───────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden rounded-2xl border border-blue-900/50 bg-gradient-to-br from-blue-950/70 via-slate-900 to-slate-900 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-widest text-blue-400 font-semibold">Le match</p>
            <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">{nomDept} {g.titre(membres.length)}</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {membres.slice(0, 12).map((code) => (
                <Link key={code} href={`/departement/${code}`}
                  className="rounded-full border border-slate-700 bg-slate-800/60 px-2.5 py-0.5 text-xs text-slate-300 hover:text-white hover:border-blue-500/50 transition-colors">
                  {nom(code)} <span className="text-slate-500">{code}</span>
                </Link>
              ))}
              {membres.length > 12 && <span className="text-xs text-slate-500 self-center">+ {membres.length - 12}</span>}
            </div>
          </div>
          <Bascule
            options={(Object.keys(GROUPES) as Groupe[]).filter((k) => groupes[k].length > 0)}
            value={groupe}
            onChange={(k) => { setGroupe(k); setAdversaire(null); }}
            label={(k) => GROUPES[k].bouton}
          />
        </div>

        {comptes > 0 ? (
          <>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 py-3">
                <p className="text-3xl sm:text-4xl font-black text-emerald-300 tabular-nums">{mieux.length}</p>
                <p className="text-xs text-emerald-200/80">fois mieux</p>
              </div>
              <div className="rounded-xl bg-slate-800/60 border border-slate-700 py-3">
                <p className="text-3xl sm:text-4xl font-black text-slate-200 tabular-nums">{egal.length}</p>
                <p className="text-xs text-slate-400">à égalité</p>
              </div>
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 py-3">
                <p className="text-3xl sm:text-4xl font-black text-rose-300 tabular-nums">{moins.length}</p>
                <p className="text-xs text-rose-200/80">fois moins bien</p>
              </div>
            </div>
            <div className="mt-3 flex h-2 overflow-hidden rounded-full">
              <div className="bg-emerald-500" style={{ width: `${(mieux.length / comptes) * 100}%` }} />
              <div className="bg-slate-500" style={{ width: `${(egal.length / comptes) * 100}%` }} />
              <div className="bg-rose-500" style={{ width: `${(moins.length / comptes) * 100}%` }} />
            </div>
            <p className="mt-3 text-sm text-slate-300">
              Sur {comptes} indicateurs où l&apos;on peut dire ce qui est « mieux », {nomDept} fait mieux que la
              moyenne {g.moyenne} dans {mieux.length} cas.
              {premiers.length > 0 && (
                <> Il est même <span className="text-amber-300 font-semibold">le meilleur du groupe</span> pour :{" "}
                  {premiers.map((x) => x.ind.court.toLowerCase()).join(", ")}.</>
              )}
            </p>
          </>
        ) : (
          <p className="text-sm text-slate-400">Pas assez de données communes pour établir un score.</p>
        )}
      </section>

      {/* ── Atouts et points faibles ───────────────────────────────────── */}
      {(atouts.length > 0 || faiblesses.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[{ titre: "Ses atouts", items: atouts, ton: "emerald" as const },
            { titre: "Ses points faibles", items: faiblesses, ton: "rose" as const }].map(({ titre, items, ton }) => (
            <section key={titre}>
              <h3 className={`text-sm font-semibold mb-2 ${ton === "emerald" ? "text-emerald-300" : "text-rose-300"}`}>{titre}</h3>
              <div className="space-y-2">
                {items.length === 0 && <p className="text-sm text-slate-500">Aucun face à ce groupe.</p>}
                {items.map((x) => (
                  <div key={x.ind.cle} className={`rounded-xl border p-3.5 ${ton === "emerald" ? "border-emerald-500/25 bg-emerald-500/5" : "border-rose-500/25 bg-rose-500/5"}`}>
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-sm text-white font-medium">
                        {x.rang <= 3 && ton === "emerald" && <span className="mr-1">{MEDAILLES[x.rang - 1]}</span>}
                        {x.ind.label}
                      </p>
                      <p className="text-sm font-bold text-white tabular-nums shrink-0">{x.ind.format(x.valeur)}</p>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {ecartTexte(x)} ({x.ind.format(x.moyenne)}) · {ordinal(x.rang)} sur {x.taille}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* ── Duels indicateur par indicateur ────────────────────────────── */}
      <section>
        <SectionTitle
          title="Indicateur par indicateur"
          sub={`Petit point : ${g.points}. Gros point : ${nomDept} (vert si mieux que la moyenne, rouge si moins bien). Trait blanc : France.`}
        />
        <div className="space-y-5">
          {THEMES.map((theme) => {
            const lignes = duels.filter((x) => x.ind.theme === theme);
            if (!lignes.length) return null;
            return (
              <div key={theme} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{theme}</h3>
                <div className="divide-y divide-slate-800/70">
                  {lignes.map((x) => <LigneDuel key={x.ind.cle} x={x} nom={nom} />)}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Face-à-face ────────────────────────────────────────────────── */}
      {adv && (
        <FaceAFace d={d} c={c} adv={adv} nom={nom} nomDept={nomDept} membres={membres} onChange={setAdversaire} />
      )}

      {/* ── Classement national ────────────────────────────────────────── */}
      <details className="group bg-slate-900 border border-slate-800 rounded-2xl">
        <summary className="cursor-pointer list-none px-5 py-4 flex items-center justify-between text-sm font-semibold text-white [&::-webkit-details-marker]:hidden">
          <span>Classement national complet</span>
          <span className="text-slate-500 group-open:rotate-180 transition-transform text-xs" aria-hidden>▼</span>
        </summary>
        <div className="px-5 pb-5">
          <ClassementNational c={c} code={d.code} indic={indicNational} setIndic={setIndicNational} nom={nom} />
        </div>
      </details>

      <p className="text-[12px] leading-relaxed text-slate-500 max-w-4xl">
        Indicateurs financiers : budgets des communes seulement, sans les intercommunalités, dont le poids varie
        beaucoup d&apos;un département à l&apos;autre. Taux, revenus et âges sont des moyennes des communes
        pondérées par la population ou par les bases. Les indicateurs sans « bon sens » évident (prix, loyers,
        âge, résidences secondaires, impôts perçus) sont affichés mais ne comptent pas dans le score.
      </p>
    </div>
  );
}

// ── Une ligne de duel : piste avec tous les départements du groupe ──────────

function LigneDuel({ x, nom }: { x: Duel; nom: (c: string) => string }) {
  const vals = [x.valeur, ...x.autres.map((a) => a.valeur), ...(x.fr != null ? [x.fr] : [])];
  const min = Math.min(...vals), max = Math.max(...vals);
  const pos = (v: number) => (max === min ? 50 : 4 + ((v - min) / (max - min)) * 92);
  const couleur = x.verdict === "mieux" ? "bg-emerald-400 ring-emerald-400/30"
    : x.verdict === "moins" ? "bg-rose-400 ring-rose-400/30"
    : x.verdict === "egal" ? "bg-slate-300 ring-slate-300/30" : "bg-blue-400 ring-blue-400/30";
  const sensTxt = x.ind.sens === "haut" ? "plus haut = mieux" : x.ind.sens === "bas" ? "plus bas = mieux" : "ni mieux ni moins bien";
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_6.5rem_4.5rem] items-center gap-x-4 gap-y-1 py-2.5">
      <div className="min-w-0">
        <p className="text-sm text-slate-200 truncate">{x.ind.court}</p>
        <p className="text-[10px] text-slate-500">{sensTxt} · {x.annee}</p>
      </div>
      <div className="relative h-7" aria-hidden>
        <div className={`absolute top-1/2 inset-x-0 h-1 -translate-y-1/2 rounded-full ${
          x.ind.sens === "haut" ? "bg-gradient-to-r from-rose-500/20 via-slate-700/60 to-emerald-500/25"
          : x.ind.sens === "bas" ? "bg-gradient-to-r from-emerald-500/25 via-slate-700/60 to-rose-500/20"
          : "bg-slate-700/60"}`} />
        {x.fr != null && (
          <div className="absolute top-0.5 bottom-0.5 w-0.5 bg-slate-100/80 rounded" style={{ left: `${pos(x.fr)}%` }} title={`France : ${x.ind.format(x.fr)}`} />
        )}
        {x.autres.map((a) => (
          <div key={a.code} className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-500 hover:bg-slate-200 border border-slate-900 transition-colors"
            style={{ left: `${pos(a.valeur)}%` }} title={`${nom(a.code)} : ${x.ind.format(a.valeur)}`} />
        ))}
        <div className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-4 border-2 border-slate-900 ${couleur}`}
          style={{ left: `${pos(x.valeur)}%` }} />
      </div>
      <p className="text-sm font-semibold text-white tabular-nums sm:text-right">{x.ind.format(x.valeur)}</p>
      <p className="text-xs tabular-nums sm:text-right">
        {x.verdict !== "neutre" && x.rang <= 3 ? <span className="mr-1">{MEDAILLES[x.rang - 1]}</span> : null}
        <span className={x.verdict === "neutre" ? "text-slate-500" : "text-slate-300"}>{ordinal(x.rang)}/{x.taille}</span>
      </p>
    </div>
  );
}

// ── Face-à-face avec un département du groupe ───────────────────────────────

function FaceAFace({
  d, c, adv, nom, nomDept, membres, onChange,
}: {
  d: DepartementData; c: ComparaisonDepartements; adv: string; nom: (c: string) => string;
  nomDept: string; membres: string[]; onChange: (c: string) => void;
}) {
  const lignes = INDICS.flatMap((ind) => {
    const s = c.indicateurs[ind.cle];
    const a = s?.valeurs[d.code], b = s?.valeurs[adv];
    if (a == null || b == null) return [];
    const ecart = enPoints(ind) ? Math.abs(a - b) : b ? Math.abs(a / b - 1) * 100 : 0;
    const seuil = enPoints(ind) ? SEUIL_EGALITE_POINTS : SEUIL_EGALITE;
    const gagnant = !ind.sens || ecart < seuil ? null
      : (ind.sens === "haut" ? a > b : a < b) ? "nous" : "eux";
    return [{ ind, a, b, gagnant }];
  });
  const nous = lignes.filter((l) => l.gagnant === "nous").length;
  const eux = lignes.filter((l) => l.gagnant === "eux").length;
  return (
    <section>
      <SectionTitle
        title="Face-à-face"
        sub="Un duel direct contre un département du groupe"
        right={
          <select
            value={adv}
            onChange={(e) => onChange(e.target.value)}
            aria-label="Département adverse"
            className="bg-slate-800 border border-slate-700 text-white text-sm rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-500"
          >
            {membres.map((m) => <option key={m} value={m}>{nom(m)} ({m})</option>)}
          </select>
        }
      />
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 sm:px-6 py-4 bg-gradient-to-r from-blue-950/60 via-slate-900 to-slate-800/60 border-b border-slate-800">
          <div className="min-w-0">
            <p className="text-lg font-bold text-blue-300 truncate">{nomDept}</p>
            <p className="text-xs text-slate-500">{d.code}</p>
          </div>
          <p className="text-3xl font-black tabular-nums text-white">
            <span className={nous > eux ? "text-emerald-300" : ""}>{nous}</span>
            <span className="text-slate-600 mx-2">–</span>
            <span className={eux > nous ? "text-emerald-300" : ""}>{eux}</span>
          </p>
          <div className="text-right min-w-0">
            <Link href={`/departement/${adv}`} className="text-lg font-bold text-slate-200 hover:text-white truncate block">{nom(adv)}</Link>
            <p className="text-xs text-slate-500">{adv}</p>
          </div>
        </div>
        <div className="divide-y divide-slate-800/70">
          {lignes.map(({ ind, a, b, gagnant }) => (
            <div key={ind.cle} className="grid grid-cols-[1fr_minmax(0,12rem)_1fr] items-center gap-3 px-4 sm:px-6 py-2 text-sm">
              <p className={`tabular-nums ${gagnant === "nous" ? "text-emerald-300 font-bold" : "text-slate-300"}`}>
                {gagnant === "nous" && <span className="mr-1">✓</span>}{ind.format(a)}
              </p>
              <p className="text-center text-xs text-slate-400 truncate">{ind.court}</p>
              <p className={`text-right tabular-nums ${gagnant === "eux" ? "text-emerald-300 font-bold" : "text-slate-300"}`}>
                {ind.format(b)}{gagnant === "eux" && <span className="ml-1">✓</span>}
              </p>
            </div>
          ))}
        </div>
        <p className="px-4 sm:px-6 py-2 text-[11px] text-slate-500 border-t border-slate-800">
          Écart de moins de 2 % = égalité. Prix, loyers, âge, diplômes, types de ménages, densité, résidences secondaires et impôts perçus ne désignent pas de gagnant.
        </p>
      </div>
    </section>
  );
}

// ── Classement national d'un indicateur ─────────────────────────────────────

function ClassementNational({
  c, code, indic, setIndic, nom,
}: {
  c: ComparaisonDepartements; code: string; indic: string; setIndic: (k: string) => void; nom: (c: string) => string;
}) {
  const sel = INDICS.find((i) => i.cle === indic)!;
  const s = c.indicateurs[indic];
  const lignes = s ? Object.entries(s.valeurs).filter(([k]) => k !== "FR").sort((a, b) => b[1] - a[1]) : [];
  const max = Math.max(...lignes.map(([, v]) => Math.abs(v)), 1);
  const min = Math.min(0, ...lignes.map(([, v]) => v));
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4">
      <div className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-1">
        {INDICS.filter((i) => c.indicateurs[i.cle]).map((i) => (
          <button key={i.cle} type="button" onClick={() => setIndic(i.cle)}
            className={`shrink-0 text-left rounded-lg px-3 py-1.5 text-xs transition-colors ${
              indic === i.cle ? "bg-blue-600 text-white" : "bg-slate-800/60 text-slate-400 hover:text-white"
            }`}>
            {i.court}
          </button>
        ))}
      </div>
      <Panel title={`${sel.label}${s ? ` — ${s.annee}` : ""}`}>
        <ol className="max-h-[520px] overflow-y-auto pr-1 space-y-0.5">
          {lignes.map(([k, v], i) => {
            const moi = k === code;
            return (
              <li key={k} className={`grid grid-cols-[2rem_minmax(0,11rem)_1fr_auto] items-center gap-2 rounded px-1 py-0.5 text-xs ${moi ? "bg-blue-500/15" : ""}`}>
                <span className="text-right text-slate-600 tabular-nums">{i + 1}</span>
                {moi
                  ? <span className="truncate text-blue-300 font-semibold">{nom(k)} ({k})</span>
                  : <Link href={`/departement/${k}`} className="truncate text-slate-300 hover:text-white">{nom(k)} ({k})</Link>}
                <span className="h-1.5 rounded-full bg-slate-800 relative">
                  <span className={`absolute inset-y-0 left-0 rounded-full ${moi ? "bg-blue-400" : "bg-slate-600"}`}
                    style={{ width: `${Math.max(((v - min) / (max - min || 1)) * 100, 1)}%` }} />
                </span>
                <span className={`tabular-nums ${moi ? "text-white font-semibold" : "text-slate-400"}`}>{sel.format(v)}</span>
              </li>
            );
          })}
        </ol>
        {s?.valeurs.FR != null && <p className="mt-3 text-[11px] text-slate-500">France entière : {sel.format(s.valeurs.FR)}</p>}
      </Panel>
    </div>
  );
}
