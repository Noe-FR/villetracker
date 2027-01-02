'use client';
import Link from "next/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft, BarChart2, Briefcase, Building2, ChevronLeft, ChevronRight, Home, ListOrdered, MapPin, ShieldAlert,
  ShieldCheck, Users, Vote, Zap, GitCompare,
} from "lucide-react";
import type { ComparaisonDepartements, DepartementData } from "../types";
import { fmt } from "../utils/texte";
import { derniere, evolutionPopulation, repartitionNotes } from "../components/departement/analyse";
import { BarreNotes } from "../components/departement/Sections";
import { EcartChip } from "../components/departement/ui";
import { OngletGeneral } from "../components/departement/onglets/General";
import { OngletFinances } from "../components/departement/onglets/Finances";
import { OngletClassement } from "../components/departement/onglets/Classement";
import { OngletComparaison } from "../components/departement/onglets/Comparaison";
import { OngletDemographie } from "../components/departement/onglets/Demographie";
import { OngletImmobilier } from "../components/departement/onglets/Immobilier";
import { OngletEnergie } from "../components/departement/onglets/Energie";
import { OngletServices } from "../components/departement/onglets/Services";
import { OngletEconomie } from "../components/departement/onglets/Economie";
import { OngletSecurite } from "../components/departement/onglets/Securite";
import { OngletElections } from "../components/departement/onglets/Elections";

// Leaflet touche `window` au chargement : carte chargée côté client uniquement
const DepartementMiniMap = dynamic(
  () => import("./CommuneMaps").then((m) => m.DepartementMiniMap),
  { ssr: false, loading: () => <div className="w-full h-full min-h-[192px] bg-slate-800/50 animate-pulse" /> },
);

export type OngletDept =
  | "general" | "finances" | "classement" | "comparaison" | "demographie"
  | "economie" | "immobilier" | "energie" | "services" | "securite" | "elections";

const ONGLETS: Array<{ id: OngletDept; label: string; icon: React.ElementType }> = [
  { id: "general", label: "Général", icon: Home },
  { id: "finances", label: "Finances", icon: BarChart2 },
  { id: "classement", label: "Classement des communes", icon: ListOrdered },
  { id: "comparaison", label: "Comparaison des départements", icon: GitCompare },
  { id: "demographie", label: "Démographie & Social", icon: Users },
  { id: "economie", label: "Économie locale", icon: Briefcase },
  { id: "immobilier", label: "Immobilier", icon: Building2 },
  { id: "energie", label: "Énergie & Territoire", icon: Zap },
  { id: "services", label: "Services", icon: ShieldCheck },
  { id: "securite", label: "Sécurité & Risques", icon: ShieldAlert },
  { id: "elections", label: "Élections", icon: Vote },
];

/**
 * Page département : même structure que la fiche commune (en-tête, bandeau
 * de chiffres, onglets, sélecteur d'année), avec les valeurs agrégées de
 * toutes les communes du département.
 */
