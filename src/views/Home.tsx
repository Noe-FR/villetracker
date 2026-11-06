'use client';
import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft, Building2, GitCompare, Home, Info, Landmark, Loader2, Mail, MapPin, Maximize2, Receipt, ShieldCheck, Sparkles, Users, Vote, X,
} from "lucide-react";
import L from "leaflet";
import { FranceMap, communeStyle } from "../components/Map/FranceMap";
import { CommunePanel } from "../components/Panel/CommunePanel";
import { SearchBar } from "../components/Map/SearchBar";
import { Footer } from "../components/Footer";
import { api } from "../api/client";
import type { CommuneMapInfo, DeptActif } from "../components/Map/FranceMap";

const _geoCache    = new Map<string, GeoJSON.FeatureCollection>();
const _geoInflight = new Map<string, Promise<GeoJSON.FeatureCollection>>();

function fetchDeptGeo(code: string): Promise<GeoJSON.FeatureCollection> {
  if (_geoCache.has(code)) return Promise.resolve(_geoCache.get(code)!);
  if (_geoInflight.has(code)) return _geoInflight.get(code)!;
  const p = api.getCommunesByDept(code).then((data) => {
    _geoCache.set(code, data);
    _geoInflight.delete(code);
    return data;
  });
  _geoInflight.set(code, p);
  return p;
}

interface DomTomDef {
  id: string;
  codes: string[];
  nom: string;
  center: [number, number];
  zoom: number;
  hasData: boolean; // communes with geometry in DB
}

const INSETS: DomTomDef[] = [
  // DROM — communes en base
  { id: "2AB", codes: ["2A","2B"], nom: "Corse",                 center: [42.05,   9.10],  zoom: 8,  hasData: true  },
  { id: "971", codes: ["971"],     nom: "Guadeloupe",             center: [16.25, -61.56],  zoom: 9,  hasData: true  },
  { id: "972", codes: ["972"],     nom: "Martinique",             center: [14.66, -61.00],  zoom: 10, hasData: true  },
  { id: "973", codes: ["973"],     nom: "Guyane",                 center: [ 4.00, -53.00],  zoom: 6,  hasData: true  },
  { id: "974", codes: ["974"],     nom: "La Réunion",             center: [-21.10,  55.50], zoom: 9,  hasData: true  },
  { id: "976", codes: ["976"],     nom: "Mayotte",                center: [-12.80,  45.10], zoom: 11, hasData: true  },
  // COM — communes importées depuis geo.api.gouv.fr
  { id: "975", codes: ["975"],     nom: "St-Pierre-et-Miquelon", center: [46.80, -56.30],  zoom: 10, hasData: true  },
  { id: "977", codes: ["977"],     nom: "Saint-Barthélemy",      center: [17.90, -62.83],  zoom: 13, hasData: true  },
  { id: "978", codes: ["978"],     nom: "Saint-Martin",          center: [18.07, -63.05],  zoom: 12, hasData: true  },
  { id: "986", codes: ["986"],     nom: "Wallis et Futuna",      center: [-13.30,-176.20], zoom: 10, hasData: true  },
  { id: "987", codes: ["987"],     nom: "Polynésie française",   center: [-17.68,-149.41], zoom: 9,  hasData: true  },
  { id: "988", codes: ["988"],     nom: "Nouvelle-Calédonie",    center: [-21.30, 165.60], zoom: 7,  hasData: true  },
];

// Largeurs réservées sur grand écran (cadrage de la carte) : encart à gauche,
// vignettes outre-mer à droite.
const ENCART_PX = 440;
const VIGNETTES_PX = 250;

