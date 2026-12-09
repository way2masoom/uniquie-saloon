import type { Hairstyle } from "./types";
export type CollectionId = "men" | "women" | "beards" | "all";
export const collectionChoices = [
  {
    id: "men",
    label: "Men’s hair",
    short: "Men",
    eyebrow: "PRECISION & PERSONALITY",
    description: "Fresh fades. Clean lines. Your signature cut.",
    categories: [
      "All styles",
      "Fade",
      "Taper",
      "Short",
      "Long",
      "Curly",
      "Braids",
    ],
    examples: [
      "Low fade",
      "Mid taper",
      "Curly hair",
      "Textured crop",
      "Crew cut",
    ],
    headline: ["YOUR HAIR.", "YOUR RULES."],
    subtitle: "Find your next signature cut.",
    popular: "Popular in Nepal",
    popularNote: "Fresh fades. Clean tapers. Everyday favourites.",
  },
  {
    id: "women",
    label: "Women’s hair",
    short: "Women",
    eyebrow: "MOVEMENT & EXPRESSION",
    description: "Beautiful bobs, soft layers, and a little reinvention.",
    categories: [
      "All styles",
      "Bob",
      "Pixie",
      "Layers",
      "Fringe",
      "Curly",
      "Braids",
    ],
    examples: [
      "Layered bob",
      "Pixie cut",
      "Long layers",
      "Curly bob",
      "Braids",
    ],
    headline: ["YOUR LOOK.", "YOUR SIGNATURE."],
    subtitle: "A fresh perspective. A style that feels like you.",
    popular: "Women’s hair favourites",
    popularNote: "Considered shapes. Beautiful movement.",
  },
  {
    id: "beards",
    label: "Beard styles",
    short: "Beards",
    eyebrow: "SHAPE & DEFINITION",
    description: "From subtle stubble to a statement beard.",
    categories: [
      "All styles",
      "Stubble",
      "Short",
      "Boxed",
      "Goatee",
      "Full",
      "Long",
      "Moustache",
    ],
    examples: [
      "Short boxed beard",
      "Light stubble",
      "Faded beard",
      "Full beard",
      "Moustache",
    ],
    headline: ["SHARP DETAILS.", "STRONG CHARACTER."],
    subtitle: "Find your shape. Make every detail count.",
    popular: "Beard favourites",
    popularNote: "Clean edges. Individual character.",
  },
  {
    id: "all",
    label: "All styles",
    short: "All",
    eyebrow: "EVERY WAY TO BE YOU",
    description: "Hair, beards, and your next great look.",
    categories: [
      "All styles",
      "Short",
      "Long",
      "Curly",
      "Braids",
      "Bob",
      "Stubble",
    ],
    examples: [
      "Low fade",
      "Layered bob",
      "Short boxed beard",
      "Curly hair",
      "Pixie cut",
    ],
    headline: ["EVERY STYLE.", "UNIQUIELY YOU."],
    subtitle: "Explore hair and beard inspiration in one place.",
    popular: "Discover your next look",
    popularNote: "Different collections. One place for your next look.",
  },
] as const;
export function isCollection(value: string | null): value is CollectionId {
  return ["men", "women", "beards", "all"].includes(value || "");
}
export function collectionOf(style: Hairstyle): Exclude<CollectionId, "all"> {
  return style.collection || "men";
}
export function inCollection(style: Hairstyle, collection: CollectionId) {
  return collection === "all" || collectionOf(style) === collection;
}
export function getCollection(id: CollectionId) {
  return collectionChoices.find((choice) => choice.id === id)!;
}
export function getCollectionPreference(): CollectionId {
  try {
    const saved = localStorage.getItem("uniquie-collection");
    return isCollection(saved) ? saved : "men";
  } catch {
    return "men";
  }
}