export function DepartementDetail({ d, comparaison }: { d: DepartementData; comparaison?: ComparaisonDepartements }) {
  // Années du sélecteur : celles des budgets communaux
  const annees = (d.stats["eph:Recettes de fonctionnement"]?.dept ?? []).map((p) => p.annee).sort((a, b) => b - a);
  const [annee, setAnnee] = useState(annees[0] ?? new Date().getFullYear());
  const [onglet, setOnglet] = useState<OngletDept>("general");
  const navRef = useRef<HTMLElement>(null);
  const navCleanupRef = useRef<(() => void) | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  // Flèches de la barre d'onglets : visibles seulement s'il reste des onglets
  // à faire défiler de ce côté (même mécanisme que la fiche commune).
  const updateScrollState = useCallback(() => {
    const el = navRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);
  const setNav = useCallback((el: HTMLElement | null) => {
    navCleanupRef.current?.();
    navCleanupRef.current = null;
    navRef.current = el;
    if (!el) return;
    requestAnimationFrame(updateScrollState);
    el.addEventListener("scroll", updateScrollState, { passive: true });
    const ro = new ResizeObserver(updateScrollState);
    ro.observe(el);
    navCleanupRef.current = () => { el.removeEventListener("scroll", updateScrollState); ro.disconnect(); };
  }, [updateScrollState]);
  const scrollTabs = (dir: "left" | "right") =>
    navRef.current?.scrollBy({ left: dir === "right" ? 200 : -200, behavior: "smooth" });

  // L'onglet actif reste visible dans la barre
  useEffect(() => {
    navRef.current?.querySelector<HTMLElement>(`[data-tab="${onglet}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [onglet]);

  // Onglet dans l'ancre d'URL (#finances…) : liens partageables vers un onglet,
  // sans rendre la page dynamique côté serveur.
  useEffect(() => {
    const h = window.location.hash.slice(1);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (ONGLETS.some((o) => o.id === h)) setOnglet(h as OngletDept);
  }, []);
  useEffect(() => {
    const url = onglet === "general" ? window.location.pathname : `#${onglet}`;
    window.history.replaceState(null, "", url);
  }, [onglet]);

  const ouvrir = (o: OngletDept) => {
    setOnglet(o);
    const nav = navRef.current;
    if (nav) window.scrollTo({ top: Math.max(nav.getBoundingClientRect().top + window.scrollY - 96, 0), behavior: "smooth" });
  };

  const pop = derniere(d, "population", annee);
  const evo = evolutionPopulation(d);
  const dette = derniere(d, "eph:Encours de dette", annee);
  const tfb = derniere(d, "tfb_global", annee);
  const notes = repartitionNotes(d, annee);
  const scoreMed = derniere(d, "score_median", annee);
  const bonnes = notes
    ? notes.notes.filter((n) => ["AAA", "AA", "A"].includes(n.note)).reduce((s, n) => s + n.nb, 0) / notes.total
    : null;

  return (
    <div className="bg-slate-950 text-slate-100">
      {/* ── En-tête ─────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-slate-900/95 backdrop-blur border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <Link href="/departements" className="flex items-center gap-1.5 text-slate-400 hover:text-white transition-colors text-sm shrink-0">
                <ArrowLeft size={15} />
                <span className="hidden sm:inline">Départements</span>
              </Link>
              <div className="w-px h-5 bg-slate-700 hidden sm:block shrink-0" />
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-white truncate">
                  {d.nom ?? d.code} <span className="text-slate-400 font-semibold">({d.code})</span>
                </h1>
                <div className="flex items-center gap-1.5">
                  <MapPin size={10} className="text-slate-400 shrink-0" />
                  <span className="text-xs text-slate-400 truncate">
                    {d.region ? `${d.region} · ` : ""}{fmt.nb(d.nb_communes)} communes
                  </span>
                </div>
              </div>
            </div>
            {annees.length > 1 && (
              <select
                value={annee}
                onChange={(e) => setAnnee(Number(e.target.value))}
                aria-label="Année"
                className="bg-slate-800 border border-slate-700 text-white text-sm rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-500"
              >
                {annees.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* ── Bandeau : mini-carte + chiffres clés (comme la fiche commune) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden relative min-h-[192px]">
            <DepartementMiniMap code={d.code} />
            <div className="absolute bottom-2 left-2 z-[500] pointer-events-none">
              <span className="text-[10px] bg-slate-900/80 text-slate-300 px-1.5 py-0.5 rounded backdrop-blur">
                {fmt.nb(d.nb_communes)} communes
              </span>
            </div>
          </div>
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {pop && (
            <div className="bg-gradient-to-br from-blue-900/40 to-slate-800 border border-blue-800/40 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-blue-400 mb-2">
                <Users size={14} />
                <span className="text-xs font-semibold uppercase tracking-wide">Population</span>
              </div>
              <p className="text-3xl font-black text-white tabular-nums">{fmt.nb(pop.valeur)}</p>
              <p className="text-xs text-slate-400 mt-1">{fmt.nb(d.nb_communes)} communes · {pop.annee}</p>
              {evo && <p className="text-xs text-slate-500 mt-0.5">{fmt.ecart(evo.pct)} en {evo.a - evo.de} ans{evo.fr != null ? ` (France ${fmt.ecart(evo.fr)})` : ""}</p>}
            </div>
          )}
          {dette && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">Dette des communes</p>
              <p className="text-3xl font-black text-white tabular-nums">{fmt.eph(dette.valeur)}</p>
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                <EcartChip ecart={dette.ecart} />
                {dette.fr != null && <span>France {fmt.eph(dette.fr)} · {dette.annee}</span>}
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">Dette cumulée des communes ÷ population</p>
            </div>
          )}
          {tfb && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">Taxe foncière · taux moyen</p>
              <p className="text-3xl font-black text-white tabular-nums">{fmt.pct(tfb.valeur)}</p>
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                <EcartChip ecart={tfb.ecart} />
                {tfb.fr != null && <span>France {fmt.pct(tfb.fr)} · {tfb.annee}</span>}
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">Moyenne des communes, pondérée par leurs bases</p>
            </div>
          )}
          {notes && (
            <button type="button" onClick={() => ouvrir("finances")}
              className="text-left bg-slate-900 border border-slate-800 hover:border-blue-500/40 rounded-2xl p-5 transition-colors">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">Santé financière des communes</p>
              <p className="text-3xl font-black text-white tabular-nums">
                {bonnes != null ? fmt.pct1(bonnes * 100) : "—"}
                <span className="text-sm font-semibold text-slate-400"> notées A ou mieux</span>
              </p>
              <div className="mt-2"><BarreNotes d={d} annee={annee} compact /></div>
              {scoreMed && <p className="mt-1.5 text-xs text-slate-500">Score médian {Math.round(scoreMed.valeur)}/100 · {notes.annee}</p>}
            </button>
          )}
          </div>
        </div>

        {/* ── Onglets ──────────────────────────────────────────────────── */}
        <div className="relative flex items-center bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          {canScrollLeft && (
            <button type="button" onClick={() => scrollTabs("left")} aria-label="Onglets précédents"
              className="absolute left-0 inset-y-0 z-10 flex items-center justify-center w-9 bg-gradient-to-r from-slate-900 via-slate-900 to-transparent text-slate-400 hover:text-white transition-colors">
              <ChevronLeft size={16} />
            </button>
          )}
          {canScrollRight && (
            <button type="button" onClick={() => scrollTabs("right")} aria-label="Onglets suivants"
              className="absolute right-0 inset-y-0 z-10 flex items-center justify-center w-9 bg-gradient-to-l from-slate-900 via-slate-900 to-transparent text-slate-400 hover:text-white transition-colors">
              <ChevronRight size={16} />
            </button>
          )}
          <nav ref={setNav} className="flex gap-1 overflow-x-auto px-3 py-2 w-full min-w-0 [&::-webkit-scrollbar]:hidden" style={{ scrollbarWidth: "none" }}>
            {ONGLETS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                data-tab={id}
                onClick={() => setOnglet(id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-all duration-150 shrink-0 ${
                  onglet === id
                    ? "bg-blue-500/15 text-blue-400 ring-1 ring-blue-500/25"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                }`}
              >
                <Icon size={13} className="shrink-0" />
                {label}
              </button>
            ))}
          </nav>
        </div>

        {onglet === "general" && <OngletGeneral d={d} annee={annee} ouvrir={ouvrir} />}
        {onglet === "finances" && <OngletFinances d={d} annee={annee} />}
        {onglet === "classement" && <OngletClassement d={d} />}
        {onglet === "comparaison" && <OngletComparaison d={d} initial={comparaison} />}
        {onglet === "demographie" && <OngletDemographie d={d} annee={annee} />}
        {onglet === "economie" && <OngletEconomie d={d} />}
        {onglet === "immobilier" && <OngletImmobilier d={d} annee={annee} />}
        {onglet === "energie" && <OngletEnergie d={d} annee={annee} />}
        {onglet === "services" && <OngletServices d={d} annee={annee} />}
        {onglet === "securite" && <OngletSecurite d={d} annee={annee} />}
        {onglet === "elections" && <OngletElections d={d} />}
      </main>
    </div>
  );
}