export function HomeClient() {
  const [selectedInfo, setSelectedInfo] = useState<CommuneMapInfo | null>(null);
  const [expandedId,   setExpandedId]   = useState<string | null>(null);
  const [deptActif,    setDeptActif]    = useState<DeptActif | null>(null);
  const [resetKey,     setResetKey]     = useState(0);
  const [grandEcran,   setGrandEcran]   = useState(false);
  const [encartFerme,  setEncartFerme]  = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const maj = () => setGrandEcran(mq.matches);
    maj();
    mq.addEventListener("change", maj);
    return () => mq.removeEventListener("change", maj);
  }, []);

  const selectedCode = selectedInfo?.code ?? null;
  const expandedDef  = INSETS.find((d) => d.id === expandedId) ?? null;
  // L'encart d'accueil s'efface dès qu'on explore la carte
  const explore = !!(deptActif || selectedInfo || expandedId);

  const handleSelect = (info: CommuneMapInfo) => setSelectedInfo(info);
  const retourFrance = () => {
    setSelectedInfo(null);
    setExpandedId(null);
    setResetKey((k) => k + 1);
  };

  const insetsGrid = (
    <div className="grid grid-cols-[repeat(3,112px)] lg:grid-cols-[repeat(2,112px)] gap-1.5">
      {expandedId && <FranceMiniInset onClick={() => setExpandedId(null)} />}
      {INSETS.filter((d) => d.id !== expandedId).map((d) => (
        <DomTomInset
          key={d.id}
          def={d}
          selectedCode={selectedCode}
          onSelect={handleSelect}
          onExpand={() => setExpandedId(d.id)}
        />
      ))}
    </div>
  );

  return (
    <div className="w-screen flex flex-col bg-slate-950 overflow-y-auto lg:h-screen lg:overflow-hidden">
      {/* Header */}
      <header className="shrink-0 z-[1001] flex items-center justify-between gap-4 px-5 py-2 bg-slate-900/95 backdrop-blur border-b border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl overflow-hidden shrink-0">
            <Image src="/square_blue.png" alt="" width={40} height={40} className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0">
            {/* Le H1 de la page est rendu côté serveur dans app/page.tsx (sr-only) */}
            <span className="block text-white font-bold text-base leading-tight">VilleTracker</span>
            <p className="text-slate-400 text-xs truncate">Les données publiques de toutes les communes de France</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <SearchBar onSelect={(code, nom) => setSelectedInfo({ code, nom })} />
        </div>
      </header>

      {/* Map area */}
      <div className="relative lg:flex-1 lg:min-h-0">
        <div className="h-[58vh] lg:h-full">
          {expandedDef ? (
            <DomTomExpanded
              key={expandedDef.id}
              def={expandedDef}
              selectedCode={selectedCode}
              onSelect={handleSelect}
            />
          ) : (
            <FranceMap
              selectedCode={selectedCode}
              onSelectCommune={handleSelect}
              onActiveDeptChange={setDeptActif}
              resetKey={resetKey}
              paddingTopLeft={grandEcran ? [ENCART_PX + 24, 20] : [10, 10]}
              paddingBottomRight={grandEcran ? [VIGNETTES_PX + 12, 20] : [10, 10]}
            />
          )}

          {/* Encart de présentation (grand écran) — s'efface pendant l'exploration */}
          <div
            className={`hidden lg:block absolute top-4 left-4 bottom-4 z-[1000] w-[440px] transition-all duration-500 ease-out ${
              explore || encartFerme ? "-translate-x-[110%] opacity-0 pointer-events-none" : "translate-x-0 opacity-100"
            }`}
            aria-hidden={explore || encartFerme}
          >
            <EncartAccueil
              onSelect={(code, nom) => setSelectedInfo({ code, nom })}
              onFermer={() => setEncartFerme(true)}
            />
          </div>

          {/* Réouvrir l'encart une fois fermé */}
          <button
            type="button"
            onClick={() => setEncartFerme(false)}
            className={`hidden lg:flex absolute top-4 left-4 z-[1000] items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 backdrop-blur px-3.5 py-2 text-sm text-slate-200 shadow-lg shadow-black/30 hover:bg-slate-800 hover:text-white transition-all duration-500 ${
              encartFerme && !explore ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-2 pointer-events-none"
            }`}
          >
            <Info size={14} className="text-blue-400" />
            À propos de VilleTracker
          </button>

          {/* Retour à la vue France */}
          <div
            className={`absolute top-4 left-4 z-[1001] transition-all duration-500 ${
              explore ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2 pointer-events-none"
            }`}
          >
            <button
              type="button"
              onClick={retourFrance}
              className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 backdrop-blur px-3.5 py-2 text-sm text-slate-200 shadow-lg shadow-black/30 hover:bg-slate-800 hover:text-white transition-colors"
            >
              <ArrowLeft size={14} />
              France entière
            </button>
            {deptActif && !selectedInfo && (
              <Link
                href={`/departement/${deptActif.code}`}
                className="mt-2 flex items-center gap-2 rounded-xl border border-blue-500/30 bg-blue-600/20 backdrop-blur px-3.5 py-2 text-sm text-blue-200 shadow-lg shadow-black/30 hover:bg-blue-600/30 transition-colors"
              >
                Voir la page {deptActif.nom} ({deptActif.code}) →
              </Link>
            )}
          </div>

          {!selectedCode && !expandedId && (
            <div className={`absolute bottom-4 z-[1000] pointer-events-none transition-all duration-500 ${
              grandEcran ? "left-[calc(50%+95px)] -translate-x-1/2" : "left-1/2 -translate-x-1/2"
            }`}>
              <div className="flex items-center gap-2 whitespace-nowrap bg-slate-900/85 backdrop-blur border border-slate-700 rounded-xl px-4 py-2 shadow-lg shadow-black/30 text-sm text-slate-300">
                <MapPin size={13} className="text-blue-400 shrink-0" />
                {deptActif
                  ? <>Cliquez sur une <strong className="mx-0.5 text-white">commune</strong> pour voir ses chiffres</>
                  : <>Cliquez sur un <strong className="mx-0.5 text-white">département</strong> pour afficher ses communes</>}
              </div>
            </div>
          )}

          {selectedInfo && (
            <CommunePanel
              codeInsee={selectedInfo.code}
              initialInfo={selectedInfo}
              onClose={() => setSelectedInfo(null)}
            />
          )}
        </div>

        {/* DOM-TOM insets — à droite de la carte sur grand écran */}
        <div className={`hidden lg:block absolute top-4 right-3 z-[999] transition-opacity duration-300 ${selectedInfo ? "opacity-0 pointer-events-none" : "opacity-100"}`}>
          <div className="rounded-2xl border border-slate-700/80 bg-slate-950/90 backdrop-blur-md p-2 shadow-2xl shadow-black/60">
            <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-300">Outre-mer & Corse</p>
            {insetsGrid}
          </div>
        </div>
      </div>

      {/* DOM-TOM insets — below map on mobile */}
      <div className="lg:hidden p-3 bg-slate-950">
        <p className="text-xs font-semibold text-slate-500 mb-2 px-0.5">Outre-mer & Corse</p>
        {insetsGrid}
      </div>

      <Footer dark />
    </div>
  );
}

