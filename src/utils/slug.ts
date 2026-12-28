/**
 * URL sémantiques des fiches commune : /commune/75056-paris
 * (code INSEE + nom slugifié).
 *
 * Le code INSEE garantit l'unicité (deux "Saint-Martin" coexistent) ; le nom
 * lisible dans l'URL est un signal sémantique fort pour les moteurs quand on
 * tape le nom du patelin, et un meilleur taux de clic dans les résultats.
 */

export function slugify(nom: string): string {
  return nom
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // diacritiques (accents)
    .toLowerCase()
    .replace(/['’]/g, "-") // apostrophes → tiret (l-abergement, pas labergement)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** /commune/75056-paris — nom optionnel (fallback sur le code seul). */
export function communeHref(codeInsee: string, nom?: string | null): string {
  return nom ? `/commune/${codeInsee}-${slugify(nom)}` : `/commune/${codeInsee}`;
}

const SLUG_RE = /^(\d{5}|2[AB]\d{3})(?:-(.+))?$/;

/**
 * Parse le segment d'URL /commune/[slug].
 * "75056" → { code: "75056", nomSlug: null }
 * "75056-paris" → { code: "75056", nomSlug: "paris" }
 * "abcde" → null
 */
export function parseCommuneSlug(
  slug: string,
): { code: string; nomSlug: string | null } | null {
  const m = SLUG_RE.exec(slug);
  if (!m) return null;
  return { code: m[1], nomSlug: m[2] ?? null };
}
