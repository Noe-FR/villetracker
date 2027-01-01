import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import {
  ArrowLeft, Building, Database, ExternalLink, FileCode2, Mail, Scale, Server, ShieldCheck, UserRound,
} from "lucide-react";
import { Footer } from "../components/Footer";

/**
 * Mentions légales. Composant serveur (aucune interaction) : même thème sombre
 * que les pages commune et département, sommaire collant sur grand écran.
 */

const SECTIONS = [
  { id: "editeur", titre: "Éditeur du site", icon: UserRound },
  { id: "hebergeur", titre: "Hébergeur", icon: Server },
  { id: "propriete", titre: "Propriété intellectuelle", icon: FileCode2 },
  { id: "sources", titre: "Sources des données", icon: Database },
  { id: "donnees", titre: "Données personnelles", icon: ShieldCheck },
  { id: "services-tiers", titre: "Services tiers", icon: ExternalLink },
  { id: "responsabilite", titre: "Limitation de responsabilité", icon: Scale },
];

const SOURCES: Array<{ producteur: string; donnees: string; url: string }> = [
  { producteur: "OFGL / DGCL", donnees: "Comptes et budgets des communes", url: "https://data.ofgl.fr" },
  { producteur: "DGFiP", donnees: "Fiscalité locale, ventes immobilières (DVF)", url: "https://www.data.gouv.fr/fr/organizations/direction-generale-des-finances-publiques/" },
  { producteur: "INSEE", donnees: "Recensement (familles, logements, diplômes, déménagements), revenus (Filosofi), entreprises (SIRENE), équipements (BPE)", url: "https://www.insee.fr" },
  { producteur: "Ministère de l'Intérieur", donnees: "Résultats électoraux, répertoire national des élus", url: "https://www.data.gouv.fr/fr/organizations/ministere-de-l-interieur-et-des-outre-mer/" },
  { producteur: "Ministère de l'Intérieur (SSMSI)", donnees: "Délinquance enregistrée par la police et la gendarmerie", url: "https://www.interieur.gouv.fr/Interstats" },
  { producteur: "DREES", donnees: "Accès aux soins (accessibilité potentielle localisée)", url: "https://drees.solidarites-sante.gouv.fr" },
  { producteur: "Géorisques (BRGM, ministère de la Transition écologique)", donnees: "Risques naturels et technologiques, catastrophes naturelles", url: "https://www.georisques.gouv.fr" },
  { producteur: "Ecolab / ClimaScore", donnees: "Potentiel radon, exposition des bâtiments aux sols argileux", url: "https://www.data.gouv.fr" },
  { producteur: "Ministère de la Santé (ARS)", donnees: "Contrôle sanitaire de l'eau potable (Hub'Eau)", url: "https://hubeau.eaufrance.fr" },
  { producteur: "ADEME / Ecolab", donnees: "Émissions de gaz à effet de serre", url: "https://www.ademe.fr" },
  { producteur: "Agence ORE (Enedis, GRDF)", donnees: "Consommation d'énergie", url: "https://www.agenceore.fr" },
  { producteur: "Cerema", donnees: "Données foncières et immobilières", url: "https://www.cerema.fr" },
  { producteur: "DINUM / geo.api.gouv.fr", donnees: "Découpage administratif, contours des communes", url: "https://geo.api.gouv.fr" },
];

const lien = "text-blue-400 hover:text-blue-300 underline-offset-2 hover:underline";

function Section({ id, titre, icon: Icon, children }: { id: string; titre: string; icon: React.ElementType; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 bg-slate-900 border border-slate-800 rounded-2xl p-6">
      <h2 className="flex items-center gap-3 text-lg font-bold text-white mb-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400">
          <Icon size={16} />
        </span>
        {titre}
      </h2>
      <div className="space-y-3 text-sm leading-relaxed text-slate-300">{children}</div>
    </section>
  );
}

