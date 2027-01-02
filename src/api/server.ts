import { ANNEES_PAR_DEFAUT, INITIAL_YEAR, type AnneesDisponibles } from "../constants";
import type {
  CommuneFinances, CommuneComparison, ComptesData, FiscaliteData,
  MarchesData, EnergieData, TerritoireData, FiscaliteProData,
  ElusData, HistoriqueElections, ImmobilierData, DvfEvolutionData,
  DvfTransactionsData, DvfMapData, EauData, CommuneSeo, DepartementData, ComparaisonDepartements, ReperesDepartement,
} from "../types";
import type { SearchResult } from "./client";

// En Docker, l'API est accessible directement sur le réseau interne.
// En dev local sans Docker, on passe par le proxy nginx (:80).
const BASE = process.env.API_INTERNAL_URL
  ? `${process.env.API_INTERNAL_URL}/api`
  : "http://api:8000/api";

const API_TOKEN = process.env.API_TOKEN ?? "";

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: API_TOKEN ? { Authorization: `Bearer ${API_TOKEN}` } : {},
    next: { revalidate: 3600 },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new ApiError(res.status, (err as { detail?: string }).detail || `Erreur ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const serverApi = {
  searchCommunes: (q: string, limit = 10) =>
    fetchJson<{ results: SearchResult[]; total: number }>(
      `/geo/search?q=${encodeURIComponent(q)}&limit=${limit}`
    ),

  getCommuneInfo: (codeInsee: string) =>
    fetchJson<{
      code_insee: string; nom: string; population?: number;
      departement_code?: string; departement_nom?: string;
      region_nom?: string; codes_postaux?: string[];
    }>(`/geo/commune/${codeInsee}`),

  getCommuneGeo: (codeInsee: string) =>
    fetchJson<{
      code_insee: string; nom: string; population?: number;
      departement_code?: string; departement_nom?: string; geometry?: unknown;
    }>(`/geo/commune/${codeInsee}?geometry=true`),

  // Index léger (sans géométries). Sans argument : toutes les communes.
  // `dept` : un département, avec lastmod réel (sitemaps).
  // `limit` : les N plus peuplées (France entière, ou du département).
  getCommunesIndex: (dept?: string, limit?: number) =>
    fetchJson<{
      total: number;
      communes: Array<{
        code_insee: string; nom: string; population: number | null;
        departement_code: string; departement_nom: string; region_nom: string;
        tranche_population: string | null; lastmod?: string | null;
      }>;
    }>(`/geo/communes/index?${new URLSearchParams({
      ...(dept ? { dept } : {}),
      ...(limit ? { limit: String(limit) } : {}),
    })}`),

  // Page département : agrégats, comparaisons France, classements, communes.
  getDepartement: (code: string) =>
    fetchJson<DepartementData>(`/geo/departement/${encodeURIComponent(code)}`),

  // Repères département + France pour la fiche commune (léger).
  getReperesDepartement: (code: string) =>
    fetchJson<ReperesDepartement>(`/geo/departement/${encodeURIComponent(code)}/reperes`),

  // Tous les départements sur une sélection d'indicateurs (onglet Comparaison).
  getCadreDepartement: (code: string, ressource: string) =>
    fetchJson<unknown>(`/cadre-de-vie/departement/${encodeURIComponent(code)}/${ressource}`),

  getDepartementsComparaison: () =>
    fetchJson<ComparaisonDepartements>(`/geo/departements/comparaison`),

  // Codes des départements ayant au moins une commune, triés (sitemaps).
  getDepartementCodes: async (): Promise<string[]> => {
    const { communes } = await serverApi.getCommunesIndex();
    return [...new Set(communes.map((c) => c.departement_code).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, "fr"));
  },

  // Résumé de l'onglet « Général » (chiffres clés + maillage interne).
  // `annee` optionnel : chaque source retombe sur sa dernière année <= annee.
  getCommuneSeo: (codeInsee: string, annee?: number) =>
    fetchJson<CommuneSeo>(`/geo/commune/${codeInsee}/seo${annee ? `?annee=${annee}` : ""}`),

  getCommunesByDept: (deptCode: string) =>
    fetchJson<GeoJSON.FeatureCollection>(`/geo/communes/departement/${deptCode}`),

  getCommuneFinances: (codeInsee: string, year = INITIAL_YEAR) =>
    fetchJson<CommuneFinances>(`/finances/commune/${codeInsee}?annee=${year}`),

  getCommuneComparison: (codeInsee: string, year = INITIAL_YEAR) =>
    fetchJson<CommuneComparison>(`/finances/commune/${codeInsee}/comparison?annee=${year}`),

  getCommuneScore: (codeInsee: string, year = INITIAL_YEAR) =>
    fetchJson<unknown>(`/finances/commune/${codeInsee}/score?annee=${year}`),

  getScoreHistorique: (codeInsee: string) =>
    fetchJson<any>(`/finances/commune/${codeInsee}/score/historique`),

  getComptes: (codeInsee: string, year = INITIAL_YEAR) =>
    fetchJson<ComptesData>(`/comptable/commune/${codeInsee}/comptes?annee=${year}`),

  getFiscalite: (codeInsee: string, year = INITIAL_YEAR) =>
    fetchJson<FiscaliteData>(`/comptable/commune/${codeInsee}/fiscalite?annee=${year}`),

  getMarches: (codeInsee: string, year = INITIAL_YEAR, page = 1, limit = 50) =>
    fetchJson<MarchesData>(`/marches/commune/${codeInsee}?annee=${year}&page=${page}&limit=${limit}`),

  getEnergie: (codeInsee: string, year = INITIAL_YEAR) =>
    fetchJson<EnergieData>(`/energie/commune/${codeInsee}?annee=${year}`),

  getTerritoire: (codeInsee: string) =>
    fetchJson<TerritoireData>(`/territoire/commune/${codeInsee}`),

  getFiscalitePro: (codeInsee: string, year = INITIAL_YEAR) =>
    fetchJson<FiscaliteProData>(`/fiscalite-pro/commune/${codeInsee}?annee=${year}`),

  getElus: (codeInsee: string) =>
    fetchJson<ElusData>(`/elus/commune/${codeInsee}`),

  getHistoriqueElections: (codeInsee: string) =>
    fetchJson<HistoriqueElections>(`/elus/commune/${codeInsee}/historique`),

  getImmobilier: (codeInsee: string, year = INITIAL_YEAR) =>
    fetchJson<ImmobilierData>(`/immobilier/commune/${codeInsee}?annee=${year}`),

  getDvfEvolution: (codeInsee: string) =>
    fetchJson<DvfEvolutionData>(`/immobilier/commune/${codeInsee}/dvf/evolution`),

  getDvfTransactions: (codeInsee: string, year: number, page = 1, pageSize = 25, sortBy = "date", sortDir = "desc") =>
    fetchJson<DvfTransactionsData>(`/immobilier/commune/${codeInsee}/dvf/transactions?annee=${year}&page=${page}&page_size=${pageSize}&sort_by=${sortBy}&sort_dir=${sortDir}`),

  getDvfMap: (codeInsee: string) =>
    fetchJson<DvfMapData>(`/immobilier/commune/${codeInsee}/dvf/map`),

  getDvfPoints: (codeInsee: string) =>
    fetchJson<any>(`/immobilier/commune/${codeInsee}/dvf/points`),

  getDvfTransactionDetail: (idMutation: string) =>
    fetchJson<any>(`/immobilier/transaction/${idMutation}`),

  getEau: (codeInsee: string) =>
    fetchJson<EauData>(`/eau/commune/${codeInsee}`),
  getEauMensuel: (codeInsee: string) =>
    fetchJson<any>(`/eau/commune/${codeInsee}/mensuel`),

  getAvailableYears: () =>
    fetchJson<AnneesDisponibles>(`/finances/available-years`)
      .catch(() => (ANNEES_PAR_DEFAUT)),

  getNationalHub: () =>
    fetchJson<any>(`/national/hub`),

  getNationalHubAnniversaires: () =>
    fetchJson<any>(`/national/hub/anniversaires`),

  getNationalHubEvolutionFinances: () =>
    fetchJson<any>(`/national/hub/evolution-finances`),

  getNationalHubNotesDistribution: () =>
    fetchJson<any>(`/national/hub/notes-distribution`),

  getNationalPolitiqueResume: () =>
    fetchJson<any>(`/national/politique/resume`),

  getNationalPolitiqueStatsFamille: () =>
    fetchJson<any>(`/national/politique/stats-famille`),

  getNationalPolitiqueEvolution: () =>
    fetchJson<any>(`/national/politique/evolution`),

  getNationalPolitiqueFun: () =>
    fetchJson<any>(`/national/politique/fun`),

  getNationalPolitiqueRecords: () =>
    fetchJson<any>(`/national/politique/records`),

  getNationalPolitiqueElus: () =>
    fetchJson<any>(`/national/politique/elus`),

  getNationalCartesIndicators: () =>
    fetchJson<any>(`/national/cartes/indicators`),

  getNationalCartes: (indicator: string, annee?: number) =>
    fetchJson<any>(`/national/cartes?indicator=${indicator}${annee ? `&annee=${annee}` : ""}`),

  getNationalGraphiques: (bloc: string) =>
    fetchJson<any>(`/national/graphiques/${bloc}`),

  getNationalFun: () =>
    fetchJson<any>(`/national/fun`),

  // ── INSEE — Population / Social / Services / Économie ─────────────────────
  getPopulation: (codeInsee: string) =>
    fetchJson<any>(`/demographie/commune/${codeInsee}/population`),

  getDemographie: (codeInsee: string, annee?: number) =>
    fetchJson<any>(`/demographie/commune/${codeInsee}/demographie${annee ? `?annee=${annee}` : ""}`),

  getRevenus: (codeInsee: string) =>
    fetchJson<any>(`/demographie/commune/${codeInsee}/revenus`),

  getEmploiSocial: (codeInsee: string, annee?: number) =>
    fetchJson<any>(`/demographie/commune/${codeInsee}/emploi-social${annee ? `?annee=${annee}` : ""}`),

  getLogement: (codeInsee: string, annee?: number) =>
    fetchJson<any>(`/demographie/commune/${codeInsee}/logement${annee ? `?annee=${annee}` : ""}`),

  // ── Cadre de vie : familles, logement, déménagements, soins, délinquance, risques ──
  getComplement: (codeInsee: string, theme: string) =>
    fetchJson<any>(`/complements/commune/${codeInsee}/${encodeURIComponent(theme)}`),
  getCadreDeVie: (codeInsee: string, ressource: "menages" | "logement-detail" | "demenagements" | "acces-soins" | "delinquance" | "risques") =>
    fetchJson<any>(`/cadre-de-vie/commune/${codeInsee}/${ressource}`),

  getEquipements: (codeInsee: string, annee?: number) =>
    fetchJson<any>(`/demographie/commune/${codeInsee}/equipements${annee ? `?annee=${annee}` : ""}`),

  getEtablissementsSirene: (codeInsee: string, annee?: number) =>
    fetchJson<any>(`/demographie/commune/${codeInsee}/etablissements${annee ? `?annee=${annee}` : ""}`),

  getTourisme: (codeInsee: string) =>
    fetchJson<any>(`/demographie/commune/${codeInsee}/tourisme`),

  getSocialSummary: (codeInsee: string) =>
    fetchJson<any>(`/demographie/commune/${codeInsee}/social/summary`),
};
