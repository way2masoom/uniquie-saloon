// Imports named styles from the user's reference lists using reviewed image-search candidates.
import fs from "node:fs/promises";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { familyLabel, classifyWomen, classifyBeard } from "../src/taxonomy.ts";
const root = new URL("../", import.meta.url),
  cache = new URL(".catalogue-cache/requested-images/", root);
await fs.mkdir(cache, { recursive: true });
const candidates = JSON.parse(
  await fs.readFile(
    new URL(".catalogue-cache/search-candidates.json", root),
    "utf8",
  ),
);
const read = async (name) =>
  JSON.parse(await fs.readFile(new URL(`src/data/${name}.json`, root), "utf8"));
const originalWomen = (await read("womens-hairstyles"))
  .filter((style) => Number(style.id.split("-")[1])<=40)
  .map(classifyWomen);
const originalBeards = (await read("beards"))
  .filter((style) => Number(style.id.split("-")[1])<=17)
  .map(classifyBeard);
const requests = {
  women: await read("requested-women"),
  beards: await read("requested-beards"),
};
const usedImages = new Set(),
  report = [];
const clean = (text) =>
  text
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
function score(item, candidate) {
  const name = clean(item.name),
    title = clean(candidate.title),
    body = clean(candidate.description),
    url = clean(candidate.imageUrl + " " + candidate.sourceUrl);
  if (
    /gofundme|watchcrunch|wikipedia\.org\/wiki\/File|facebook\.com\/|license\.acct|100biografiy|fatoamazonico/.test(
      candidate.sourceUrl,
    )
  )
    return -1000;
  if (
    /\b(cartoon|illustration|diagram|logo|chart|drawing|costume|collage|comparison of|left image.*right image)\b/i.test(
      candidate.title + " " + candidate.description,
    )
  )
    return -1000;
  const words = name
    .split(" ")
    .filter(
      (word) =>
        ![
          "cut",
          "hair",
          "beard",
          "style",
          "classic",
          "design",
          "men",
          "women",
          "for",
          "royal",
          "rajput",
        ].includes(word),
    );
  let points = 0;
  for (const word of words) {
    if (title.includes(word)) points += 17;
    if (body.includes(word)) points += 4;
    if (url.includes(word)) points += 3;
  }
  if (title.includes(name)) points += 65;
  if (/u cut|v cut|u shape|v shape/.test(name)) {
    const letter = name.includes("u") ? "u" : "v";
    const pattern = new RegExp("\\b" + letter + " (?:shap|cut)");
    if (pattern.test(title)) points += 60;
    else if (pattern.test(body)) points += 25;
    else points -= 80;
  }
  if (/l shape/.test(name)) {
    if (/\bl shap/.test(title)) points += 75;
    else if (/\bl shap/.test(body)) points += 35;
    else if (
      /geometric|sharp.*beard|angular|lined beard/.test(title + " " + body)
    )
      points += 15;
    else points -= 70;
  }
  if (item.key.startsWith("women-") && item.number <= 20) {
    if (/long|back view|behind|waist|mid back/.test(body)) points += 15;
    if (/bob|pixie|short cropped/.test(title) && !name.includes("short"))
      points -= 70;
  }
  if (name.includes("deep")) {
    points += title.includes("deep") ? 40 : body.includes("deep") ? 12 : -35;
  }
  if (/two step|three step|multi step/.test(name)) {
    const first = name.split(" ")[0];
    if (title.includes(first + " step")) points += 55;
    else if (body.includes(first + " step")) points += 25;
  }
  if (
    item.key.startsWith("beards-") &&
    !/beard|stubble|mustache|moustache|goatee|shaven|shave|soul patch|chin puff/.test(
      title,
    )
  )
    points -= 40;
  if (
    /pinterest|therighthairstyles|beardstyle|mendeserve|menshairstyle|hairadvisor|hadviser/.test(
      candidate.sourceUrl,
    )
  )
    points += 3;
  return points;
}
async function download(url) {
  const key = crypto.createHash("sha256").update(url).digest("hex"),
    path = new URL(key, cache);
  try {
    return await fs.readFile(path);
  } catch {}
  const response = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    signal: AbortSignal.timeout(18000),
  });
  if (!response.ok) throw Error("HTTP " + response.status);
  const data = Buffer.from(await response.arrayBuffer());
  await fs.writeFile(path, data);
  return data;
}
function details(item, kind) {
  const name = item.name.toLowerCase();
  let length = "Medium",
    texture = "Straight / wavy";
  if (kind === "beards") {
    length = /long|viking|garibaldi|ducktail/.test(name)
      ? "Long"
      : /stubble|shave|soul patch|puff|pencil/.test(name)
        ? "Very short"
        : "Short";
    texture = "All textures";
  } else {
    length = /pixie|boy cut|buzz|mushroom|bixie|short|french bob/.test(name)
      ? "Short"
      : /u-cut|v-cut|long|step|layer|feather|butterfly|hush|straight cut|round cut|oval/.test(
            name,
          )
        ? "Long"
        : "Medium";
    texture = /curly/.test(name)
      ? "Curly"
      : /straight|blunt|hime/.test(name)
        ? "Straight"
        : "Straight / wavy";
  }
  const shape = /l-shape/.test(name)
    ? "L-shape"
    : /v-shape/.test(name)
      ? "V-shape"
      : /u-shape/.test(name)
        ? "U-shape"
        : /square/.test(name)
          ? "Square"
          : /round/.test(name)
            ? "Rounded"
            : /ducktail|anchor|van dyke/.test(name)
              ? "Pointed"
              : /goatee|french|balbo/.test(name)
                ? "Goatee"
                : /box/.test(name)
                  ? "Boxed"
                  : "Natural";
  return {
    length,
    texture,
    ...(kind === "beards" ? { shape } : {}),
    maintenance: "Medium",
  };
}
const output = { women: [], beards: [] };
for (const kind of ["women", "beards"]) {
  const originals = kind === "women" ? originalWomen : originalBeards;
  let next =
    Math.max(...originals.map((style) => Number(style.id.split("-")[1]))) + 1;
  for (const raw of requests[kind]) {
    const item = { ...raw, key: `${kind}-${raw.number}` },
      family = familyLabel(item.group, kind);
    const existing = originals.find(
      (style) => clean(style.name) === clean(item.name),
    );
    if (existing) {
      const record = {
        ...existing,
        category: family,
        family,
        tags: [...new Set([family, ...existing.tags])],
        requestedNumber: item.number,
      };
      output[kind].push(record);
      report.push({ key: item.key, name: item.name, reused: existing.id });
      continue;
    }
    const id = `${kind === "women" ? "WH" : "BS"}-${String(next++).padStart(3, "0")}`;
    const options = (candidates[item.key]?.candidates || [])
      .map((candidate) => ({ ...candidate, score: score(item, candidate) }))
      .filter(
        (candidate) =>
          candidate.score > -20 && !usedImages.has(candidate.imageUrl),
      )
      .sort((a, b) => b.score - a.score);
    let selected = null;
    for (const option of options) {
      try {
        const bytes = await download(option.imageUrl),
          meta = await sharp(bytes).metadata();
        if (
          !meta.width ||
          meta.width < 250 ||
          !meta.height ||
          meta.height < 250
        )
          continue;
        const file = `${kind === "women" ? "wh" : "bs"}-${id.split("-")[1]}-ref.webp`,
          folder = new URL(
            `public/images/${kind === "women" ? "women" : "beards"}/`,
            root,
          );
        await fs.mkdir(folder, { recursive: true });
        await sharp(bytes)
          .rotate()
          .resize({
            width: 1000,
            height: 1300,
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: 84 })
          .toFile(fileURLToPath(new URL(file, folder)));
        selected = {
          ...option,
          src: `/images/${kind === "women" ? "women" : "beards"}/${file}`,
        };
        break;
      } catch {}
    }
    if (!selected) {
      report.push({
        key: item.key,
        name: item.name,
        error: "No suitable downloadable photo",
      });
      console.log("MISSING", kind, item.name);
      continue;
    }
    usedImages.add(selected.imageUrl);
    const ai =
      /\.ai\/|ai.generated|ai generated|gpt\d|midjourney|generated.*image/i.test(
        selected.sourceUrl + " " + selected.description,
      );
    const angle =
      /back view|back facing|from behind|back turned|back of (?:her|the) head|rear view/i.test(
        selected.description,
      )
        ? "Back"
        : /side profile|profile view|side view/i.test(selected.description)
          ? "Side profile"
          : "Style reference";
    const props = details(item, kind);
    const record = {
      id,
      name: item.name,
      category: family,
      family,
      tags: [
        family,
        ...(kind === "women" && props.texture === "Curly"
          ? ["Curly cuts", "Curly"]
          : []),
      ],
      description: `${item.name} reference from the ${item.group.toLowerCase()} collection.`,
      barberNotes: `Discuss the outline, length and finish in this ${item.name.toLowerCase()} reference with your ${kind === "women" ? "stylist" : "barber"}.`,
      ...props,
      badge: ai ? "AI REFERENCE" : "",
      images: [
        {
          src: selected.src,
          angle,
          ...(kind === "women" && angle === "Back" ? { fit: "contain" } : {}),
        },
      ],
      source: {
        name: new URL(selected.sourceUrl || selected.imageUrl).hostname.replace(
          /^www\./,
          "",
        ),
        url: selected.sourceUrl || selected.imageUrl,
        credit: ai
          ? "AI-generated hairstyle reference"
          : "Online style reference · original photographer retains rights",
        kind: ai ? "ai" : "photo",
      },
      requestedNumber: item.number,
    };
    output[kind].push(record);
    report.push({
      key: item.key,
      name: item.name,
      score: selected.score,
      title: selected.title,
      source: selected.sourceUrl,
      image: selected.imageUrl,
      description: selected.description,
      id,
    });
    console.log("IMPORTED", item.key, item.name, "—", selected.title);
  }
  const reused = new Set(output[kind].map((style) => style.id));
  output[kind].push(...originals.filter((style) => !reused.has(style.id)));
}
const missing = report.filter((item) => item.error);
await fs.writeFile(
  new URL(".catalogue-cache/requested-import-report.json", root),
  JSON.stringify(report, null, 2) + "\n",
);
if (missing.length)
  throw Error(
    "Import incomplete: " + missing.map((item) => item.name).join(", "),
  );
for (const kind of ["women", "beards"])
  await fs.writeFile(
    new URL(
      `src/data/${kind === "women" ? "womens-hairstyles" : "beards"}.json`,
      root,
    ),
    JSON.stringify(output[kind], null, 2) + "\n",
  );
console.log(
  "CATALOGUE UPDATED",
  Object.fromEntries(
    Object.entries(output).map(([kind, items]) => [kind, items.length]),
  ),
);
