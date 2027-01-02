'use client';
import { useEffect, useRef } from "react";
import { MapContainer, TileLayer, ZoomControl, useMap } from "react-leaflet";
import L from "leaflet";
import { api } from "../../api/client";
import "leaflet/dist/leaflet.css";

// Static GeoJSON — departements simplified, public domain
const DEPT_GEOJSON_URL =
  "https://raw.githubusercontent.com/gregoiredavid/france-geojson/master/departements-version-simplifiee.geojson";

export interface CommuneMapInfo {
  code: string;
  nom: string;
  population?: number;
  departement_code?: string;
  departement_nom?: string;
  region_nom?: string;
  rural?: boolean;
  montagne?: boolean;
  touristique?: boolean;
}

export interface DeptActif {
  code: string;
  nom: string;
}

interface Props {
  selectedCode: string | null;
  onSelectCommune: (info: CommuneMapInfo) => void;
  /** Marges (px) laissées libres par le cadrage sur la France : encart, vignettes… */
  paddingTopLeft?: [number, number];
  paddingBottomRight?: [number, number];
  /** Département zoomé (null au retour à la vue France) */
  onActiveDeptChange?: (d: DeptActif | null) => void;
  /** Incrémenté par le parent pour revenir à la vue France */
  resetKey?: number;
}

// France métropolitaine (cadrage) et zone de navigation, plus large pour
// laisser la place à l'encart d'accueil à gauche de la carte.
const METROPOLE = L.latLngBounds([41.3, -5.2], [51.1, 9.6]);
const NAVIGATION = L.latLngBounds([36, -22], [55, 22]);
const COMMUNE_ZOOM = 9;
// Paris est à la fois un département et une commune : un seul clic suffit
const PARIS = { dept: "75", info: { code: "75056", nom: "Paris" } };
const VOL = { duration: 0.9, easeLinearity: 0.2 };
const canvasRenderer = L.canvas({ padding: 0.5, tolerance: 3 });

export function communeStyle(code: string, sel: string | null): L.PathOptions {
  const s = code === sel;
  return {
    fillColor: s ? "#60a5fa" : "#3b82f6",
    fillOpacity: s ? 0.6 : 0.16,
    color: s ? "#bfdbfe" : "#60a5fa",
    weight: s ? 2.5 : 0.7,
    opacity: s ? 1 : 0.7,
  };
}

// Départements : contours fins sur fond sombre ; le département actif est
// mis en avant, les autres atténués.
function deptStyle(code: string, actif: string | null): L.PathOptions {
  if (!actif) return { fillColor: "#3b82f6", fillOpacity: 0.07, color: "#60a5fa", weight: 1, opacity: 0.8 };
  return code === actif
    ? { fillColor: "#3b82f6", fillOpacity: 0, color: "#bfdbfe", weight: 2.5, opacity: 1 }
    : { fillColor: "#020617", fillOpacity: 0.35, color: "#60a5fa", weight: 0.8, opacity: 0.25 };
}

