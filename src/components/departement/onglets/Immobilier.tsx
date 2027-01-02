'use client';
import {
  CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import type { DepartementData } from "@/src/types";
import { fmt } from "@/src/utils/texte";
import { LogementDetail } from "../../commune/CadreDeVie";
import { aLAnnee, derniere, serie } from "../analyse";
import { millesimes, repereFrance } from "../cadre";
import { CarteClassement } from "../Sections";
import { LigneFr, Panel, SectionTitle, Vide } from "../ui";

const SERIES = [
  { cle: "prix_m2", label: "Tous biens", color: "#3b82f6" },
  { cle: "prix_m2:Maison", label: "Maisons", color: "#10b981" },
  { cle: "prix_m2:Appartement", label: "Appartements", color: "#f59e0b" },
];

export function OngletImmobilier({ d, annee }: { d: DepartementData; annee: number }) {
  return (
    <div className="space-y-8">
      <Ventes d={d} annee={annee} />
      <LogementDetail year={annee} reperes={repereFrance(d)}
        data={{ ...millesimes(d, "log:"), superficie_km2: d.superficie_km2 ?? null, densite: d.stats.densite?.dept.at(-1)?.valeur ?? null }} />
    </div>
  );
}

/** Prix, ventes et loyers (absents d'Alsace-Moselle et de Mayotte, hors du fichier des ventes). */
function Ventes({ d, annee }: { d: DepartementData; annee: number }) {
  const prix = derniere(d, "prix_m2", annee);
  if (!prix) return <Vide label="Pas de données immobilières pour ce département." />;
  const y = prix.annee;

  // Une ligne par année, une colonne par série, + la France en pointillés
  const annees = [...new Set(SERIES.flatMap((s) => serie(d, s.cle).map((p) => p.annee)))].sort();
  const data = annees.map((a) => ({
    annee: a,
    ...Object.fromEntries(SERIES.map((s) => [s.label, aLAnnee(d, s.cle, a)])),
    France: d.stats.prix_m2?.fr.find((p) => p.annee === a)?.valeur ?? null,
  }));

  const ventes = aLAnnee(d, "ventes", y);
  const ventesPrec = aLAnnee(d, "ventes", y - 1);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel title={`Prix au m² (${y})`} source="Source : DVF (DGFiP / Cerema), moyenne pondérée par le nombre de ventes">
          <LigneFr label="Tous biens" v={prix} format={fmt.eur} />
          <LigneFr label="Maisons" v={derniere(d, "prix_m2:Maison", y)} format={fmt.eur} />
          <LigneFr label="Appartements" v={derniere(d, "prix_m2:Appartement", y)} format={fmt.eur} />
          {ventes != null && (
            <p className="mt-3 text-[13px] leading-relaxed text-slate-400">
              {fmt.nb(ventes)} ventes en {y}
              {ventesPrec ? <> ({fmt.ecart((ventes / ventesPrec - 1) * 100)} sur un an)</> : null}
              {aLAnnee(d, "ventes:Maison", y) != null && aLAnnee(d, "ventes:Appartement", y) != null && (
                <>, dont {fmt.nb(aLAnnee(d, "ventes:Maison", y)!)} maisons et {fmt.nb(aLAnnee(d, "ventes:Appartement", y)!)} appartements</>
              )}.
            </p>
          )}
        </Panel>
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Évolution du prix moyen au m²</h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="annee" tick={{ fill: "#64748b", fontSize: 11 }} />
              <YAxis tick={{ fill: "#64748b", fontSize: 11 }} tickFormatter={(v) => fmt.nb(v)} width={56} />
              <Tooltip
                contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8, fontSize: 12 }}
                formatter={(v) => (typeof v === "number" ? fmt.eur(v) : "—")}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {SERIES.map((s) => (
                <Line key={s.cle} type="monotone" dataKey={s.label} stroke={s.color} strokeWidth={2} dot={false} connectNulls />
              ))}
              <Line type="monotone" dataKey="France" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={1.5} dot={false} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <section>
        <SectionTitle title="Communes les plus et les moins chères" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <CarteClassement d={d} cle="prix_m2" />
          <Panel title="Loyers et parc de logements" source="Sources : carte des loyers (ministère du Logement), INSEE recensement">
            <LigneFr label="Loyer moyen — appartement" v={derniere(d, "loyer_m2:appartement")} format={(n) => `${fmt.ratio(n)} €/m²`} />
            <LigneFr label="Loyer moyen — maison" v={derniere(d, "loyer_m2:maison")} format={(n) => `${fmt.ratio(n)} €/m²`} />
            <LigneFr label="Propriétaires" v={derniere(d, "pct_proprietaires", annee)} format={fmt.pct1} />
            <LigneFr label="Locataires HLM" v={derniere(d, "pct_hlm", annee)} format={fmt.pct1} />
            <p className="mt-3 text-[12px] leading-relaxed text-slate-500">
              Loyers mensuels charges comprises, estimés commune par commune puis moyennés en pondérant par la
              population : c&apos;est un ordre de grandeur, pas un loyer départemental officiel.
            </p>
          </Panel>
        </div>
      </section>
    </div>
  );
}
