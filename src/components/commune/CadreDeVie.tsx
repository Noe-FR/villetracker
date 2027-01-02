'use client';
/**
 * Familles, logement détaillé, déménagements, accès aux soins, délinquance et risques.
 * L'API renvoie des effectifs bruts : les parts se calculent ici et se comparent au département.
 */
import { createContext, useContext, useState, type ComponentProps, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ReperesDepartement } from "@/src/types";
import { StatCard } from "../Panel/StatCard";
import { BarresVsFrance, Bascule, Panel, Vide } from "../ui/kit";
import { fmt } from "@/src/utils/texte";
import { ratio, repere, texteRepere } from "./reperes";

const FluxMap = dynamic(() => import("@/src/views/CommuneMaps").then((m) => m.FluxMap), {
  ssr: false, loading: () => <div className="h-[380px] bg-slate-800/50 animate-pulse rounded-xl" />,
});

/** Une ligne de recensement : effectifs par nom de colonne (null = non publié). */
type Ligne = { annee: number } & Record<string, number | null>;
type Reperes = ReperesDepartement | null | undefined;

const BLEU = "#3b82f6", ORANGE = "#d97706", VERT = "#10b981", GRIS = "#94a3b8", GRIS2 = "#64748b";
const AXE = { fill: "#94a3b8", fontSize: 11 };
const BULLE = { backgroundColor: "#0f172a", border: "1px solid #334155", borderRadius: 8, fontSize: 12, color: "#f1f5f9" };

/** Année la plus proche de celle choisie en haut de page ; à égalité, la plus récente (même règle que l'API). */
export function anneeProche(annees: number[], choisie: number): number | null {
  return annees.length ? annees.reduce((m, a) => { const d = Math.abs(a - choisie) - Math.abs(m - choisie); return d < 0 || (d === 0 && a > m) ? a : m; }) : null;
}
export const Annees = createContext<{ choisie: number; affichee: number } | null>(null);

/** « données datant de … » en rouge si l'année choisie n'existe pas dans la source. */
export function Datation() {
  const a = useContext(Annees);
  return a && a.choisie !== a.affichee ? <span className="ml-2 text-xs font-medium text-red-400">données datant de {a.affichee}</span> : null;
}
/** Panneau d'une seule année : son titre signale une donnée d'une autre année. */
export const PanelAnnee = ({ title, ...p }: ComponentProps<typeof Panel>) => <Panel {...p} title={<>{title}<Datation /></>} />;

/** Ligne de l'année à afficher et repères de cette même année. */
export type Millesimes = { annees: Ligne[]; reperes?: Record<string, ReperesDepartement["indicateurs"]> };
function choisir(data: Millesimes | null | undefined, year: number, reperes: Reperes): { l: Ligne | null; reperes: Reperes } {
  const an = anneeProche(data?.annees.map((x) => x.annee) ?? [], year);
  return { l: data?.annees.find((x) => x.annee === an) ?? null,
    reperes: reperes && { ...reperes, indicateurs: { ...reperes.indicateurs, ...(an != null ? data?.reperes?.[an] : undefined) } } };
}

const part = (l: Ligne, k: string, base: string) => (l[k] != null && l[base] ? (100 * l[k]!) / l[base]! : null);
const somme = (l: Ligne, ks: string[]) => ks.reduce((s, k) => s + (l[k] ?? 0), 0);

/** Barres « part de la commune », trait blanc = département. `cles` : [colonne, libellé]. */
function Parts({ l, cles, base, prefixe, reperes, couleur = BLEU }: {
  l: Ligne; cles: [string, string][]; base: string; prefixe: string; reperes: Reperes; couleur?: string;
}) {
  const items = cles.flatMap(([k, label]) => {
    const v = part(l, k, base);
    return v == null ? [] : [{ label: `${label} (${fmt.nb(l[k]!)})`, valeur: v, fr: ratio(reperes, `${prefixe}:${k}`, `${prefixe}:${base}`)?.dept, couleur }];
  });
  if (!items.length) return <Vide label={`Non publié pour ${l.annee}.`} />;
  return <BarresVsFrance items={items} format={fmt.pct1} refLabel={reperes?.nom ?? "Département"} />;
}

