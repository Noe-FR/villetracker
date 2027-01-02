'use client';
/**
 * Compléments de la fiche commune : revenus par origine, trajets vers le travail, énergie par secteur,
 * contrôles de l'eau, budgets annexes, étoiles des hébergements.
 * Chaque bloc charge ses données quand il s'affiche, pour ne pas ralentir le reste de l'onglet.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { api } from "@/src/api/client";
import { useApi } from "@/src/hooks/useApi";
import { fmt } from "@/src/utils/texte";
import { StatCard } from "../Panel/StatCard";
import { BarresVsFrance, Ligne } from "../ui/kit";
import { anneeProche, Annees, PanelAnnee } from "./CadreDeVie";

type Props = { code: string; year: number };
type Theme = "revenus" | "trajets" | "energie" | "eau" | "budgets" | "hebergements";

const BLEU = "#3b82f6", ORANGE = "#d97706", VERT = "#10b981", GRIS = "#64748b";

/** Charge un thème et affiche l'année la plus proche de celle choisie (rien si la commune n'a pas de donnée). */
function Bloc<T extends { annee: number }>({ theme, code, year, children }: Props & { theme: Theme; children: (a: T) => ReactNode }) {
  const { data } = useApi(() => api.getComplement<T>(code, theme), [code, theme], `complement:${theme}:${code}`);
  const an = anneeProche(data?.annees?.map((a) => a.annee) ?? [], year);
  const a = data?.annees?.find((x) => x.annee === an);
  const contenu = a && children(a);
  return contenu ? <Annees.Provider value={{ choisie: year, affichee: a.annee }}>{contenu}</Annees.Provider> : null;
}

// ── Revenus ──────────────────────────────────────────────────────────────────

const ORIGINES = [
  ["salaires", "Salaires", BLEU], ["retraites", "Retraites et pensions", BLEU], ["patrimoine", "Patrimoine (loyers, placements)", BLEU],
  ["independants", "Travail indépendant", BLEU], ["prestations", "Aides sociales et familiales", VERT], ["chomage", "Chômage", VERT],
] as const;
type Revenus = { annee: number; impots: number | null } & Record<(typeof ORIGINES)[number][0], number | null>;

export const OrigineRevenus = (p: Props) => (
  <Bloc<Revenus> theme="revenus" {...p}>
    {(a) => a.salaires == null ? null : (
      <PanelAnnee title="D'où vient l'argent des ménages ?"
        source={`Source : INSEE, Filosofi ${a.annee}. Parts du revenu disponible, c'est-à-dire après impôts : les ressources dépassent 100 %, et les impôts ramènent le total à 100 %.`}>
        <BarresVsFrance format={fmt.pct1} items={[
          ...ORIGINES.flatMap(([k, label, couleur]) => (a[k] == null ? [] : [{ label, valeur: a[k]!, couleur }])).sort((x, y) => y.valeur - x.valeur),
          ...(a.impots == null ? [] : [{ label: "Impôts directs, à retirer", valeur: Math.abs(a.impots), couleur: ORANGE }]),
        ]} />
      </PanelAnnee>
    )}
  </Bloc>
);

// ── Trajets domicile-travail ─────────────────────────────────────────────────

type Trajets = { annee: number; destinations: { code: string; nom: string | null; actifs: number; total: number; fiche: boolean }[] };

export const DestinationsTravail = (p: Props) => (
  <Bloc<Trajets> theme="trajets" {...p}>
    {(a) => {
      const ailleurs = a.destinations.filter((d) => d.code !== p.code).slice(0, 10);
      if (!ailleurs.length) return null;
      const max = ailleurs[0].actifs;
      return (
        <PanelAnnee title="Où vont travailler les habitants ?"
          source={`Source : INSEE, recensement ${a.annee}. Part des habitants en emploi, les 10 premières destinations hors de la commune. Estimation : un trajet de moins de 200 personnes est imprécis.`}>
          <div className="space-y-2">
            {ailleurs.map((d) => (
              <div key={d.code}>
                <div className="flex justify-between gap-3 text-xs mb-0.5">
                  {d.fiche ? <Link href={`/commune/${d.code}`} className="text-slate-300 truncate hover:text-white underline-offset-2 hover:underline">{d.nom ?? d.code}</Link>
                    : <span className="text-slate-300 truncate">{d.nom ?? d.code}</span>}
                  <span className="tabular-nums shrink-0 text-slate-500"><span className="text-white font-semibold">{fmt.nb(d.actifs)}</span> · {fmt.pct1((100 * d.actifs) / d.total)}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-800"><div className="h-2 rounded-full" style={{ width: `${(100 * d.actifs) / max}%`, background: BLEU }} /></div>
              </div>
            ))}
          </div>
        </PanelAnnee>
      );
    }}
  </Bloc>
);

