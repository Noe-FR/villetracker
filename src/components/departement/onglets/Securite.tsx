'use client';
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DepartementData } from "@/src/types";
import { communeHref } from "@/src/utils/slug";
import { fmt } from "@/src/utils/texte";
import { Delinquance, type DelinquanceData } from "../../commune/CadreDeVie";
import { StatCard } from "../../Panel/StatCard";
import { useCadre } from "../cadre";
import { BarresVsFrance, Panel, Vide } from "../ui";

interface Compte { cle: string; nom: string | null; nb: number; france: number }
interface Communes {
  communes: number; dossiers: number; sismicite_connue: number; radon_connu: number;
  dicrim: number; tim: number; azi: number; tri: number; papi: number;
}
interface RisquesDepartementData {
  communes: Communes | null; france: Communes; risques: Compte[]; sismicite: Compte[]; radon: Compte[];
  mouvements: Record<string, number>; cavites: Record<string, number>;
  catastrophes: {
    total: number; moyenne_france: number | null;
    annees: { annee: number; communes: number; nb: number }[];
    types: { libelle: string; nb: number; communes: number }[];
    communes: { code_insee: string; nom: string; nb: number }[];
  };
}

const SISMICITE = ["", "1 · Très faible", "2 · Faible", "3 · Modérée", "4 · Moyenne", "5 · Forte"];
const RADON = ["", "1 · Faible", "2 · Faible, avec des facteurs qui peuvent l'aggraver", "3 · Significatif"];
const AXE = { fill: "#94a3b8", fontSize: 11 };
const Chargement = () => <div className="h-64 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse" />;
const capitale = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function OngletSecurite({ d, annee }: { d: DepartementData; annee: number }) {
  const delinquance = useCadre<DelinquanceData>(d.code, "delinquance");
  const risques = useCadre<RisquesDepartementData>(d.code, "risques");
  return (
    <div className="space-y-8">
      {delinquance.etat === "charge" ? <Chargement /> : <Delinquance data={delinquance.data} year={annee} departement />}
      {risques.etat === "charge" ? <Chargement /> : <RisquesDepartement data={risques.data} />}
    </div>
  );
}