// ── Encart de présentation ─────────────────────────────────────────────────────

const RUBRIQUES: Array<{ icon: React.ElementType; titre: string; texte: string }> = [
  { icon: Landmark, titre: "Budget et dette", texte: "Recettes, dépenses, épargne, investissement" },
  { icon: Receipt, titre: "Impôts locaux", texte: "Taxe foncière, ordures ménagères, fiscalité" },
  { icon: ShieldCheck, titre: "Santé financière", texte: "Une note de AAA à CCC pour chaque commune" },
  { icon: Users, titre: "Population", texte: "Âge, revenus, emploi, logement depuis 1876" },
  { icon: Home, titre: "Immobilier", texte: "Ventes, prix au m², loyers" },
  { icon: Vote, titre: "Élections et élus", texte: "Maires, conseils, résultats depuis 2002" },
  { icon: Building2, titre: "Services", texte: "Santé, écoles, commerces, équipements" },
  { icon: GitCompare, titre: "Comparaisons", texte: "Communes de même taille, départements voisins" },
];

function EncartAccueil({
  onSelect, onFermer,
}: { onSelect: (code: string, nom: string) => void; onFermer: () => void }) {
  return (
    <div className="relative h-full overflow-y-auto rounded-2xl border border-slate-800 bg-slate-950/85 backdrop-blur-md shadow-2xl shadow-black/50 p-6 [scrollbar-width:thin]">
      <button
        type="button"
        onClick={onFermer}
        aria-label="Fermer le panneau"
        title="Fermer"
        className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-800 hover:text-white transition-colors"
      >
        <X size={16} />
      </button>
      <p className="text-[11px] font-semibold uppercase tracking-widest text-blue-400">Données publiques, en clair</p>
      <h2 className="mt-2 text-[26px] leading-tight font-extrabold text-white">
        Tout savoir sur votre commune
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-slate-400">
        Budget, dette, impôts locaux, population, immobilier, élections : VilleTracker rassemble les données
        publiques de toutes les communes et de tous les départements de France, et les compare entre eux.
      </p>

      <SearchBar onSelect={onSelect} taille="lg" className="w-full mt-5" />

      <div className="mt-5 grid grid-cols-3 gap-2 text-center">
        {[
          { v: "35 000", l: "communes" },
          { v: "101", l: "départements" },
          { v: "2017", l: "historique depuis" },
        ].map((c) => (
          <div key={c.l} className="rounded-xl border border-slate-800 bg-slate-900/70 py-2.5">
            <p className="text-xl font-black text-white tabular-nums">{c.v}</p>
            <p className="text-[11px] text-slate-500">{c.l}</p>
          </div>
        ))}
      </div>

      <p className="mt-6 mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Ce que vous y trouverez</p>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-3">
        {RUBRIQUES.map(({ icon: Icon, titre, texte }) => (
          <li key={titre} className="flex gap-2.5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400">
              <Icon size={14} />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold text-slate-200 leading-tight">{titre}</span>
              <span className="block text-[11px] leading-snug text-slate-500">{texte}</span>
            </span>
          </li>
        ))}
      </ul>


      {/* Accès anticipé au serveur MCP */}
      <div className="mt-6 rounded-xl border border-violet-500/30 bg-gradient-to-br from-violet-500/10 to-blue-500/5 p-4">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-violet-300">
          <Sparkles size={13} /> Accès anticipé
        </p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-300">
          Connectez votre assistant IA (Claude, ChatGPT…) aux données de VilleTracker grâce à notre serveur MCP.
          Pour en faire partie, écrivez-nous :
        </p>
        <a
          href="mailto:contact@villetracker.fr?subject=Acc%C3%A8s%20anticip%C3%A9%20au%20MCP%20VilleTracker"
          className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-violet-300 hover:text-violet-200 transition-colors"
        >
          <Mail size={14} /> contact@villetracker.fr
        </a>
      </div>

      <p className="mt-5 pt-4 border-t border-slate-800 text-[11px] leading-relaxed text-slate-500">
        <span className="font-semibold text-slate-400">Sources : </span>
        OFGL et DGCL (comptes des communes), DGFiP (fiscalité, ventes immobilières DVF), INSEE (recensement,
        revenus, entreprises, équipements), ministère de l&apos;Intérieur (élections, répertoire des élus),
        ARS (eau potable), ADEME. Données ouvertes, sous licence Etalab.
      </p>
    </div>
  );
}

