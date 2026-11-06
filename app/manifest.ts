import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VilleTracker — Données des communes françaises",
    short_name: "VilleTracker",
    description:
      "Budget, fiscalité locale, dette, démographie, immobilier et élus des 35 000 communes françaises.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#020617",
    theme_color: "#1e3a8a",
    lang: "fr",
    icons: [
      { src: "/square_blue.png", sizes: "408x408", type: "image/png", purpose: "any" },
    ],
  };
}