// ── Énergie ──────────────────────────────────────────────────────────────────

const SECTEURS: Record<string, string> = {
  RESIDENTIEL: "Logements", TERTIAIRE: "Commerces, bureaux, services publics", INDUSTRIE: "Industrie", AGRICULTURE: "Agriculture", INCONNU: "Non précisé",
};
type Energie = { annee: number; secteurs: { filiere: string; secteur: string; mwh: number | null; chauffage_mwh: number | null; secrets: number }[] };

export const EnergieParSecteur = (p: Props) => (
  <Bloc<Energie> theme="energie" {...p}>
    {(a) => {
      const filieres = [...new Set(a.secteurs.map((s) => s.filiere))].filter((f) => a.secteurs.some((s) => s.filiere === f && s.mwh));
      if (!filieres.length) return null;
      return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filieres.map((f) => {
            const l = a.secteurs.filter((s) => s.filiere === f && s.mwh);
            const total = l.reduce((s, x) => s + x.mwh!, 0), chauffage = l.reduce((s, x) => s + (x.chauffage_mwh ?? 0), 0);
            const masque = a.secteurs.some((s) => s.filiere === f && s.secrets);
            return (
              <PanelAnnee key={f} title={`${f.replace(/^E/, "É")} : qui consomme ?`}
                source={`Source : Agence ORE ${a.annee}.${masque ? " Une partie est masquée par le secret statistique : le total réel est plus élevé." : ""}`}>
                <BarresVsFrance format={fmt.pct1} items={l.map((x) => ({
                  label: `${SECTEURS[x.secteur] ?? x.secteur} (${fmt.nb(x.mwh!)} MWh)`, valeur: (100 * x.mwh!) / total, couleur: x.secteur === "INCONNU" ? GRIS : BLEU }))} />
                {chauffage > 0 && <div className="mt-3"><Ligne label="Part qui dépend du froid (surtout le chauffage)" value={fmt.pct1((100 * chauffage) / total)} /></div>}
              </PanelAnnee>
            );
          })}
        </div>
      );
    }}
  </Bloc>
);

// ── Eau ──────────────────────────────────────────────────────────────────────

type Parametre = {
  nom: string; unite: string | null; limite: string | null; reference: string | null; nb_mesures: number; nb_detections: number;
  nb_hors_limite: number; nb_hors_reference: number; moyenne: number | null; maximum: number | null;
};
type Eau = { annee: number; nb_parametres_recherches?: number; responsable?: string | null; derniere_conclusion?: string | null; derniere_analyse?: string | null; parametres: Parametre[] };
const mesure = (v: number | null, u: string | null) =>
  v == null ? "—" : `${v.toLocaleString("fr-FR", { maximumSignificantDigits: 3 })}${u && !/sans objet/i.test(u) ? ` ${u}` : ""}`;