/** Courbes d'évolution : une à trois séries, axe unique. */
function Courbes({ data, series, format, hauteur = 200 }: {
  data: Record<string, number | null>[]; series: { cle: string; nom: string; couleur: string; tirets?: boolean }[];
  format: (n: number) => string; hauteur?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={hauteur}>
      <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
        <CartesianGrid stroke="#1e293b" vertical={false} />
        <XAxis dataKey="annee" tick={AXE} axisLine={{ stroke: "#334155" }} tickLine={false} padding={{ left: 12, right: 12 }} />
        <YAxis tick={AXE} axisLine={false} tickLine={false} width={52} tickFormatter={format} />
        <Tooltip contentStyle={BULLE} formatter={(v) => format(Number(v))} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} formatter={(v) => <span className="text-slate-300">{v}</span>} />}
        {series.map((s) => (
          <Line key={s.cle} dataKey={s.cle} name={s.nom} stroke={s.couleur} strokeWidth={2} strokeDasharray={s.tirets ? "4 3" : undefined}
            dot={{ r: 4, fill: s.couleur, strokeWidth: 0 }} connectNulls isAnimationActive={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

// ── Familles et ménages ──────────────────────────────────────────────────────

const AGES: [string, string][] = [["15_24", "15–24"], ["25_39", "25–39"], ["40_54", "40–54"], ["55_64", "55–64"], ["65_79", "65–79"], ["80_plus", "80 +"]];

export function FamillesMenages({ data, reperes: tous, year }: { data: Millesimes | null | undefined; reperes: Reperes; year: number }) {
  const { l, reperes } = choisir(data, year, tous);
  if (!l?.nb_menages) return null;
  const p1 = (n: number) => fmt.pct1(n);
  const carte = (label: string, k: string, base: string) => {
    const v = part(l, k, base);
    return v == null ? null : <StatCard label={label} value={fmt.ratio(v)} unit="%" size="sm" subValue={texteRepere(reperes, ratio(reperes, `men:${k}`, `men:${base}`), p1)} />;
  };
  const source = `Source : INSEE, recensement ${l.annee}`;
  const dep = { l, prefixe: "men", reperes };
  return (
    <Annees.Provider value={{ choisie: year, affichee: l.annee }}>
    <section className="space-y-4">
      <h2 className="text-lg font-bold text-white">Familles et ménages<Datation /></h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Personnes par logement" value={fmt.ratio(l.pop_menages! / l.nb_menages)} size="sm"
          subValue={texteRepere(reperes, ratio(reperes, "men:pop_menages", "men:nb_menages", 1), fmt.ratio)} />
        {carte("Ménages d'une seule personne", "men_personne_seule", "nb_menages")}
        {carte("Familles monoparentales", "fam_monoparentales", "nb_familles")}
        {carte("Couples avec enfants, parmi les familles", "fam_couple_avec_enfants", "nb_familles")}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <PanelAnnee title="Qui vit dans les logements ?" source={source}>
          <Parts {...dep} base="nb_menages" cles={[["men_femme_seule", "Femme seule"], ["men_homme_seul", "Homme seul"], ["men_couple_sans_enfant", "Couple sans enfant"],
            ["men_couple_avec_enfants", "Couple avec enfants"], ["men_monoparental", "Famille monoparentale"], ["men_sans_famille", "Colocation, autres"]]} />
        </PanelAnnee>
        <PanelAnnee title="Types de familles" source={source}>
          <Parts {...dep} base="nb_familles" cles={[["fam_couple_sans_enfant", "Couple sans enfant à la maison"], ["fam_traditionnelles", "Couple avec leurs enfants communs"],
            ["fam_recomposees", "Famille recomposée"], ["fam_mere_seule", "Mère seule avec enfants"], ["fam_pere_seul", "Père seul avec enfants"]]} />
        </PanelAnnee>
        <PanelAnnee title="Nombre d'enfants de moins de 25 ans" source={source}>
          <Parts {...dep} base="nb_familles" cles={[["fam_0_enfant", "Aucun"], ["fam_1_enfant", "Un"], ["fam_2_enfants", "Deux"], ["fam_3_enfants", "Trois"], ["fam_4_enfants_plus", "Quatre ou plus"]]} />
        </PanelAnnee>
        <PanelAnnee title="Situation des habitants de 15 ans ou plus" source={source}>
          <Parts {...dep} base="pop_15_plus" cles={[["pop_celibataires", "Célibataire"], ["pop_maries", "En mariage"], ["pop_union_libre", "Union libre"], ["pop_pacses", "Pacs"],
            ["pop_divorces", "Divorce"], ["pop_veufs", "Veuvage"]]} />
        </PanelAnnee>
        <PanelAnnee title="Vivre seul ou en couple selon l'âge" source={`${source}. Le reste vit chez ses parents, en colocation, en établissement ou sans conjoint avec enfants.`}>
          <ResponsiveContainer width="100%" height={230}>
            <BarChart barGap={2} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} data={AGES.map(([k, age]) => ({
              age, seul: part(l, `seul_${k}`, `pop_${k}`), couple: part(l, `couple_${k}`, `pop_${k}`) }))}>
              <CartesianGrid stroke="#1e293b" vertical={false} />
              <XAxis dataKey="age" tick={AXE} axisLine={{ stroke: "#334155" }} tickLine={false} />
              <YAxis tick={AXE} axisLine={false} tickLine={false} width={48} tickFormatter={(v) => `${v} %`} />
              <Tooltip contentStyle={BULLE} cursor={{ fill: "#1e293b80" }} formatter={(v) => fmt.pct1(Number(v))} labelFormatter={(a) => `${a} ans`} />
              <Legend wrapperStyle={{ fontSize: 12 }} formatter={(v) => <span className="text-slate-300">{v}</span>} />
              <Bar dataKey="couple" name="En couple" fill={BLEU} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
              <Bar dataKey="seul" name="Seul dans son logement" fill={ORANGE} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </PanelAnnee>
        <PanelAnnee title="Activité de la personne de référence du ménage" source={source}>
          <Parts {...dep} base="nb_menages" cles={[["men_retraites", "Retraite"], ["men_cadres", "Cadres"], ["men_intermediaires", "Professions intermédiaires"], ["men_employes", "Employés"],
            ["men_ouvriers", "Ouvriers"], ["men_artisans", "Artisans, commerçants, chefs d'entreprise"], ["men_agriculteurs", "Agriculteurs"], ["men_autres_inactifs", "Autres sans activité"]]} />
        </PanelAnnee>
        {data!.annees.length > 1 && (
          <Panel title="Ce qui a changé en dix ans" source="Source : INSEE, recensements" className="lg:col-span-2">
            <Courbes format={(n) => `${fmt.ratio(n)} %`} series={[
              { cle: "seul", nom: "Ménages d'une personne", couleur: BLEU }, { cle: "enfants", nom: "Couples avec enfants (des familles)", couleur: ORANGE },
              { cle: "mono", nom: "Familles monoparentales", couleur: VERT }]}
              data={data!.annees.map((a) => ({ annee: a.annee, seul: part(a, "men_personne_seule", "nb_menages"),
                enfants: part(a, "fam_couple_avec_enfants", "nb_familles"), mono: part(a, "fam_monoparentales", "nb_familles") }))} />
          </Panel>
        )}
      </div>
    </section>
    </Annees.Provider>
  );
}

// ── Logement détaillé ────────────────────────────────────────────────────────

export interface LogementDetailData extends Millesimes { superficie_km2: number | null; densite: number | null }
const BATI = { rp: "Tous", maisons: "Maisons", appartements: "Appartements" } as const;

export function LogementDetail({ data, reperes: tous, year }: { data: LogementDetailData | null | undefined; reperes: Reperes; year: number }) {
  const [bati, setBati] = useState<keyof typeof BATI>("rp");
  const { l, reperes } = choisir(data, year, tous);
  if (!l?.nb_rp) return null;
  const source = `Source : INSEE, recensement ${l.annee}, résidences principales`;
  const dep = { l, prefixe: "log", reperes };
  const moyenne = (k: string, base: string) => (l[k] != null && l[base] ? l[k]! / l[base]! : null);
  const carte = (label: string, k: string, base: string, unite: string) => {
    const v = moyenne(k, base);
    return v == null ? null : <StatCard label={label} value={fmt.ratio(v)} unit={unite} size="sm" subValue={texteRepere(reperes, ratio(reperes, `log:${k}`, `log:${base}`, 1), fmt.ratio)} />;
  };
  // Effectifs dérivés : la source donne « 1 voiture » et « 2 ou plus », et les HLM parmi les locataires
  const sansVoiture = l.nb_rp - somme(l, ["avec_1_voiture", "avec_2_voitures_plus"]);
  const depSans = () => {
    const un = ratio(reperes, "log:avec_1_voiture", "log:nb_rp"), deux = ratio(reperes, "log:avec_2_voitures_plus", "log:nb_rp");
    return un && deux ? 100 - un.dept - deux.dept : undefined;
  };
  const depPrive = () => {
    const loc = ratio(reperes, "log:rp_locataires", "log:nb_rp"), hlm = ratio(reperes, "log:rp_hlm", "log:nb_rp");
    return loc && hlm ? loc.dept - hlm.dept : undefined;
  };
  const nom = reperes?.nom ?? "Département";
  const b = (label: string, v: number, k: string) => ({ label: `${label} (${fmt.nb(v)})`, valeur: (100 * v) / l.nb_rp!, fr: ratio(reperes, `log:${k}`, "log:nb_rp")?.dept });
  const confort: [string, string][] = [["confort_salle_de_bain", "Salle de bain et WC"], ["confort_eau_chaude", "Eau chaude"], ["confort_climatisation", "Climatisation"],
    ["confort_solaire", "Chauffe-eau solaire"], ["confort_egout", "Tout-à-l'égout"]];
  return (
    <Annees.Provider value={{ choisie: year, affichee: l.annee }}>
    <section className="space-y-4">
      <h2 className="text-lg font-bold text-white">Les logements en détail<Datation /></h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {data!.densite != null && <StatCard label="Densité actuelle" value={fmt.nb(data!.densite)} unit="hab/km²" size="sm"
          subValue={texteRepere(reperes, repere(reperes, "densite"), fmt.nb)} />}
        {data!.superficie_km2 != null && <StatCard label="Superficie" value={fmt.ratio(data!.superficie_km2)} unit="km²" size="sm" />}
        {carte("Pièces par logement", "nb_pieces", "nb_rp", "pièces")}
        {carte("Installés depuis, en moyenne", "annees_rp", "nb_rp", "ans")}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <PanelAnnee title="Époque de construction" source={`${source}, construites avant ${l.annee - 2}`}
          right={<Bascule options={Object.keys(BATI) as (keyof typeof BATI)[]} value={bati} onChange={setBati} label={(x) => BATI[x]} />}>
          <Parts {...dep} base={{ rp: "nb_rp", maisons: "nb_rp_maisons", appartements: "nb_rp_appartements" }[bati]} cles={([["avant_1919", "Avant 1919"], ["1919_1945", "1919 à 1945"], ["1946_1970", "1946 à 1970"],
            ["1971_1990", "1971 à 1990"], ["1991_2005", "1991 à 2005"], ["depuis_2006", `2006 à ${l.annee - 3}`]] as [string, string][]).map(([k, x]) => [`${bati}_${k}`, x])} />
        </PanelAnnee>
        <PanelAnnee title="Nombre de pièces" source={source}>
          <Parts {...dep} base="nb_rp" cles={[["rp_1_piece", "1 pièce"], ["rp_2_pieces", "2 pièces"], ["rp_3_pieces", "3 pièces"], ["rp_4_pieces", "4 pièces"], ["rp_5_pieces_plus", "5 pièces ou plus"]]} />
          <p className="text-xs text-slate-400 mt-3">
            {moyenne("nb_pieces_maisons", "nb_rp_maisons") != null && <>Maison : {fmt.ratio(moyenne("nb_pieces_maisons", "nb_rp_maisons")!)} pièces en moyenne. </>}
            {moyenne("nb_pieces_appartements", "nb_rp_appartements") != null && <>Appartement : {fmt.ratio(moyenne("nb_pieces_appartements", "nb_rp_appartements")!)}.</>}
          </p>
        </PanelAnnee>
        <PanelAnnee title="Chauffage principal" source={source}>
          <Parts {...dep} base="nb_rp" cles={[["chauffage_gaz_reseau", "Gaz de ville, réseau de chaleur"], ["chauffage_electricite", "Électricité"], ["chauffage_fioul", "Fioul"],
            ["chauffage_gaz_bouteille", "Gaz en bouteille ou citerne"], ["chauffage_autre", "Bois et autres"]]} />
        </PanelAnnee>
        {data!.annees.length > 1 && (
          <Panel title="Le chauffage au fil des recensements" source="Source : INSEE, recensements">
            <Courbes format={(n) => `${fmt.ratio(n)} %`} series={[{ cle: "gaz", nom: "Gaz de ville, réseau", couleur: BLEU }, { cle: "elec", nom: "Électricité", couleur: ORANGE }, { cle: "fioul", nom: "Fioul", couleur: VERT }]}
              data={data!.annees.map((a) => ({ annee: a.annee, gaz: part(a, "chauffage_gaz_reseau", "nb_rp"), elec: part(a, "chauffage_electricite", "nb_rp"), fioul: part(a, "chauffage_fioul", "nb_rp") }))} />
          </Panel>
        )}
        <PanelAnnee title="Voitures et stationnement" source={source}>
          <BarresVsFrance format={fmt.pct1} refLabel={nom} items={[
            { ...b("Sans voiture", sansVoiture, ""), fr: depSans() }, b("Une voiture", l.avec_1_voiture ?? 0, "avec_1_voiture"), b("Deux voitures ou plus", l.avec_2_voitures_plus ?? 0, "avec_2_voitures_plus"),
            { ...b("Place de stationnement réservée", l.avec_stationnement ?? 0, "avec_stationnement"), couleur: GRIS2 }]} />
        </PanelAnnee>
        <PanelAnnee title="Propriétaires et locataires" source={source}>
          <BarresVsFrance format={fmt.pct1} refLabel={nom} items={[
            b("Propriétaires", l.rp_proprietaires ?? 0, "rp_proprietaires"), { ...b("Locataires du privé", (l.rp_locataires ?? 0) - (l.rp_hlm ?? 0), ""), fr: depPrive() },
            b("Locataires HLM", l.rp_hlm ?? 0, "rp_hlm"), b("Logés gratuitement", l.rp_gratuit ?? 0, "rp_gratuit")]} />
          <p className="text-xs text-slate-400 mt-3">
            Installés depuis {[["annees_proprietaires", "rp_proprietaires", "les propriétaires"], ["annees_locataires", "rp_locataires", "les locataires"], ["annees_hlm", "rp_hlm", "ceux en HLM"]]
              .flatMap(([k, x, n]) => { const v = moyenne(k, x); return v == null ? [] : [`${fmt.ratio(v)} ans pour ${n}`]; }).join(", ")}, en moyenne.
            {moyenne("pers_proprietaires", "rp_proprietaires") != null && moyenne("pers_locataires", "rp_locataires") != null && <> Personnes par logement : {fmt.ratio(moyenne("pers_proprietaires", "rp_proprietaires")!)} chez les propriétaires, {fmt.ratio(moyenne("pers_locataires", "rp_locataires")!)} chez les locataires{moyenne("pers_hlm", "rp_hlm") != null && <>, {fmt.ratio(moyenne("pers_hlm", "rp_hlm")!)} en HLM</>}.</>}
          </p>
        </PanelAnnee>
        <PanelAnnee title="Depuis combien de temps y habite-t-on ?" source={source}>
          <Parts {...dep} base="nb_rp" cles={[["emm_moins_2_ans", "Moins de 2 ans"], ["emm_2_4_ans", "2 à 4 ans"], ["emm_5_9_ans", "5 à 9 ans"], ["emm_10_19_ans", "10 à 19 ans"], ["emm_20_29_ans", "20 à 29 ans"], ["emm_30_ans_plus", "30 ans ou plus"]]} />
        </PanelAnnee>
        <PanelAnnee title="Logements trop petits ou très grands" source={`${source}. Selon la norme de l'INSEE : nombre de pièces rapporté au nombre, à l'âge et aux liens des occupants.`}>
          <Parts {...dep} base="nb_rp" cles={[["occ_sur_accentuee", "Très suroccupé"], ["occ_sur_moderee", "Suroccupé : il manque une pièce"], ["occ_norme", "Dans la norme"], ["occ_sous_moderee", "Une pièce de plus"],
            ["occ_sous_accentuee", "Deux pièces de plus"], ["occ_sous_tres_accentuee", "Trois pièces de plus ou davantage"]]} />
        </PanelAnnee>
        {confort.some(([k]) => l[k] != null) && <PanelAnnee title="Confort (outre-mer)" source={source}><Parts {...dep} base="nb_rp" cles={confort} /></PanelAnnee>}
      </div>
    </section>
    </Annees.Provider>
  );
}

// ── Déménagements ────────────────────────────────────────────────────────────

export interface FluxCommune { code: string; nom: string; dep: string | null; nb: number; centre: [number, number] | null }
interface Bilan { total: number; departement: number; region: number; france: number; etranger: number; communes: FluxCommune[]; departements: { code: string; nom: string; nb: number; centre?: [number, number] | null }[] }
export interface DemenagementsData {
  annee: number | null; centre: [number, number] | null; restes: number; population: number; arrivees: Bilan; departs: Bilan; solde_france: number; taux_arrivee: number | null;
  /** Fiche département seulement */
  interne?: number; taux_arrivee_france?: number | null;
}

/** `departement` : la fiche est celle d'un département, les flux sont ceux avec les autres départements. */
export function Demenagements({ data, nom, year, departement = false }: { data: DemenagementsData | null | undefined; nom: string; year: number; departement?: boolean }) {
  const [sens, setSens] = useState<"arrivees" | "departs">("arrivees");
  if (!data?.annee) return null;
  const { arrivees: a, departs: d } = data, f = data[sens], couleur = sens === "arrivees" ? BLEU : ORANGE;
  const ici = departement ? "du département" : `de ${nom}`;
  const flux: FluxCommune[] = departement ? f.departements.map((x) => ({ ...x, dep: null, centre: x.centre ?? null })) : f.communes;
  const signe = data.solde_france > 0 ? "+" : data.solde_france < 0 ? "−" : "";
  const source = `Source : INSEE, recensement ${data.annee}. Estimations issues d'un sondage : en dessous de 200 personnes, ce sont des ordres de grandeur.`;
  return (
    <Annees.Provider value={{ choisie: year, affichee: data.annee }}>
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Qui arrive, qui part ?<Datation /></h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {departement ? <>Département habité un an plus tôt{data.interne ? <>. En plus, {fmt.nb(data.interne)} personnes ont changé de commune sans quitter le département</> : null}.</> : "Commune habitée un an plus tôt"}
          </p>
        </div>
        <Bascule options={["arrivees", "departs"] as const as ("arrivees" | "departs")[]} value={sens} onChange={setSens} label={(x) => (x === "arrivees" ? "Arrivées" : "Départs")} />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Arrivées en un an" value={fmt.nb(a.total)} size="sm" subValue={data.taux_arrivee != null ? `${fmt.pct1(data.taux_arrivee)} des habitants${data.taux_arrivee_france != null ? ` · France ${fmt.pct1(data.taux_arrivee_france)}` : ""}` : undefined} />
        <StatCard label="Dont venus de l'étranger" value={fmt.nb(a.etranger)} size="sm" />
        <StatCard label={departement ? "Départs vers un autre département" : "Départs vers la France"} value={fmt.nb(d.total)} size="sm" subValue="Vers l'étranger : inconnu" />
        <StatCard label="Solde avec la France" value={`${signe}${fmt.nb(Math.abs(data.solde_france))}`} size="sm" subValue="Arrivées moins départs, hors étranger" />
      </div>
      {f.total === 0 ? <Vide label={sens === "arrivees" ? "Aucune arrivée relevée par le recensement cette année-là." : "Aucun départ relevé par le recensement cette année-là."} /> : (
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <PanelAnnee title={sens === "arrivees" ? `D'où viennent les nouveaux habitants ${ici} ?` : `Où vont ceux qui quittent ${departement ? "le département" : nom} ?`} source={source} className="lg:col-span-3">
          <FluxMap centre={data.centre} communes={flux} couleur={couleur} sens={sens} />
          <p className="text-xs text-slate-400 mt-2">{departement ? "Les 15 premiers départements" : "Les 15 premières communes"}. Plus le trait est épais, plus il y a de personnes.</p>
        </PanelAnnee>
        <PanelAnnee title={departement ? (sens === "arrivees" ? "Principaux départements d'origine" : "Principaux départements de destination") : sens === "arrivees" ? "Principales communes d'origine" : "Principales destinations"} source={source} className="lg:col-span-2">
          <BarresVsFrance format={fmt.nb} items={flux.map((c) => ({ label: `${c.nom}${departement ? ` (${c.code})` : c.dep ? ` (${c.dep})` : ""}`, valeur: c.nb, couleur }))} />
        </PanelAnnee>
        <PanelAnnee title="De près ou de loin ?" source={source} className="lg:col-span-2">
          <BarresVsFrance format={fmt.pct1} max={100} items={([...(departement ? [] : [["Même département", f.departement]]), ["Reste de la région", f.region], ["Reste de la France", f.france], ...(sens === "arrivees" ? [["Étranger", f.etranger]] : [])] as [string, number][])
            .map(([label, n]) => ({ label: `${label} (${fmt.nb(n)})`, valeur: f.total ? (100 * n) / f.total : 0, couleur }))} />
        </PanelAnnee>
        {departement && f.communes.length > 0 && <PanelAnnee title={sens === "arrivees" ? "Principales communes d'origine" : "Principales communes de destination"} source={source} className="lg:col-span-3">
          <BarresVsFrance format={fmt.nb} items={f.communes.map((c) => ({ label: `${c.nom}${c.dep ? ` (${c.dep})` : ""}`, valeur: c.nb, couleur }))} />
        </PanelAnnee>}
        {!departement && f.departements.length > 0 && <PanelAnnee title="Principaux autres départements" source={source} className="lg:col-span-3">
          <BarresVsFrance format={fmt.nb} items={f.departements.map((x) => ({ label: `${x.nom} (${x.code})`, valeur: x.nb, couleur }))} />
        </PanelAnnee>}
      </div>
      )}
    </section>
    </Annees.Provider>
  );
}

// ── Accès aux soins ──────────────────────────────────────────────────────────

const SOINS: [string, string, string][] = [["generalistes", "Médecins généralistes", "consultations par an et par habitant"], ["infirmiers", "Infirmiers", "ETP pour 100 000 hab."],
  ["kinesitherapeutes", "Kinésithérapeutes", "ETP pour 100 000 hab."], ["dentistes", "Chirurgiens-dentistes", "ETP pour 100 000 hab."], ["sages_femmes", "Sages-femmes", "ETP pour 100 000 femmes"]];

export type Rangs = Record<string, { rang: number; nb: number; annee: number }>;

/** `rangs` : fiche département, place parmi les départements (1 = le mieux doté) pour sa dernière année. */
export function AccesSoins({ data, reperes: tous, year, rangs }: { data: Millesimes | null | undefined; reperes: Reperes; year: number; rangs?: Rangs }) {
  const { l, reperes } = choisir(data, year, tous);
  if (l?.apl_generalistes == null) return null;
  const nom = reperes?.nom ?? "Département", an0 = data!.annees[0].annee;
  const source = `Source : DREES, accessibilité potentielle localisée ${l.annee}`;
  const barre = (label: string, k: string) => (l[`apl_${k}`] == null ? [] : [{ label, valeur: l[`apl_${k}`]!, fr: repere(reperes, `apl:${k}`)?.dept }]);
  const dix = (n: number) => n.toFixed(1).replace(".", ",");
  return (
    <Annees.Provider value={{ choisie: year, affichee: l.annee }}>
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-white">Accès aux soins<Datation /></h2>
        <p className="text-xs text-slate-400 mt-0.5">Tient compte des soignants des communes voisines, de leur activité et de l&apos;âge des habitants.{rangs && " Moyenne des communes, pondérée par leur population."}</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <PanelAnnee title="Consultations de généraliste accessibles, par an et par habitant" source={source}>
          <BarresVsFrance format={dix} refLabel={nom} items={[...barre("Tous les médecins", "generalistes"), ...barre("Sans ceux de plus de 65 ans", "generalistes_65"),
            ...barre("Sans ceux de plus de 62 ans", "generalistes_62"), ...barre("Sans ceux de plus de 60 ans", "generalistes_60")]} />
          <p className="text-xs text-slate-400 mt-3">Sans remplacement des plus de 60 ans, l&apos;accès baisserait de {fmt.pct1(100 * (1 - (l.apl_generalistes_60 ?? l.apl_generalistes) / l.apl_generalistes))}.</p>
        </PanelAnnee>
        <Panel title={`Toutes les professions, depuis ${an0}`} source={source}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="text-slate-400 text-right">
                <th className="text-left font-medium py-1.5">Profession</th>
                {data!.annees.map((a) => <th key={a.annee} className="font-medium px-2">{a.annee}</th>)}
                <th className="font-medium px-2">{nom}</th>{rangs ? <th className="font-medium pl-2">Rang</th> : <th className="font-medium pl-2">France</th>}
              </tr></thead>
              <tbody>{SOINS.map(([k, n, u]) => {
                const r = repere(reperes, `apl:${k}`), f = k === "generalistes" ? dix : fmt.nb;
                return (
                  <tr key={k} className="border-t border-slate-800 text-right tabular-nums">
                    <td className="text-left py-2 text-slate-300">{n}<span className="block text-[10px] text-slate-500">{u}</span></td>
                    {data!.annees.map((a, i) => <td key={a.annee} className={`px-2 ${a.annee === l.annee ? "text-white font-semibold" : "text-slate-400"}`}>{a[`apl_${k}`] == null ? "—" : f(a[`apl_${k}`]!)}</td>)}
                    <td className="px-2 text-slate-400">{r ? f(r.dept) : "—"}</td>{rangs
                      ? <td className="pl-2 text-slate-400 whitespace-nowrap">{rangs[`apl:${k}`] ? `${rangs[`apl:${k}`].rang}ᵉ / ${rangs[`apl:${k}`].nb}` : "—"}</td>
                      : <td className="pl-2 text-slate-400">{r?.fr != null ? f(r.fr) : "—"}</td>}
                  </tr>);
              })}</tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-500 mt-2">ETP : équivalent temps plein.{rangs?.["apl:generalistes"] && ` Rang parmi les départements en ${rangs["apl:generalistes"].annee} : 1ᵉʳ = accès le plus facile.`}</p>
        </Panel>
      </div>
    </section>
    </Annees.Provider>
  );
}

// ── Délinquance ──────────────────────────────────────────────────────────────

interface PointDelinquance { annee: number; nombre: number | null; taux: number | null; estimation: number | null; taux_departement: number | null; taux_france: number | null; rang?: number; nb?: number }
export interface DelinquanceData {
  departement: string | null; population: number | null;
  indicateurs: { nom: string; serie: PointDelinquance[] }[];
  departement_seul: { nom: string; serie: { annee: number; nombre: number | null; taux: number | null }[] }[];
}
const CAMBRIOLAGES = "Cambriolages de logement";
const taux2 = (n: number) => (n < 10 ? n.toFixed(n <= 0 || n >= 1 ? 1 : n >= 0.1 ? 2 : 3).replace(".", ",") : fmt.nb(n));

export function Delinquance({ data, year, departement = false }: { data: DelinquanceData | null | undefined; year: number; departement?: boolean }) {
  if (!data?.indicateurs.length) return <Vide label={`Délinquance : données non disponibles pour ${departement ? "ce département" : "cette commune"}.`} />;
  const nom = data.departement ?? "Département";
  const annee = anneeProche(data.indicateurs.flatMap((i) => i.serie.map((p) => p.annee)), year)!;
  const point = (serie: PointDelinquance[]): PointDelinquance =>
    serie.find((p) => p.annee === annee) ?? { annee, nombre: null, taux: null, estimation: null, taux_departement: null, taux_france: null };
  const tri = [...data.indicateurs].sort((a, b) => (point(b.serie).taux ?? -1) - (point(a.serie).taux ?? -1));
  const connus = tri.filter((i) => point(i.serie).nombre != null), secrets = tri.filter((i) => point(i.serie).nombre == null);
  const source = `Source : ministère de l'Intérieur (SSMSI), faits enregistrés en ${annee}`;
  return (
    <Annees.Provider value={{ choisie: year, affichee: annee }}>
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-white">Délinquance enregistrée<Datation /></h2>
        <p className="text-xs text-slate-400 mt-0.5 max-w-3xl">
          Faits commis dans {departement ? "le département" : "la commune"} et connus de la police ou de la gendarmerie. Le taux est calculé sur les habitants : {departement ? "un département touristique ou très fréquenté" : "une ville touristique, étudiante ou commerçante"}
          {" "}accueille bien plus de monde, son taux paraît donc plus élevé. Une hausse peut aussi venir de plaintes plus nombreuses.
        </p>
      </div>
      {connus.length > 0 && (
        <PanelAnnee title={`Pour 1 000 habitants en ${annee}`} source={`${source}. Cambriolages : pour 1 000 logements. AFD : usage de stupéfiants puni d'une amende forfaitaire.`}>
          <BarresVsFrance format={taux2} refLabel={departement ? "France" : nom} items={connus.map((i) => { const p = point(i.serie); return { label: `${i.nom} (${fmt.nb(p.nombre!)})`, valeur: p.taux ?? 0, fr: departement ? p.taux_france : p.taux_departement }; })} />
        </PanelAnnee>
      )}
      {secrets.length > 0 && (
        <p className="text-xs text-slate-400 bg-slate-900 border border-slate-800 rounded-xl p-4">
          Trop peu de faits pour être publiés en {annee} (secret statistique) : {secrets.map((i) => { const e = point(i.serie).estimation; return i.nom.toLowerCase() + (e != null ? ` (${fmt.ratio(e)})` : ""); }).join(", ")}.
          Entre parenthèses, la moyenne des communes du département dans le même cas, pas le chiffre de la commune.
        </p>
      )}
      <div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 mb-3">
          <span className="font-semibold text-white">Évolution depuis {data.indicateurs[0].serie[0].annee}</span>
          {((departement ? [[nom, BLEU], ["France", ORANGE]] : [["Commune", BLEU], [nom, GRIS], ["France", ORANGE]]) as [string, string][]).map(([n, c]) => <span key={n} className="flex items-center gap-1.5"><span className="w-4 h-0.5 rounded" style={{ background: c }} />{n}</span>)}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          {tri.map((i) => {
            const p = point(i.serie);
            return (
              <div key={i.nom} className="bg-slate-900 border border-slate-800 rounded-xl p-3">
                <p className="text-xs font-medium text-slate-200 min-h-8">{i.nom}</p>
                <p className="text-sm font-semibold text-white tabular-nums">{p.taux != null ? <>{taux2(p.taux)}<span className="text-[11px] font-normal text-slate-400"> pour 1 000 {i.nom === CAMBRIOLAGES ? "logements" : "hab."}</span></> : <span className="text-xs font-normal text-slate-400">non publié en {annee}</span>}</p>
                {p.rang != null && <p className="text-[11px] text-slate-400">{p.rang === 1 ? "Taux le plus élevé" : p.rang === p.nb ? "Taux le plus faible" : `${p.rang}ᵉ taux le plus élevé`} sur {p.nb} départements</p>}
                <ResponsiveContainer width="100%" height={110}>
                  <LineChart data={i.serie} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
                    <CartesianGrid stroke="#1e293b" vertical={false} />
                    <XAxis dataKey="annee" tick={{ ...AXE, fontSize: 10 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={30} />
                    {annee !== i.serie[i.serie.length - 1]?.annee && <ReferenceLine x={annee} stroke="#64748b" strokeDasharray="3 3" />}
                    <YAxis tick={{ ...AXE, fontSize: 10 }} axisLine={false} tickLine={false} width={34} tickCount={3} domain={[0, "auto"]} tickFormatter={(v) => String(Number(Number(v).toPrecision(2))).replace(".", ",")} />
                    <Tooltip contentStyle={BULLE} formatter={(v) => taux2(Number(v))} />
                    <Line dataKey="taux_france" name="France" stroke={ORANGE} strokeWidth={1.5} dot={false} isAnimationActive={false} />
                    {!departement && <Line dataKey="taux_departement" name={nom} stroke={GRIS} strokeWidth={1.5} dot={false} isAnimationActive={false} />}
                    <Line dataKey="taux" name={departement ? nom : "Commune"} stroke={BLEU} strokeWidth={2} dot={{ r: 2, fill: BLEU, strokeWidth: 0 }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            );
          })}
        </div>
      </div>
      {data.departement_seul.length > 0 && (
        <Panel title={`Publié seulement pour tout le département (${nom})`} source={source}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right tabular-nums">
              <thead><tr className="text-slate-400"><th className="text-left font-medium py-1.5">Nombre de faits</th>{data.departement_seul[0].serie.map((p) => <th key={p.annee} className="font-medium px-2">{p.annee}</th>)}</tr></thead>
              <tbody>{data.departement_seul.map((i) => (
                <tr key={i.nom} className="border-t border-slate-800"><td className="text-left py-2 pr-3 text-slate-300">{i.nom}</td>
                  {i.serie.map((p) => <td key={p.annee} className="px-2 text-slate-200">{p.nombre != null ? fmt.nb(p.nombre) : "—"}</td>)}</tr>))}</tbody>
            </table>
          </div>
        </Panel>
      )}
    </section>
    </Annees.Provider>
  );
}

// ── Risques ──────────────────────────────────────────────────────────────────

export interface RisquesData {
  risques: [string, string][] | null; sismicite: number | null; radon: number | null;
  dicrim_annee: number | null; tim_date: string | null;
  zones_inondables: string[]; territoires_inondation: string[]; programmes_inondation: string[];
  mouvements: Record<string, number>; cavites: Record<string, number>;
  catastrophes?: { libelle: string; debut: string; fin: string | null; arrete: string | null }[];
}
const SISMICITE = ["", "Très faible", "Faible", "Modérée", "Moyenne", "Forte"];
const RADON = ["", "Faible", "Faible, avec des facteurs qui peuvent l'aggraver", "Significatif"];
const jour = (d: string) => d.split("-").reverse().join("/");

/** Niveau sur une échelle : pastilles remplies et libellé en toutes lettres. */
function Niveau({ titre, niveau, max, libelle }: { titre: string; niveau: number | null; max: number; libelle?: string }) {
  if (niveau == null) return null;
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl p-3">
      <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">{titre}</p>
      <p className="text-base font-bold text-white mt-1">{libelle}</p>
      <div className="flex gap-1 mt-2" role="img" aria-label={`Niveau ${niveau} sur ${max}`}>
        {Array.from({ length: max }, (_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i < niveau ? "bg-blue-500" : "bg-slate-700"}`} />)}
      </div>
      <p className="text-[11px] text-slate-400 mt-1">Niveau {niveau} sur {max}</p>
    </div>
  );
}

export function Risques({ data, reperes }: { data: RisquesData | null | undefined; reperes: Reperes }) {
  const [tout, setTout] = useState(false);
  if (!data?.catastrophes) return <Vide label="Risques : données non disponibles pour cette commune." />;
  // Commune au code récent : séismes et radon sont connus, pas son dossier de risques
  const dossier = data.risques != null, recenses = data.risques ?? [];
  const cat = data.catastrophes, moyenne = repere(reperes, "catnat_par_commune");
  const types = Object.entries(cat.reduce<Record<string, number>>((t, c) => ({ ...t, [c.libelle]: (t[c.libelle] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const debut = 1982, fin = new Date().getFullYear();
  const parAn = Array.from({ length: fin - debut + 1 }, (_, i) => ({ annee: debut + i, nb: cat.filter((c) => Number(c.debut.slice(0, 4)) === debut + i).length }));
  // Un risque détaillé (n° à 3 chiffres) se range sous son risque principal (2 chiffres)
  const principaux = recenses.filter(([n]) => n.length <= 2);
  const details = (n: string) => recenses.filter(([x]) => x.length > 2 && x.startsWith(n)).map(([, t]) => t);
  const listes: [string, string[]][] = [["Atlas des zones inondables", data.zones_inondables], ["Territoire à risque important d'inondation", data.territoires_inondation], ["Programme de prévention des inondations", data.programmes_inondation]];
  const comptes: [string, Record<string, number>][] = [["Mouvements de terrain recensés", data.mouvements], ["Cavités souterraines recensées", data.cavites]];
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-white">Risques naturels et technologiques</h2>
        <p className="text-xs text-slate-400 mt-0.5">Situation connue aujourd&apos;hui : elle ne dépend pas de l&apos;année choisie. Pour une adresse précise, faites l&apos;état des risques sur <a href="https://www.georisques.gouv.fr" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">georisques.gouv.fr</a>.</p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {dossier && <StatCard label="Catastrophes naturelles reconnues" value={String(cat.length)} size="sm" subValue={moyenne ? `Depuis 1982 · ${texteRepere(reperes, moyenne, fmt.ratio)} par commune` : "Depuis 1982"} />}
        <Niveau titre="Séismes" niveau={data.sismicite} max={5} libelle={SISMICITE[data.sismicite ?? 0]} />
        <Niveau titre="Radon (gaz radioactif naturel)" niveau={data.radon} max={3} libelle={RADON[data.radon ?? 0]} />
        {dossier && <StatCard label="Risques recensés" value={String(principaux.length)} size="sm" subValue={principaux.map(([, t]) => t).join(", ") || "Aucun"} />}
      </div>
      {!dossier && <Vide label="Catastrophes naturelles et risques recensés : non disponibles. Géorisques n'a pas encore repris le dossier de cette commune, dont le code a changé." />}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {cat.length > 0 && (
          <Panel title="Catastrophes naturelles par année" source="Source : Géorisques (GASPAR), arrêtés depuis 1982, selon la date de l'événement">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={parAn} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="#1e293b" vertical={false} />
                <XAxis dataKey="annee" tick={AXE} axisLine={{ stroke: "#334155" }} tickLine={false} minTickGap={28} />
                <YAxis tick={AXE} axisLine={false} tickLine={false} width={26} allowDecimals={false} />
                <Tooltip contentStyle={BULLE} cursor={{ fill: "#1e293b80" }} formatter={(v) => [String(v), "Événements"]} />
                <Bar dataKey="nb" fill={BLEU} radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </Panel>
        )}
        {types.length > 0 && <Panel title="Par type d'événement" source="Source : Géorisques (GASPAR)"><BarresVsFrance format={fmt.nb} items={types.map(([label, valeur]) => ({ label, valeur }))} /></Panel>}
        {principaux.length > 0 && (
          <Panel title="Risques recensés dans la commune" source="Source : Géorisques (GASPAR)">
            <ul className="space-y-2">{principaux.map(([n, t]) => (
              <li key={n} className="text-sm text-slate-200">{t}{details(n).length > 0 && <span className="block text-xs text-slate-400">{details(n).join(" · ")}</span>}</li>))}</ul>
          </Panel>
        )}
        {comptes.map(([titre, c]) => Object.keys(c).length > 0 && (
          <Panel key={titre} title={titre} source="Source : Géorisques (BRGM)"><BarresVsFrance format={fmt.nb} items={Object.entries(c).sort((a, b) => b[1] - a[1]).map(([x, valeur]) => ({ label: x.charAt(0).toUpperCase() + x.slice(1), valeur }))} /></Panel>))}
        {dossier && <Panel title="Prévention et information" source="Source : Géorisques (GASPAR)">
          <dl className="space-y-2 text-xs">
            {listes.map(([t, l]) => <div key={t} className="flex justify-between gap-4 border-b border-slate-800/60 pb-2"><dt className="text-slate-400">{t}</dt><dd className="text-right text-slate-200">{l.length ? l.join(" · ") : "Non"}</dd></div>)}
            <div className="flex justify-between gap-4 border-b border-slate-800/60 pb-2"><dt className="text-slate-400">Document communal d&apos;information (DICRIM)</dt><dd className="text-slate-200">{data.dicrim_annee ?? "Non recensé"}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-slate-400">Dossier transmis au maire par l&apos;État</dt><dd className="text-slate-200">{data.tim_date ? jour(data.tim_date) : "Non recensé"}</dd></div>
          </dl>
        </Panel>}
      </div>
      {cat.length > 0 && (
        <Panel title="Tous les arrêtés de catastrophe naturelle" source="Source : Géorisques (GASPAR)">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="text-left text-slate-400"><th className="font-medium py-1.5">Événement</th><th className="font-medium px-2">Du</th><th className="font-medium px-2">Au</th><th className="font-medium pl-2">Arrêté</th></tr></thead>
              <tbody>{(tout ? cat : cat.slice(0, 8)).map((c, i) => (
                <tr key={i} className="border-t border-slate-800 text-slate-300 tabular-nums"><td className="py-1.5">{c.libelle}</td><td className="px-2">{jour(c.debut)}</td><td className="px-2">{c.fin ? jour(c.fin) : "—"}</td><td className="pl-2">{c.arrete ? jour(c.arrete) : "—"}</td></tr>))}</tbody>
            </table>
          </div>
          {cat.length > 8 && <button type="button" onClick={() => setTout(!tout)} className="mt-3 self-start text-xs text-blue-400 hover:underline">{tout ? "Réduire" : `Voir les ${cat.length} arrêtés`}</button>}
        </Panel>
      )}
    </section>
  );
}
