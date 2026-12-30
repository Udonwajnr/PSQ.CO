/** Lower-case ASCII words: "Rosé, 18-carat" becomes ["rose", "18", "carat"]. */
export const toWords = (text) =>
  String(text ?? "")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

export const slugify = (text) => toWords(text).join("-");

/** Drops a plural "s", so "rings" also finds "ring". The search matches beginnings of words. */
export const stem = (word) => (word.length > 3 ? word.replace(/s$/, "") : word);
