import { NextRequest, NextResponse } from "next/server";
import { serverApi } from "@/src/api/server";
import {
  transformFinances, transformComparison, transformEau, transformEauMensuel,
  transformFiscalite, transformFiscalitePro, transformEnergie,
  transformTerritoire, transformHistorique, transformImmobilier,
  transformDvfEvolution, transformDvfTransactions,
  transformElus, transformMarches,
} from "./transforms";
import { buildFinancesTab } from "./financesTab";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ codeInsee: string }> }
) {
  const { codeInsee } = await params;
  const tab           = req.nextUrl.searchParams.get("tab") ?? "finances";
  const year          = Number(req.nextUrl.searchParams.get("year") ?? 2023);
  const yearFiscPro   = Number(req.nextUrl.searchParams.get("yearFiscPro") ?? year);
  const page          = Number(req.nextUrl.searchParams.get("page") ?? 1);
  const marchesPage   = Number(req.nextUrl.searchParams.get("marchesPage") ?? 1);
  const marchesLimit  = Number(req.nextUrl.searchParams.get("marchesLimit") ?? 50);
  const txPageSize    = Number(req.nextUrl.searchParams.get("txPageSize") ?? 25);
  const txSortBy      = req.nextUrl.searchParams.get("txSortBy") ?? "date";
  const txSortDir     = req.nextUrl.searchParams.get("txSortDir") ?? "desc";

  try {
    let data: unknown;
    switch (tab) {
      case "general":
        // Contenu de l'onglet « Général » pour l'année demandée (cartes, FAQ).
        data = await serverApi.getCommuneSeo(codeInsee, year);
        break;
      case "finances":
        // Même composition que le rendu serveur de la page commune.
        data = await buildFinancesTab(codeInsee, year);
        break;
      case "comptes":
        data = await serverApi.getComptes(codeInsee, year);
        break;
      case "fiscalite": {
        const [rawFisc, rawFiscPro, geo] = await Promise.allSettled([
          serverApi.getFiscalite(codeInsee, year),
          serverApi.getFiscalitePro(codeInsee, year),
          serverApi.getCommuneGeo(codeInsee),
        ]);
        data = {
          fiscalite:    transformFiscalite(
            rawFisc.status    === "fulfilled" ? rawFisc.value    : null,
            geo.status        === "fulfilled" ? geo.value        : null,
          ),
          fiscalitePro: transformFiscalitePro(rawFiscPro.status === "fulfilled" ? rawFiscPro.value : null),
        };
        break;
      }
      case "panel": {
        const { latest: panelYear } = await serverApi.getAvailableYears();
        const [rawFin, rawScoreHisto, rawImmo, rawGeo, rawElus] = await Promise.allSettled([
          serverApi.getCommuneFinances(codeInsee, panelYear),
          serverApi.getScoreHistorique(codeInsee),
          serverApi.getImmobilier(codeInsee, year),
          serverApi.getCommuneGeo(codeInsee),
          serverApi.getElus(codeInsee),
        ]);
        const histo = rawScoreHisto.status === "fulfilled" ? rawScoreHisto.value?.historique : null;
        const latestScore = Array.isArray(histo) && histo.length > 0 ? histo[histo.length - 1] : null;
        data = {
          finances:   transformFinances(
            rawFin.status  === "fulfilled" ? rawFin.value  : null,
            rawGeo.status  === "fulfilled" ? rawGeo.value  : null,
          ),
          score:      latestScore,
          immobilier: transformImmobilier(rawImmo.status === "fulfilled" ? rawImmo.value : null),
          maire:      rawElus.status  === "fulfilled" ? rawElus.value.maire : null,
        };
        break;
      }
      case "economie": {
        const [rawMarches, rawFiscPro] = await Promise.allSettled([
          serverApi.getMarches(codeInsee, year, marchesPage, marchesLimit),
          serverApi.getFiscalitePro(codeInsee, yearFiscPro),
        ]);
        data = {
          marches:      rawMarches.status === "fulfilled" ? transformMarches(rawMarches.value) : null,
          fiscalitePro: rawFiscPro.status === "fulfilled" ? transformFiscalitePro(rawFiscPro.value) : null,
        };
        break;
      }
      case "marches":
        data = await serverApi.getMarches(codeInsee, year).then(transformMarches);
        break;
      case "energie":
        data = await serverApi.getEnergie(codeInsee).then(transformEnergie);
        break;
      case "territoire":
        data = await serverApi.getTerritoire(codeInsee).then(transformTerritoire);
        break;
      case "elus": {
        const [rawElus, rawHisto] = await Promise.allSettled([
          serverApi.getElus(codeInsee),
          serverApi.getHistoriqueElections(codeInsee),
        ]);
        data = {
          elus:      transformElus(rawElus.status === "fulfilled" ? rawElus.value : null),
          historique: transformHistorique(rawHisto.status === "fulfilled" ? rawHisto.value : null),
        };
        break;
      }
      case "immobilier": {
        const [rawImmo, rawEvo, rawTx, rawPoints] = await Promise.allSettled([
          serverApi.getImmobilier(codeInsee, year),
          serverApi.getDvfEvolution(codeInsee),
          serverApi.getDvfTransactions(codeInsee, year, page, txPageSize, txSortBy, txSortDir),
          serverApi.getDvfPoints(codeInsee),
        ]);
        data = {
          immobilier:      transformImmobilier(rawImmo.status === "fulfilled" ? rawImmo.value : null),
          dvfEvolution:    transformDvfEvolution(rawEvo.status === "fulfilled" ? rawEvo.value : null),
          dvfTransactions: transformDvfTransactions(rawTx.status === "fulfilled" ? rawTx.value : null, year),
          dvfPoints:       rawPoints.status === "fulfilled" ? rawPoints.value : null,
        };
        break;
      }
      case "eau": {
        const [rawEau, rawEauM] = await Promise.allSettled([
          serverApi.getEau(codeInsee),
          serverApi.getEauMensuel(codeInsee),
        ]);
        data = {
          eau:        rawEau.status        === "fulfilled" ? transformEau(rawEau.value)               : null,
          eauMensuel: rawEauM.status       === "fulfilled" ? transformEauMensuel(rawEauM.value)        : null,
        };
        break;
      }
      case "demographie": {
        const [pop, demo, rev, emp, log, men, logd, dem] = await Promise.allSettled([
          serverApi.getPopulation(codeInsee),
          serverApi.getDemographie(codeInsee, year),
          serverApi.getRevenus(codeInsee),
          serverApi.getEmploiSocial(codeInsee, year),
          serverApi.getLogement(codeInsee, year),
          serverApi.getCadreDeVie(codeInsee, "menages"),
          serverApi.getCadreDeVie(codeInsee, "logement-detail"),
          serverApi.getCadreDeVie(codeInsee, "demenagements"),
        ]);
        data = {
          population:  pop.status  === "fulfilled" ? pop.value  : null,
          demographie: demo.status === "fulfilled" ? demo.value : null,
          revenus:     rev.status  === "fulfilled" ? rev.value  : null,
          emploi:      emp.status  === "fulfilled" ? emp.value  : null,
          logement:    log.status  === "fulfilled" ? log.value  : null,
          menages:        men.status  === "fulfilled" ? men.value  : null,
          logementDetail: logd.status === "fulfilled" ? logd.value : null,
          demenagements:  dem.status  === "fulfilled" ? dem.value  : null,
        };
        break;
      }
      case "services": {
        const [equip, tourisme, soins] = await Promise.allSettled([
          serverApi.getEquipements(codeInsee, year),
          serverApi.getTourisme(codeInsee),
          serverApi.getCadreDeVie(codeInsee, "acces-soins"),
        ]);
        data = {
          equip:    equip.status   === "fulfilled" ? equip.value   : null,
          tourisme: tourisme.status === "fulfilled" ? tourisme.value : null,
          soins:    soins.status    === "fulfilled" ? soins.value    : null,
        };
        break;
      }
      case "securite": {
        const [del, ris] = await Promise.allSettled([
          serverApi.getCadreDeVie(codeInsee, "delinquance"),
          serverApi.getCadreDeVie(codeInsee, "risques"),
        ]);
        data = {
          delinquance: del.status === "fulfilled" ? del.value : null,
          risques:     ris.status === "fulfilled" ? ris.value : null,
        };
        break;
      }
      case "complement":
        data = await serverApi.getComplement(codeInsee, req.nextUrl.searchParams.get("theme") ?? "");
        break;
      case "insee_economie": {
        const [etab, emp] = await Promise.allSettled([
          serverApi.getEtablissementsSirene(codeInsee, year),
          serverApi.getEmploiSocial(codeInsee, year),
        ]);
        data = {
          etablissements: etab.status === "fulfilled" ? etab.value : null,
          emploi:         emp.status  === "fulfilled" ? emp.value  : null,
        };
        break;
      }
      default:
        return NextResponse.json({ error: "tab inconnu" }, { status: 400 });
    }
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json({ error: "Service temporairement indisponible" }, { status: 502 });
  }
}