function MapLayers({
  selectedCode, onSelectCommune, paddingTopLeft = [20, 20], paddingBottomRight = [20, 20],
  onActiveDeptChange, resetKey = 0,
}: Props) {
  const map = useMap();

  const onSelectRef     = useRef(onSelectCommune);
  const onActiveRef     = useRef(onActiveDeptChange);
  const selectedRef     = useRef(selectedCode);
  const deptLayerRef    = useRef<L.GeoJSON | null>(null);
  const communeLayerRef = useRef<L.GeoJSON | null>(null);
  const activeDeptRef   = useRef<string | null>(null);
  const loadCommunesRef = useRef<(code: string) => void>(() => {});
  const paddingRef      = useRef({ paddingTopLeft, paddingBottomRight });

  useEffect(() => { onSelectRef.current = onSelectCommune; }, [onSelectCommune]);
  useEffect(() => { onActiveRef.current = onActiveDeptChange; }, [onActiveDeptChange]);
  useEffect(() => { paddingRef.current = { paddingTopLeft, paddingBottomRight }; }, [paddingTopLeft, paddingBottomRight]);

  const restylerDepts = () =>
    deptLayerRef.current?.setStyle((f) => deptStyle(f?.properties?.code ?? "", activeDeptRef.current));

  // Cadrage initial sur la métropole, en tenant compte des marges
  useEffect(() => {
    map.fitBounds(METROPOLE, { ...paddingRef.current, animate: false });
  }, [map]);

  // Retour à la vue France (bouton du parent)
  useEffect(() => {
    if (!resetKey) return;
    if (communeLayerRef.current && map.hasLayer(communeLayerRef.current)) map.removeLayer(communeLayerRef.current);
    communeLayerRef.current = null;
    activeDeptRef.current = null;
    restylerDepts();
    onActiveRef.current?.(null);
    map.flyToBounds(METROPOLE, { ...paddingRef.current, ...VOL });
   
  }, [resetKey, map]);

  useEffect(() => {
    selectedRef.current = selectedCode;
    communeLayerRef.current?.setStyle(
      (f) => communeStyle(f?.properties?.code_insee ?? "", selectedCode)
    );
  }, [selectedCode]);

  useEffect(() => {
    loadCommunesRef.current = (deptCode: string) => {
      if (activeDeptRef.current === deptCode) return;

      if (communeLayerRef.current) {
        if (map.hasLayer(communeLayerRef.current)) map.removeLayer(communeLayerRef.current);
        communeLayerRef.current = null;
      }
      activeDeptRef.current = deptCode;
      restylerDepts();
      let nomDept = deptCode;
      deptLayerRef.current?.eachLayer((l) => {
        const p = (l as L.Path & { feature?: GeoJSON.Feature }).feature?.properties;
        if (p?.code === deptCode) nomDept = p.nom ?? deptCode;
      });
      onActiveRef.current?.({ code: deptCode, nom: nomDept });

      api.getCommunesByDept(deptCode).then((data) => {
        if (activeDeptRef.current !== deptCode) return;

        const layer = L.geoJSON(data as GeoJSON.GeoJsonObject, {
          // @ts-ignore
          renderer: canvasRenderer,
          style: (f) => communeStyle(f?.properties?.code_insee ?? "", selectedRef.current),
          onEachFeature(feature, fl) {
            const p = feature.properties ?? {};
            const code: string = p.code_insee ?? "";
            const nom: string  = p.nom ?? "";
            const pop: number | undefined = p.population;

            (fl as L.Path).on({
              mouseover(e) {
                if (code !== selectedRef.current)
                  (e.target as L.Path).setStyle({ fillOpacity: 0.42, fillColor: "#60a5fa", weight: 1.5, opacity: 1 });
              },
              mouseout(e) {
                (e.target as L.Path).setStyle(communeStyle(code, selectedRef.current));
              },
              click() {
                onSelectRef.current({
                  code,
                  nom,
                  population:       pop,
                  departement_code: p.departement_code,
                  departement_nom:  p.departement_nom,
                  region_nom:       p.region_nom,
                  rural:            p.rural,
                  montagne:         p.montagne,
                  touristique:      p.touristique,
                });
              },
            });

            fl.bindTooltip(
              `<b>${nom}</b>${pop ? `<br/><span style="color:#94a3b8;font-size:11px">${new Intl.NumberFormat("fr-FR").format(pop)} hab.</span>` : ""}`,
              { sticky: true, className: "map-tooltip", direction: "auto" }
            );
          },
        });

        communeLayerRef.current = layer;
        // Ajoutée tout de suite si le zoom est atteint, sinon par le
        // gestionnaire « zoomend » à la fin du vol en cours.
        if (map.getZoom() >= COMMUNE_ZOOM - 0.01) layer.addTo(map);
      }).catch(() => {
        // Communes indisponibles (département absent de la base, API en
        // panne) : on sort proprement du mode « département actif », sinon
        // les survols restaient figés en surbrillance.
        if (activeDeptRef.current !== deptCode) return;
        activeDeptRef.current = null;
        restylerDepts();
        onActiveRef.current?.(null);
      });
    };
   
  }, [map]);

  useEffect(() => {
    const handleMove = () => {
      const z = map.getZoom();
      if (z < COMMUNE_ZOOM - 0.01) {
        if (communeLayerRef.current || activeDeptRef.current) {
          if (communeLayerRef.current && map.hasLayer(communeLayerRef.current)) map.removeLayer(communeLayerRef.current);
          communeLayerRef.current = null;
          activeDeptRef.current = null;
          restylerDepts();
          onActiveRef.current?.(null);
        }
      } else {
        if (communeLayerRef.current && !map.hasLayer(communeLayerRef.current))
          communeLayerRef.current.addTo(map);
      }
    };
    map.on("zoomend", handleMove);
    return () => { map.off("zoomend", handleMove); };
   
  }, [map]);

  // Departments layer from static CDN
  useEffect(() => {
    let cancelled = false;
    let parisLayer: L.Path | null = null;

    fetch(DEPT_GEOJSON_URL)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;

        const layer = L.geoJSON(data as GeoJSON.GeoJsonObject, {
          // @ts-ignore
          renderer: canvasRenderer,
          style: (f) => deptStyle(f?.properties?.code ?? "", activeDeptRef.current),
          onEachFeature(feature, fl) {
            const code: string = feature.properties?.code ?? "";
            if (code === PARIS.dept) parisLayer = fl as L.Path;
            const nom: string  = feature.properties?.nom ?? "";

            (fl as L.Path).on({
              mouseover(e) {
                if (!activeDeptRef.current) {
                  (e.target as L.Path).setStyle({ fillOpacity: 0.28, weight: 2, color: "#93c5fd", opacity: 1 });
                  (e.target as L.Path).bringToFront();
                  // Paris, minuscule à cette échelle, reste au-dessus de ses
                  // voisins : sinon leur contour capte le clic.
                  parisLayer?.bringToFront();
                }
              },
              mouseout(e) {
                if (!activeDeptRef.current) (e.target as L.Path).setStyle(deptStyle(code, null));
              },
              click(e) {
                if (code === PARIS.dept) { onSelectRef.current(PARIS.info); return; }
                loadCommunesRef.current(code);
                try {
                  // Vol vers le département, au moins jusqu'au zoom où les communes
                  // s'affichent (sinon la fin du vol annulerait la sélection).
                  const bounds = (e.target as L.Polygon).getBounds();
                  // L'encart d'accueil s'efface pendant l'exploration : seule la
                  // marge de droite (vignettes) reste occupée.
                  const droite = paddingRef.current.paddingBottomRight[0];
                  const pad = L.point(droite + 60, 80);
                  const zoom = Math.min(11, Math.max(COMMUNE_ZOOM, map.getBoundsZoom(bounds, false, pad)));
                  const centre = map.unproject(map.project(bounds.getCenter(), zoom).add([droite / 2, 0]), zoom);
                  map.flyTo(centre, zoom, VOL);
                } catch { /* empty */ }
              },
            });

            fl.bindTooltip(
              `<b>${nom}</b> <span style="color:#94a3b8;font-size:11px">(${code})</span>`,
              { sticky: true, className: "map-tooltip", direction: "auto" }
            );
          },
        });

        layer.addTo(map);
        parisLayer?.bringToFront();
        deptLayerRef.current = layer;
      })
      .catch(console.error);

    return () => {
      cancelled = true;
      if (deptLayerRef.current) map.removeLayer(deptLayerRef.current);
      if (communeLayerRef.current) {
        if (map.hasLayer(communeLayerRef.current)) map.removeLayer(communeLayerRef.current);
        communeLayerRef.current = null;
      }
    };
  }, [map]);

  // Zoom to selected commune (e.g. from search)
  useEffect(() => {
    if (!selectedCode) return;
    // Réponse arrivée après un retour à la France entière ou un autre choix :
    // l'ignorer, sinon la carte repartait vers l'ancienne commune.
    let annule = false;

    api.getCommuneGeo(selectedCode).then((geo) => {
      if (annule) return;
      if (geo.geometry) {
        const bounds = L.geoJSON({ type: "Feature", geometry: geo.geometry as GeoJSON.Geometry, properties: {} } as GeoJSON.Feature).getBounds();
        if (bounds.isValid()) map.flyToBounds(bounds, { padding: [60, 60], ...VOL });
      }
      if (geo.departement_code) loadCommunesRef.current(geo.departement_code);
    }).catch(console.error);
    return () => { annule = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCode]);

  return null;
}

export function FranceMap(props: Props) {
  return (
    <MapContainer
      center={[46.5, 2.3]}
      zoom={6}
      minZoom={4.5}
      maxZoom={16}
      zoomSnap={0.25}
      maxBounds={NAVIGATION}
      maxBoundsViscosity={1.0}
      zoomControl={false}
      className="h-full w-full carte-sombre"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributeurs'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <ZoomControl position="bottomright" />
      <MapLayers {...props} />
    </MapContainer>
  );
}