function Fiche({ lignes }: { lignes: Array<[string, ReactNode]> }) {
  return (
    <dl className="divide-y divide-slate-800/70 rounded-xl border border-slate-800 bg-slate-950/40">
      {lignes.map(([k, v]) => (
        <div key={k} className="grid grid-cols-1 sm:grid-cols-[11rem_1fr] gap-x-4 gap-y-0.5 px-4 py-2.5">
          <dt className="text-xs text-slate-500">{k}</dt>
          <dd className="text-sm text-slate-200">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function MentionsLegales() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* En-tête */}
      <header className="sticky top-0 z-50 bg-slate-900/95 backdrop-blur border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <Image src="/square_blue.png" alt="" width={36} height={36} className="rounded-lg shrink-0" />
            <span className="text-white font-bold">VilleTracker</span>
          </Link>
          <Link href="/" className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors">
            <ArrowLeft size={15} />
            Retour à la carte
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-10">
        {/* Titre */}
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-400">Informations légales</p>
          <h1 className="mt-1 text-3xl font-extrabold text-white">Mentions légales</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Qui édite VilleTracker, où il est hébergé, d&apos;où viennent les données et comment sont traitées
            les rares informations techniques collectées.
          </p>
        </div>

        {/* En bref */}
        <div className="mb-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { icon: UserRound, titre: "Éditeur", texte: "Noé FRAISSE, particulier" },
            { icon: Building, titre: "Hébergement", texte: "OVH SAS, Roubaix (France)" },
            { icon: ShieldCheck, titre: "Vie privée", texte: "Aucun cookie de traçage, statistiques anonymes" },
          ].map(({ icon: Icon, titre, texte }) => (
            <div key={titre} className="flex gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-400">
                <Icon size={17} />
              </span>
              <span>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">{titre}</span>
                <span className="block text-sm text-slate-200">{texte}</span>
              </span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[14rem_1fr] gap-8">
          {/* Sommaire */}
          <nav aria-label="Sommaire" className="hidden lg:block">
            <div className="sticky top-24">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Sommaire</p>
              <ol className="space-y-0.5">
                {SECTIONS.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-slate-400 hover:bg-slate-900 hover:text-white transition-colors">
                      <span className="w-4 text-right text-xs text-slate-600 tabular-nums">{i + 1}</span>
                      {s.titre}
                    </a>
                  </li>
                ))}
              </ol>
              <a href="mailto:contact@villetracker.fr" className="mt-5 flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2.5 text-sm text-slate-300 hover:border-blue-500/40 hover:text-white transition-colors">
                <Mail size={14} className="text-blue-400" />
                Nous contacter
              </a>
            </div>
          </nav>

          <div className="space-y-5 min-w-0">
            <Section {...SECTIONS[0]}>
              <p>Le site <strong className="text-white">VilleTracker</strong> est édité par :</p>
              <Fiche lignes={[
                ["Nom", "Noé FRAISSE"],
                ["Qualité", "Particulier"],
                ["Contact", <a key="m" href="mailto:contact@villetracker.fr" className={lien}>contact@villetracker.fr</a>],
              ]} />
            </Section>

            <Section {...SECTIONS[1]}>
              <Fiche lignes={[
                ["Société", "OVH SAS"],
                ["Forme juridique", "SAS au capital de 10 174 560 €"],
                ["Siège social", "2 rue Kellermann, 59100 Roubaix, France"],
                ["RCS", "Lille Métropole 424 761 419 00045"],
                ["Téléphone", <a key="t" href="tel:+33972101007" className={lien}>+33 9 72 10 10 07</a>],
                ["Site", <a key="s" href="https://www.ovhcloud.com" target="_blank" rel="noopener noreferrer" className={lien}>www.ovhcloud.com</a>],
              ]} />
            </Section>

            <Section {...SECTIONS[2]}>
              <p>
                Le code source du frontend de ce site est publié sous licence{" "}
                <strong className="text-white">GNU Affero General Public License v3.0 (AGPL-3.0)</strong>.
                Toute réutilisation doit être publiée sous la même licence et créditer l&apos;auteur original.
              </p>
              <p>
                Les données affichées sont des données publiques, soumises aux licences de leurs producteurs
                respectifs (Licence Ouverte Etalab 2.0). Le détail des sources figure ci-dessous.
              </p>
            </Section>

            <Section {...SECTIONS[3]}>
              <p>Les données sont issues des producteurs publics suivants, principalement via{" "}
                <a href="https://data.gouv.fr" target="_blank" rel="noopener noreferrer" className={lien}>data.gouv.fr</a> :
              </p>
              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full min-w-[520px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950/40 text-left text-[10px] uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-2.5 font-medium">Producteur</th>
                      <th className="px-4 py-2.5 font-medium">Données</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {SOURCES.map((s) => (
                      <tr key={s.producteur}>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <a href={s.url} target="_blank" rel="noopener noreferrer" className={`${lien} inline-flex items-center gap-1`}>
                            {s.producteur} <ExternalLink size={11} />
                          </a>
                        </td>
                        <td className="px-4 py-2.5 text-slate-400">{s.donnees}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-500">
                Certains indicateurs (moyennes départementales, comparaisons, score de santé financière) sont
                calculés par VilleTracker à partir de ces données ; la méthode est indiquée à côté de chaque chiffre.
              </p>
            </Section>

            <Section {...SECTIONS[4]}>
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                <h3 className="text-sm font-semibold text-emerald-200">Statistiques de consultation</h3>
                <p className="mt-1 text-slate-300">
                  Le site collecte des statistiques agrégées sur les ressources consultées (communes, départements,
                  types de données). Ces statistiques sont <strong className="text-white">strictement anonymes</strong> :
                  aucun identifiant personnel, aucun cookie de traçage, aucune donnée permettant d&apos;identifier un
                  visiteur n&apos;est collectée ni conservée. Ce traitement ne constitue pas un traitement de données
                  personnelles au sens du RGPD et ne requiert pas de base légale spécifique.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
                <h3 className="text-sm font-semibold text-white">Adresses IP et protection contre les abus</h3>
                <p className="mt-1">
                  Afin d&apos;assurer la sécurité et la disponibilité du service, les adresses IP peuvent être
                  enregistrées temporairement en cas de comportement abusif (volume de requêtes anormal, tentatives
                  d&apos;intrusion, scraping massif). Une adresse IP est une donnée à caractère personnel au sens du RGPD.
                </p>
                <div className="mt-3">
                  <Fiche lignes={[
                    ["Base légale", "Intérêt légitime (art. 6.1.f RGPD) : protection du service contre les usages malveillants"],
                    ["Conservation", "30 jours maximum à compter de l'incident ou de la levée du blocage"],
                    ["Destinataires", "L'éditeur du site uniquement. Données non transmises à des tiers"],
                    ["Vos droits", <span key="d">Accès, rectification, effacement et opposition, en écrivant à{" "}
                      <a href="mailto:contact@villetracker.fr" className={lien}>contact@villetracker.fr</a></span>],
                    ["Réclamation", <span key="r">Auprès de la{" "}
                      <a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer" className={lien}>CNIL</a></span>],
                  ]} />
                </div>
              </div>
            </Section>

            <Section {...SECTIONS[5]}>
              <p>
                Les fonds de carte sont fournis par{" "}
                <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className={lien}>OpenStreetMap</a>{" "}
                (© contributeurs OpenStreetMap, licence ODbL). Pour afficher la carte, votre navigateur télécharge
                ces images directement depuis les serveurs de la fondation OpenStreetMap, qui reçoivent donc votre
                adresse IP, comme pour toute ressource web. Voir leur{" "}
                <a href="https://osmfoundation.org/wiki/Privacy_Policy" target="_blank" rel="noopener noreferrer" className={lien}>politique de confidentialité</a>.
              </p>
            </Section>

            <Section {...SECTIONS[6]}>
              <p>
                Les informations affichées sur ce site sont issues de sources publiques officielles et reproduites
                sans modification. L&apos;éditeur ne garantit pas leur exhaustivité ni leur exactitude et décline
                toute responsabilité quant à leur utilisation. Le site est fourni en l&apos;état, sans garantie de
                disponibilité permanente.
              </p>
            </Section>

            <p className="pt-2 text-xs text-slate-500">Dernière mise à jour : novembre 2026</p>
          </div>
        </div>
      </main>
      <Footer dark />
    </div>
  );
}
