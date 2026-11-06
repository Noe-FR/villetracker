/**
 * Nuances politiques des listes aux municipales (codes du ministère de
 * l'Intérieur, 2008 à 2026) → libellé et bloc. Les petites communes sans
 * listes déposées sous une étiquette sont « non classées ».
 */

export type Bloc = "extreme_gauche" | "gauche" | "ecologistes" | "centre" | "droite" | "extreme_droite" | "divers" | "non_classe";

export const BLOCS: Record<Bloc, { label: string; couleur: string }> = {
  extreme_gauche: { label: "Extrême gauche", couleur: "#991b1b" },
  gauche: { label: "Gauche", couleur: "#ef4444" },
  ecologistes: { label: "Écologistes", couleur: "#22c55e" },
  centre: { label: "Centre", couleur: "#f59e0b" },
  droite: { label: "Droite", couleur: "#3b82f6" },
  extreme_droite: { label: "Extrême droite", couleur: "#1e3a8a" },
  divers: { label: "Divers", couleur: "#a855f7" },
  non_classe: { label: "Sans étiquette / non classé", couleur: "#475569" },
};

const NUANCES: Record<string, { label: string; bloc: Bloc }> = {
  LEXG: { label: "Extrême gauche", bloc: "extreme_gauche" },
  LCOM: { label: "Parti communiste", bloc: "gauche" },
  LFG: { label: "Front de gauche", bloc: "gauche" },
  LPG: { label: "Parti de gauche", bloc: "gauche" },
  LFI: { label: "La France insoumise", bloc: "gauche" },
  LSOC: { label: "Parti socialiste", bloc: "gauche" },
  LRDG: { label: "Radicaux de gauche", bloc: "gauche" },
  LUG: { label: "Union de la gauche", bloc: "gauche" },
  LDVG: { label: "Divers gauche", bloc: "gauche" },
  LVEC: { label: "Europe Écologie – Les Verts", bloc: "ecologistes" },
  LECO: { label: "Écologistes", bloc: "ecologistes" },
  LREM: { label: "La République en marche", bloc: "centre" },
  LREN: { label: "Renaissance", bloc: "centre" },
  LMAJ: { label: "Majorité présidentielle", bloc: "centre" },
  LMDM: { label: "MoDem", bloc: "centre" },
  LCMD: { label: "MoDem", bloc: "centre" },
  LMC: { label: "Centre (MoDem)", bloc: "centre" },
  LUC: { label: "Union du centre", bloc: "centre" },
  LUDI: { label: "UDI", bloc: "centre" },
  LDVC: { label: "Divers centre", bloc: "centre" },
  LHOR: { label: "Horizons", bloc: "centre" },
  LUMP: { label: "UMP", bloc: "droite" },
  LLR: { label: "Les Républicains", bloc: "droite" },
  LUD: { label: "Union de la droite", bloc: "droite" },
  LUDR: { label: "Union de la droite et du centre", bloc: "droite" },
  LDVD: { label: "Divers droite", bloc: "droite" },
  LDLF: { label: "Debout la France", bloc: "droite" },
  LDSV: { label: "Droite souverainiste", bloc: "droite" },
  LFN: { label: "Front national", bloc: "extreme_droite" },
  LRN: { label: "Rassemblement national", bloc: "extreme_droite" },
  LREC: { label: "Reconquête", bloc: "extreme_droite" },
  LUXD: { label: "Union de l'extrême droite", bloc: "extreme_droite" },
  LEXD: { label: "Extrême droite", bloc: "extreme_droite" },
  LDIV: { label: "Divers", bloc: "divers" },
  LREG: { label: "Régionalistes", bloc: "divers" },
  LAUT: { label: "Autres", bloc: "divers" },
  LGJ: { label: "Gilets jaunes", bloc: "divers" },
  INCO: { label: "Non classé", bloc: "non_classe" },
  NC: { label: "Non classé", bloc: "non_classe" },
  LNC: { label: "Non classé", bloc: "non_classe" },
};

export function nuance(code: string): { label: string; bloc: Bloc } {
  return NUANCES[code] ?? { label: code, bloc: "divers" };
}