// ── DOM-TOM inset (mini map) ───────────────────────────────────────────────────

function DomTomInset({
  def,
  onExpand,
}: {
  def: DomTomDef;
  selectedCode: string | null;
  onSelect: (info: CommuneMapInfo) => void;
  onExpand: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, {
      zoomControl: false, attributionControl: false,
      dragging: false, scrollWheelZoom: false, doubleClickZoom: false,
      touchZoom: false, boxZoom: false, keyboard: false,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    }).addTo(map);
    map.setView(def.center, def.zoom);
    return () => { map.remove(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def.id]);

  return (
    <div className="bg-slate-900 rounded-lg border border-slate-600/70 hover:border-blue-400 ring-1 ring-black/40 overflow-hidden transition-colors">
      <button
        onClick={onExpand}
        className="w-full flex items-center justify-between px-2 py-0.5 bg-slate-900 border-b border-slate-800 hover:bg-slate-800 transition-colors group"
        title={`Agrandir ${def.nom}`}
      >
        <span className="text-[10px] font-semibold text-slate-200 group-hover:text-white truncate mr-1">{def.nom}</span>
        <Maximize2 size={9} className="text-slate-600 group-hover:text-blue-400 shrink-0" />
      </button>
      <div className="relative">
        <div ref={containerRef} className="carte-sombre carte-vignette" style={{ width: 112, height: 72 }} />
        {/* Toute la vignette ouvre le territoire, pas seulement son titre */}
        <button
          type="button"
          onClick={onExpand}
          aria-label={`Ouvrir ${def.nom}`}
          className="absolute inset-0 z-[500] cursor-pointer hover:bg-blue-400/10 transition-colors"
        />
        {!def.hasData && (
          <div className="absolute inset-0 flex items-end justify-center pb-1 pointer-events-none">
            <span className="text-[9px] text-slate-400 bg-slate-900/80 px-1 rounded">Pas de données communes</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Expanded territory map ─────────────────────────────────────────────────────

function DomTomExpanded({
  def,
  selectedCode,
  onSelect,
}: {
  def: DomTomDef;
  selectedCode: string | null;
  onSelect: (info: CommuneMapInfo) => void;
}) {
  const containerRef  = useRef<HTMLDivElement>(null);
  const mapRef        = useRef<L.Map | null>(null);
  const layersRef     = useRef<L.GeoJSON[]>([]);
  const selectedRef   = useRef(selectedCode);
  const onSelectRef   = useRef(onSelect);
  const [communesLoaded, setCommunesLoaded] = useState(false);
  const [loading, setLoading]               = useState(false);

  useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);

  useEffect(() => {
    selectedRef.current = selectedCode;
    layersRef.current.forEach((l) =>
      l.setStyle((f) => communeStyle(f?.properties?.code_insee ?? "", selectedCode))
    );
  }, [selectedCode]);

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, {
      zoomControl: true, attributionControl: true,
      dragging: true, scrollWheelZoom: true, doubleClickZoom: true, touchZoom: true,
    });
    map.zoomControl.setPosition("bottomright");
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributeurs',
      maxZoom: 19,
    }).addTo(map);
    map.setView(def.center, def.zoom);
    mapRef.current = map;
    setCommunesLoaded(false);
    layersRef.current = [];
    return () => {
      map.remove();
      mapRef.current = null;
      layersRef.current = [];
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def.id]);

  const loadCommunes = useCallback(() => {
    const map = mapRef.current;
    if (!map || loading || communesLoaded) return;
    setLoading(true);

    const renderer = L.canvas({ padding: 0.5, tolerance: 3 });
    const bounds   = L.latLngBounds([]);

    Promise.all(def.codes.map((code) =>
      fetchDeptGeo(code).then((data) => {
        const layer = L.geoJSON(data as GeoJSON.GeoJsonObject, {
          // @ts-ignore
          renderer,
          style: (f) => communeStyle(f?.properties?.code_insee ?? "", selectedRef.current),
          onEachFeature(feature, fl) {
            const fp = feature.properties ?? {};
            const commune: string = fp.code_insee ?? "";
            const nom: string     = fp.nom ?? "";
            const pop: number | undefined = fp.population;
            (fl as L.Path).on({
              mouseover(e) {
                if (commune !== selectedRef.current)
                  (e.target as L.Path).setStyle({ fillOpacity: 0.55, fillColor: "#2563eb", weight: 1.5 });
              },
              mouseout(e) {
                (e.target as L.Path).setStyle(communeStyle(commune, selectedRef.current));
              },
              click() {
                onSelectRef.current({
                  code: commune, nom, population: pop,
                  departement_code: fp.departement_code,
                  departement_nom:  fp.departement_nom,
                  region_nom:       fp.region_nom,
                  rural:            fp.rural,
                  montagne:         fp.montagne,
                  touristique:      fp.touristique,
                });
              },
            });
            fl.bindTooltip(
              pop
                ? `<b>${nom}</b><br/><span style="color:#64748b;font-size:11px">${new Intl.NumberFormat("fr-FR").format(pop)} hab.</span>`
                : nom,
              { sticky: true, className: "map-tooltip", direction: "auto" }
            );
          },
        }).addTo(map);
        layersRef.current.push(layer);
        const b = layer.getBounds();
        if (b.isValid()) bounds.extend(b);
      })
    )).then(() => {
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [20, 20] });
      setCommunesLoaded(true);
    }).catch(() => { /* communes indisponibles : le bouton « Réessayer » s'affiche */ })
      .finally(() => setLoading(false));
  }, [def, loading, communesLoaded]);

  // Chargement automatique à l'ouverture du territoire : peu de communes
  // outre-mer (quelques dizaines), contours allégés côté serveur.
  const autoRef = useRef(false);
  useEffect(() => {
    if (autoRef.current || !def.hasData) return;
    autoRef.current = true;
    loadCommunes();
  }, [def.hasData, loadCommunes]);

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="carte-sombre" style={{ width: "100%", height: "100%" }} />
      {!communesLoaded && (
        <div className="absolute inset-0 flex items-center justify-center z-[1000] pointer-events-none">
          {def.hasData && loading ? (
            <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-700 shadow-lg shadow-black/40 rounded-xl px-4 py-2 text-sm text-slate-300">
              <Loader2 size={14} className="animate-spin text-blue-400" />
              Chargement des communes — {def.nom}
            </div>
          ) : def.hasData ? (
            <button
              onClick={loadCommunes}
              disabled={loading}
              className="pointer-events-auto flex items-center gap-2 bg-slate-900 border border-slate-700 shadow-lg shadow-black/40 rounded-xl px-5 py-2.5 text-sm text-blue-300 font-medium hover:bg-slate-800 disabled:opacity-60 transition-colors"
            >
              Réessayer : afficher les communes — {def.nom}
            </button>
          ) : (
            <div className="bg-slate-900/90 border border-slate-700 rounded-xl px-4 py-2 text-xs text-slate-400 shadow">
              Limites communales non disponibles
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── France mini-inset (back button) ───────────────────────────────────────────

function FranceMiniInset({ onClick }: { onClick: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, {
      zoomControl: false, attributionControl: false,
      dragging: false, scrollWheelZoom: false, doubleClickZoom: false,
      touchZoom: false, boxZoom: false, keyboard: false,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(map);
    map.setView([46.5, 2.3], 4);
    return () => { map.remove(); };
  }, []);

  return (
    <div
      onClick={onClick}
      className="bg-slate-900 rounded-lg border-2 border-blue-500/60 shadow-lg shadow-black/30 cursor-pointer hover:border-blue-400 overflow-hidden transition-colors"
      title="Retour à la France métropolitaine"
    >
      <div className="flex items-center gap-1 px-2 py-0.5 bg-blue-950/60 border-b border-blue-900">
        <span className="text-[10px] text-blue-300 font-semibold">← France métropolitaine</span>
      </div>
      <div ref={containerRef} className="carte-sombre" style={{ width: 112, height: 72 }} />
    </div>
  );
}
