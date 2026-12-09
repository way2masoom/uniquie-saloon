import type { Hairstyle } from "./types";
export const womenFamilies = [
  ["Basic & Shape Haircuts", "Basic"],
  ["Step, Layer & Feather Haircuts", "Layers"],
  ["Bob Haircuts", "Bob"],
  ["Front Haircuts & Bangs", "Bangs"],
  ["Modern & Trendy Haircuts", "Trendy"],
  ["Short Haircuts", "Short"],
  ["Curly Haircuts", "Curly"],
] as const;
export const beardFamilies = [
  ["Shaped Beard Designs", "Shaped"],
  ["Short Beard Styles", "Short"],
  ["French & Goatee Beard Styles", "Goatee"],
  ["Fade & Stylish Beard Designs", "Fade"],
  ["Full & Long Beard Styles", "Long"],
  ["Moustache Styles", "Moustache"],
  ["Clean Shave & Minimal Beard Styles", "Clean shave"],
] as const;
export function familyLabel(group: string, kind: "women" | "beards"): string {
  return (
    (kind === "women" ? womenFamilies : beardFamilies).find(
      (pair) => pair[0] === group,
    )?.[1] || group
  );
}
export function classifyWomen(style: Hairstyle): Hairstyle {
  if (style.family) {
    const labels: Record<string, string> = {
      "Basic & shape": "Basic",
      "Step & layers": "Layers",
      "Bob cuts": "Bob",
      "Bangs & fringe": "Bangs",
      "Modern & trendy": "Trendy",
      "Short cuts": "Short",
      "Curly cuts": "Curly",
      "Shaped beard": "Shaped",
      "Short beard": "Short",
      "French & goatee": "Goatee",
      "Fade beard": "Fade",
      "Long beard": "Long",
    };
    return {
      ...style,
      category: labels[style.family] || style.family,
      family: labels[style.family] || style.family,
      tags: [...style.tags, labels[style.family] || style.family],
    };
  }
  const name = style.name.toLowerCase();
  const tags = [...style.tags];
  const family = /pixie|bixie|buzz|boy cut|undercut|mushroom/.test(name)
    ? "Short"
    : /bob|lob/.test(name)
      ? "Bob"
      : /bang|fringe/.test(name)
        ? "Bangs"
        : /curly/.test(name)
          ? "Curly"
          : /layer|feather|step/.test(name) || style.category === "Layers"
            ? "Layers"
            : "Trendy";
  if (/curly/.test(name) || style.texture.toLowerCase() === "curly")
    tags.push("Curly");
  if (/bob|lob/.test(name)) tags.push("Bob");
  if (/bang|fringe/.test(name)) tags.push("Bangs");
  return {
    ...style,
    category: family,
    family,
    tags: [...new Set([family, ...tags])],
  };
}
export function classifyBeard(style: Hairstyle): Hairstyle {
  if (style.family) {
    const labels: Record<string, string> = {
      "Basic & shape": "Basic",
      "Step & layers": "Layers",
      "Bob cuts": "Bob",
      "Bangs & fringe": "Bangs",
      "Modern & trendy": "Trendy",
      "Short cuts": "Short",
      "Curly cuts": "Curly",
      "Shaped beard": "Shaped",
      "Short beard": "Short",
      "French & goatee": "Goatee",
      "Fade beard": "Fade",
      "Long beard": "Long",
    };
    return {
      ...style,
      category: labels[style.family] || style.family,
      family: labels[style.family] || style.family,
      tags: [...style.tags, labels[style.family] || style.family],
    };
  }
  const name = style.name.toLowerCase();
  const family =
    /moustache|mustache/.test(name) && !/beard/.test(name)
      ? "Moustache"
      : /goatee|french|van dyke|anchor|balbo/.test(name)
        ? "Goatee"
        : /fade|faded|disconnected|line/.test(name)
          ? "Fade"
          : /shave|soul patch|chin puff/.test(name)
            ? "Clean shave"
            : /stubble|short boxed|light beard|hollywoodian/.test(name)
              ? "Short"
              : /round|spade|ducktail|shape|square/.test(name)
                ? "Shaped"
                : "Long";
  return {
    ...style,
    category: family,
    family,
    tags: [...new Set([family, ...style.tags])],
  };
}
