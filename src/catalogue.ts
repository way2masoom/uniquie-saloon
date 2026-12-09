import type { Hairstyle } from "./types";
const aliases: Record<string, string> = {
  feed: "fade",
  fed: "fade",
  middle: "mid",
  tab: "taper",
  fades: "fade",
  faded: "fade",
  tapers: "taper",
  curls: "curly",
  curl: "curly",
  फेड: "fade",
  टेपेर: "taper",
  टेपर: "taper",
  मुल्लेट: "mullet",
  क्रप: "crop",
  buzzcut: "buzz cut",
  lowfade: "low fade",
  midfade: "mid fade",
  highfade: "high fade",
  frenchcrop: "french crop",
  twoblock: "two block",
};
export function normalizeSearch(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .map((word) => aliases[word] || word)
    .join(" ")
    .trim();
}
function near(a: string, b: string): boolean {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) {
    const different = [...a]
      .map((c, i) => (c !== b[i] ? i : -1))
      .filter((i) => i >= 0);
    return (
      different.length <= 1 ||
      (different.length === 2 &&
        different[1] === different[0] + 1 &&
        a[different[0]] === b[different[1]] &&
        a[different[1]] === b[different[0]])
    );
  }
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  let i = 0,
    j = 0,
    skipped = 0;
  while (i < short.length && j < long.length) {
    if (short[i] === long[j]) {
      i++;
      j++;
    } else {
      j++;
      if (++skipped > 1) return false;
    }
  }
  return true;
}
export function searchScore(style: Hairstyle, query: string): number {
  const term = normalizeSearch(query);
  if (!term) return 1;
  const id = style.id.toLowerCase().replace(/\W/g, "");
  if (id === term.replace(/\s/g, "")) return 1000;
  const name = normalizeSearch(style.name),
    nameWords = name.split(" "),
    words = normalizeSearch(
      `${style.name} ${(style.aliases || []).join(" ")} ${style.tags.join(" ")} ${style.texture} ${style.id}`,
    ).split(" ");
  let score = 0;
  const tokens = term
    .split(" ")
    .filter(
      (word) =>
        ![
          "hair",
          "style",
          "styles",
          "hairstyle",
          "hairstyles",
          "haircut",
          "haircuts",
        ].includes(word),
    );
  if (!tokens.length) return 1;
  for (const token of tokens) {
    if (nameWords.includes(token)) score += 30;
    else if (nameWords.some((word) => word.startsWith(token))) score += 20;
    else if (words.includes(token)) score += 10;
    else if (words.some((word) => word.startsWith(token))) score += 6;
    else if (nameWords.some((word) => near(token, word))) score += 3;
    else return 0;
  }
  return score + (name === term ? 200 : name.includes(term) ? 70 : 0);
}
export function relatedStyles(
  active: Hairstyle,
  styles: Hairstyle[],
): Hairstyle[] {
  const words = normalizeSearch(active.name)
    .split(" ")
    .filter(
      (w) =>
        w.length > 3 &&
        !["haircut", "hairstyle", "style", "with", "short", "long"].includes(w),
    );
  return styles
    .filter(
      (s) =>
        s.id !== active.id &&
        s.images[0].src !== active.images[0].src &&
        (s.collection || "men") === (active.collection || "men"),
    )
    .map((style) => ({
      style,
      score:
        (style.family && style.family === active.family ? 20 : 0) +
        style.tags.filter((tag) => active.tags.includes(tag)).length * 5 +
        (style.texture === active.texture ? 3 : 0) +
        words.filter((w) => normalizeSearch(style.name).includes(w)).length * 9,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((s) => s.style);
}

export interface CatalogueFilters {
  length: string;
  texture: string;
}
export const defaultFilters: CatalogueFilters = {
  length: "any",
  texture: "any",
};
export const filterGroups = [
  {
    key: "length",
    title: "Hair length",
    options: [
      ["any", "Any length"],
      ["short", "Short"],
      ["medium", "Medium"],
      ["long", "Long"],
    ],
  },
  {
    key: "texture",
    title: "Your hair texture",
    options: [
      ["any", "Any texture"],
      ["straight", "Straight"],
      ["wavy", "Wavy"],
      ["curly", "Curly"],
      ["coily", "Coily"],
    ],
  },
] as const;
export const sortOptions = [
  {
    value: "curated",
    title: "Recommended",
    description: "Best match for your search",
  },
  {
    value: "popular",
    title: "Nepal favourites",
    description: "Familiar local cuts first",
  },
  {
    value: "easy",
    title: "Easiest to maintain",
    description: "Less daily styling first",
  },
  {
    value: "short",
    title: "Shortest first",
    description: "Cropped to longer styles",
  },
  {
    value: "long",
    title: "Longest first",
    description: "Long styles to cropped cuts",
  },
  { value: "name", title: "Name: A – Z", description: "Browse alphabetically" },
];
export function matchesFilters(
  style: Hairstyle,
  filters: CatalogueFilters,
): boolean {
  return (
    (filters.length === "any" ||
      style.length.toLowerCase().includes(filters.length)) &&
    (filters.texture === "any" ||
      (style.collection === "beards" ? style.shape || "Natural" : style.texture)
        .toLowerCase()
        .includes(filters.texture))
  );
}
export function popularScore(style: Hairstyle): number {
  const name = normalizeSearch(style.name);
  if (style.collection === "women")
    return /layer|bob|fringe|curtain/.test(name)
      ? 50
      : /pixie|braid|curl/.test(name)
        ? 35
        : 10;
  if (style.collection === "beards")
    return /short boxed|stubble|faded|corporate/.test(name)
      ? 50
      : /rounded|full|verdi/.test(name)
        ? 35
        : 10;
  return /low fade|low taper/.test(name)
    ? 60
    : /mid taper|mid fade/.test(name)
      ? 50
      : /textured crop|french crop/.test(name)
        ? 45
        : /crew|side part/.test(name)
          ? 35
          : /mullet|quiff/.test(name)
            ? 25
            : 0;
}
export function compareStyles(
  a: Hairstyle,
  b: Hairstyle,
  sort: string,
): number {
  const upkeep = (s: Hairstyle) =>
    /low/i.test(s.maintenance) ? 0 : /medium/i.test(s.maintenance) ? 1 : 2;
  const length = (s: Hairstyle) =>
    /long/i.test(s.length)
      ? 3
      : /medium/i.test(s.length)
        ? 2
        : /very short/i.test(s.length)
          ? 0
          : 1;
  return sort === "popular"
    ? popularScore(b) - popularScore(a)
    : sort === "easy"
      ? upkeep(a) - upkeep(b)
      : sort === "short"
        ? length(a) - length(b)
        : sort === "long"
          ? length(b) - length(a)
          : sort === "name"
            ? a.name.localeCompare(b.name)
            : 0;
}