function RisquesDepartement({ data }: { data: RisquesDepartementData | null }) {
  if (!data?.communes) return <Vide label="Risques : données non disponibles pour ce département." />;
  const { communes: c, france: f, catastrophes: cat } = data;
  const source = "Source : Géorisques (GASPAR)";
  // Part des communes concernées, comparée à la part dans toute la France
  const parts = (items: Compte[], base: number, baseFr: number, nom: (x: Compte) => string) =>
    items.filter((x) => x.nb > 0).map((x) => ({
      label: `${nom(x)} (${fmt.nb(x.nb)} commune${x.nb > 1 ? "s" : ""})`, valeur: base ? (100 * x.nb) / base : 0, fr: baseFr ? (100 * x.france) / baseFr : null,
    }));
  const fiche = (label: string, k: "azi" | "tri" | "papi" | "dicrim" | "tim") =>
    ({ label: `${label} (${fmt.nb(c[k])})`, valeur: c.dossiers ? (100 * c[k]) / c.dossiers : 0, fr: f.dossiers ? (100 * f[k]) / f.dossiers : null });
  const fin = new Date().getFullYear();
  const nbParAn = new Map(cat.annees.map((a) => [a.annee, a.communes]));
  const parAn = Array.from({ length: fin - 1982 + 1 }, (_, i) => ({ annee: 1982 + i, communes: nbParAn.get(1982 + i) ?? 0 }));
  const pire = cat.annees.length ? cat.annees.reduce((m, a) => (a.communes > m.communes ? a : m)) : null;
  const inondation = data.risques.find((r) => r.cle === "11");

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-white">Risques naturels et technologiques</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Situation connue aujourd&apos;hui : elle ne dépend pas de l&apos;année choisie. Pour une adresse précise, faites l&apos;état des risques sur{" "}
          <a href="https://www.georisques.gouv.fr" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">georisques.gouv.fr</a>.
        </p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Arrêtés de catastrophe naturelle par commune" value={c.dossiers ? fmt.ratio(cat.total / c.dossiers) : "—"} size="sm"
          subValue={`Depuis 1982${cat.moyenne_france != null ? ` · France ${fmt.ratio(cat.moyenne_france)}` : ""}`} />
        {pire && <StatCard label="Année la plus marquante" value={String(pire.annee)} size="sm" subValue={`${fmt.nb(pire.communes)} communes reconnues sinistrées`} />}
        {inondation && c.dossiers > 0 && <StatCard label="Communes exposées aux inondations" value={fmt.pct1((100 * inondation.nb) / c.dossiers)} size="sm"
          subValue={`${fmt.nb(inondation.nb)} communes · France ${fmt.pct1((100 * inondation.france) / f.dossiers)}`} />}
        <StatCard label="Communes informant leurs habitants" value={c.dossiers ? fmt.pct1((100 * c.dicrim) / c.dossiers) : "—"} size="sm"
          subValue={`Document sur les risques (DICRIM) · France ${fmt.pct1((100 * f.dicrim) / f.dossiers)}`} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {cat.annees.length > 0 && (
          <Panel title="Communes reconnues en catastrophe naturelle, par année" source={`${source}, arrêtés depuis 1982, selon la date de l'événement`} className="lg:col-span-2">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={parAn} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <CartesianGrid stroke="#1e293b" vertical={false} />
                <XAxis dataKey="annee" tick={AXE} axisLine={{ stroke: "#334155" }} tickLine={false} minTickGap={28} />
                <YAxis tick={AXE} axisLine={false} tickLine={false} width={40} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #334155", borderRadius: 8, fontSize: 12, color: "#f1f5f9" }}
                  cursor={{ fill: "#1e293b80" }} formatter={(v) => [fmt.nb(Number(v)), "Communes"]} />
                <Bar dataKey="communes" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </Panel>
        )}
        <Panel title="Risques recensés : part des communes concernées" source={source}>
          <BarresVsFrance format={fmt.pct1} max={100} items={parts(data.risques, c.dossiers, f.dossiers, (x) => x.nom ?? x.cle)} />
        </Panel>
        {cat.types.length > 0 && (
          <Panel title="Arrêtés par type d'événement" source={`${source}. Un même événement compte une fois par commune touchée.`}>
            <BarresVsFrance format={fmt.nb} items={cat.types.slice(0, 12).map((t) => ({ label: `${t.libelle} (${fmt.nb(t.communes)} commune${t.communes > 1 ? "s" : ""})`, valeur: t.nb }))} />
            {cat.types.length > 12 && <p className="text-xs text-slate-400 mt-3">Et {cat.types.length - 12} autres types, plus rares : {cat.types.slice(12).map((t) => `${t.libelle} (${fmt.nb(t.nb)})`).join(", ")}.</p>}
          </Panel>
        )}
        {data.sismicite.some((x) => x.nb > 0) && (
          <Panel title="Séismes : niveau des communes" source={`${source}, zonage réglementaire, de 1 à 5`}>
            <BarresVsFrance format={fmt.pct1} max={100} items={parts(data.sismicite, c.sismicite_connue, f.sismicite_connue, (x) => SISMICITE[Number(x.cle)] ?? x.cle)} />
          </Panel>
        )}
        {data.radon.some((x) => x.nb > 0) && (
          <Panel title="Radon (gaz radioactif naturel) : niveau des communes" source={`${source}, de 1 à 3`}>
            <BarresVsFrance format={fmt.pct1} max={100} items={parts(data.radon, c.radon_connu, f.radon_connu, (x) => RADON[Number(x.cle)] ?? x.cle)} />
          </Panel>
        )}
        <Panel title="Prévention et information : part des communes" source={source}>
          <BarresVsFrance format={fmt.pct1} max={100} items={[fiche("Atlas des zones inondables", "azi"), fiche("Territoire à risque important d'inondation", "tri"),
            fiche("Programme de prévention des inondations", "papi"), fiche("Document communal d'information (DICRIM)", "dicrim"), fiche("Dossier transmis au maire par l'État", "tim")]} />
        </Panel>
        {([["Mouvements de terrain recensés", data.mouvements], ["Cavités souterraines recensées", data.cavites]] as [string, Record<string, number>][])
          .map(([titre, x]) => Object.keys(x).length > 0 && (
            <Panel key={titre} title={titre} source="Source : Géorisques (BRGM)">
              <BarresVsFrance format={fmt.nb} items={Object.entries(x).sort((a, b) => b[1] - a[1]).map(([t, valeur]) => ({ label: capitale(t), valeur }))} />
            </Panel>))}
        {cat.communes.length > 0 && (
          <Panel title="Communes les plus souvent reconnues sinistrées" source={`${source}, depuis 1982`}>
            <ol className="text-sm">
              {cat.communes.map((x) => (
                <li key={x.code_insee} className="flex justify-between gap-3 border-b border-slate-800/60 last:border-0 py-1.5">
                  <Link href={communeHref(x.code_insee, x.nom)} className="text-slate-200 hover:text-white hover:underline truncate">{x.nom}</Link>
                  <span className="tabular-nums text-slate-400 shrink-0">{fmt.nb(x.nb)} arrêtés</span>
                </li>))}
            </ol>
          </Panel>
        )}
      </div>
    </section>
  );
}
