import { ImageResponse } from "next/og";
import { serverApi } from "@/src/api/server";
import { parseCommuneSlug } from "@/src/utils/slug";

// OG image dynamique par commune : nom + département + 3 chiffres clés.
// Générée à la volée puis servie en cache (elle hérite du revalidate du
// segment). Un aperçu personnalisé augmente le CTR dans les partages et
// certains affichages de résultats enrichis.
export const runtime = "nodejs";
export const alt = "VilleTracker — fiche commune";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const fmtNb = new Intl.NumberFormat("fr-FR");

// Next 16 : `params` est une Promise (sans await, slug valait undefined et
// toutes les communes recevaient l'image générique « Commune »).
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const parsed = parseCommuneSlug(slug);

  let nom = "Commune";
  let sousTitre = "VilleTracker";
  let chips: string[] = ["Données publiques OFGL · DGFiP · INSEE"];

  if (parsed) {
    try {
      const info = await serverApi.getCommuneInfo(parsed.code);
      nom = info.nom;
      const dept = [info.departement_nom, info.departement_code && `(${info.departement_code})`]
        .filter(Boolean).join(" ");
      sousTitre = [dept, info.region_nom].filter(Boolean).join(" · ");
      const seo = await serverApi.getCommuneSeo(parsed.code).catch(() => null);
      const next: string[] = [];
      if (info.population != null) next.push(`${fmtNb.format(info.population)} hab.`);
      const dette = seo?.finances.agregats["Encours de dette"]?.euros_par_habitant;
      if (dette != null) next.push(`dette ${fmtNb.format(Math.round(dette))} €/hab`);
      const tfb = seo?.fiscalite?.taux_global_tfb;
      if (tfb != null) next.push(`taxe foncière ${tfb.toFixed(2).replace(".", ",")} %`);
      if (seo?.score?.score != null) next.push(`santé financière ${seo.score.note ?? ""} ${seo.score.score}/100`);
      if (next.length) chips = next;
    } catch {
      // API indisponible : image générique avec le code INSEE
      sousTitre = `INSEE ${parsed.code}`;
    }
  }

  const fontNom = nom.length > 30 ? 56 : nom.length > 18 ? 72 : 92;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "linear-gradient(135deg, #020617 0%, #0f172a 55%, #1e3a8a 100%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 30, color: "#60a5fa", letterSpacing: 2, display: "flex" }}>
          VILLETRACKER
        </div>
        <div style={{ fontSize: fontNom, fontWeight: 700, lineHeight: 1.1, marginTop: 24, display: "flex" }}>
          {nom}
        </div>
        <div style={{ fontSize: 30, color: "#94a3b8", marginTop: 16, display: "flex" }}>
          {sousTitre}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 40 }}>
          {chips.map((c) => (
            <div
              key={c}
              style={{
                fontSize: 24,
                color: "#e2e8f0",
                background: "rgba(30, 58, 138, 0.55)",
                border: "1px solid rgba(96, 165, 250, 0.4)",
                borderRadius: 999,
                padding: "8px 20px",
                display: "flex",
              }}
            >
              {c}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