function TableEau({ lignes, seuil }: { lignes: Parametre[]; seuil: "limite" | "reference" | null }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead><tr className="text-left text-slate-500">
          <th className="py-1.5 pr-3 font-medium">Ce qui est mesuré</th>
          <th className="py-1.5 pr-3 font-medium text-right">{seuil ? "Dépassements" : "Mesures"}</th>
          <th className="py-1.5 pr-3 font-medium text-right">Plus haut</th>
          <th className="py-1.5 font-medium text-right">{seuil === "reference" ? "Référence" : "Limite"}</th>
        </tr></thead>
        <tbody>
          {lignes.map((x) => (
            <tr key={x.nom} className="border-t border-slate-800/60">
              <td className="py-1.5 pr-3 text-slate-300">{x.nom}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums text-white">
                {seuil ? `${x[seuil === "limite" ? "nb_hors_limite" : "nb_hors_reference"]} sur ${fmt.nb(x.nb_mesures)}` : fmt.nb(x.nb_mesures)}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums text-white whitespace-nowrap">{mesure(x.maximum, x.unite)}</td>
              <td className="py-1.5 text-right text-slate-400">{(seuil === "reference" ? x.reference : x.limite)?.replaceAll("<=", "≤ ").replaceAll(">=", "≥ ").replace(/ sans objet/i, "") ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const ControlesEau = (p: Props) => (
  <Bloc<Eau> theme="eau" {...p}>
    {(a) => {
      if (!a.nb_parametres_recherches) return null;
      const limite = a.parametres.filter((x) => x.nb_hors_limite), reference = a.parametres.filter((x) => x.nb_hors_reference);
      const jour = a.derniere_analyse ? new Date(a.derniere_analyse).toLocaleDateString("fr-FR") : null;
      return (
        <PanelAnnee title="Ce que les contrôles ont trouvé dans l'eau"
          source={`Source : ministère de la Santé, contrôle sanitaire ${a.annee}. Mesures des réseaux qui desservent la commune. Un dépassement ne veut pas dire que l'eau est dangereuse : l'agence régionale de santé en juge.`}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <StatCard label="Paramètres contrôlés" value={fmt.nb(a.nb_parametres_recherches)} size="sm" subValue="pesticides, métaux, bactéries…" />
            <StatCard label="Trouvés au moins une fois" value={fmt.nb(a.parametres.filter((x) => x.nb_detections).length)} size="sm" subValue="même à très faible dose" />
            <StatCard label="Au-delà d'une limite de qualité" value={fmt.nb(limite.length)} size="sm" subValue="au moins une mesure dans l'année" />
          </div>
          {limite.length > 0 && <><h4 className="text-xs font-semibold text-slate-300 mt-2">Limites de qualité dépassées (santé)</h4><TableEau lignes={limite} seuil="limite" /></>}
          {reference.length > 0 && <><h4 className="text-xs font-semibold text-slate-300 mt-4">Références de qualité non respectées (goût, état du réseau)</h4><TableEau lignes={reference} seuil="reference" /></>}
          {a.parametres.length > 0 && (
            <details className="mt-4">
              <summary className="text-xs text-slate-400 cursor-pointer hover:text-white">Voir tout ce qui a été trouvé</summary>
              <TableEau lignes={[...a.parametres].filter((x) => x.nb_detections).sort((x, y) => x.nom.localeCompare(y.nom, "fr"))} seuil={null} />
            </details>
          )}
          {a.derniere_conclusion && <p className="mt-4 text-xs text-slate-400"><span className="text-slate-300 font-medium">Dernière conclusion officielle{jour && ` (${jour})`} : </span>{a.derniere_conclusion}</p>}
          {a.responsable && <p className="mt-1 text-xs text-slate-500">Responsable de l&apos;eau : {a.responsable}</p>}
        </PanelAnnee>
      );
    }}
  </Bloc>
);

// ── Budgets annexes ──────────────────────────────────────────────────────────

type Budgets = { annee: number; budgets: { siret: string; nom: string; depenses: number | null; recettes: number | null; dette: number | null }[] };

export const BudgetsAnnexes = (p: Props) => (
  <Bloc<Budgets> theme="budgets" {...p}>
    {(a) => (
      <PanelAnnee title="Les autres budgets de la commune"
        source={`Source : OFGL ${a.annee}. Budgets annexes, tenus à part (eau, lotissements, campings…). Ils ne sont pas comptés dans les chiffres du haut de page.`}>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-left text-slate-500">
              {["Budget", "Dépenses", "Recettes", "Dette"].map((t, i) => <th key={t} className={`py-1.5 pr-3 font-medium ${i ? "text-right" : ""}`}>{t}</th>)}
            </tr></thead>
            <tbody>
              {a.budgets.map((b) => (
                <tr key={b.siret} className="border-t border-slate-800/60">
                  <td className="py-1.5 pr-3 text-slate-300">{b.nom}</td>
                  {[b.depenses, b.recettes, b.dette].map((v, i) => <td key={i} className="py-1.5 pr-3 text-right tabular-nums text-white whitespace-nowrap">{v == null ? "—" : fmt.eur(v)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PanelAnnee>
    )}
  </Bloc>
);

// ── Hébergements ─────────────────────────────────────────────────────────────

type Hebergements = { annee: number } & Record<string, number>;

export const EtoilesHebergements = (p: Props) => (
  <Bloc<Hebergements> theme="hebergements" {...p}>
    {(a) => {
      const types = ([["hotels", "Hôtels par étoiles", "chambres"], ["campings", "Campings par étoiles", "emplacements"]] as const).filter(([k]) => a[`${k}_nb_total`]);
      return !types.length ? null : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {types.map(([k, titre, unite]) => (
            <PanelAnnee key={k} title={titre} source={`Source : INSEE ${a.annee}`}>
              <BarresVsFrance format={(n) => `${fmt.nb(n)} ${unite}`} items={["5", "4", "3", "2", "1", "nc"].flatMap((e) => {
                const nb = a[`${k}_nb_${e}`];
                return nb ? [{ label: `${e === "nc" ? "Non classé" : "★".repeat(Number(e))} (${fmt.nb(nb)})`, valeur: a[`${k}_places_${e}`], couleur: e === "nc" ? GRIS : BLEU }] : [];
              })} />
            </PanelAnnee>
          ))}
        </div>
      );
    }}
  </Bloc>
);
