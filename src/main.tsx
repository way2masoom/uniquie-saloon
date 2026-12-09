import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Expand,
  QrCode,
  Search,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import catalogueData from "./data/hairstyles.json";
import womenData from "./data/womens-hairstyles.json";
import colourData from "./data/hair-colours.json";
import beardData from "./data/beards.json";
import {
  collectionChoices,
  collectionOf,
  getCollection,
  getCollectionPreference,
  inCollection,
  getAudiencePreference,
  inAudience,
  normalizeCollectionForAudience,
} from "./collections";
import type { Audience, CollectionId } from "./collections";
import { Grid2X2 } from "lucide-react";
import type { Hairstyle, HairstyleImage } from "./types";
import "./style.css";
import { GenderIcon } from "./components/GenderIcon";
import { classifyWomen, classifyBeard } from "./taxonomy";
import { useSearchHint } from "./useSearchHint";
import {
  searchScore,
  relatedStyles,
  defaultFilters,
  filterGroups,
  sortOptions,
  matchesFilters,
  compareStyles,
} from "./catalogue";
import type { CatalogueFilters } from "./catalogue";

type Style = Hairstyle;
const catalogue: Style[] = [
  ...catalogueData.map((style) => ({ ...style, collection: "men" as const })),
  ...womenData.map((style) => ({
    ...classifyWomen(style),
    collection: "women" as const,
  })),
  ...beardData.map((style) => ({
    ...classifyBeard(style),
    collection: "beards" as const,
  })),
  ...colourData.map((style) => ({ ...style, collection: "colours" as const })),
];
function collectionCover(id: CollectionId): string {
  if (id === "men" || id === "all") return "/images/signature-hero.webp";
  if (id === "women") return "/images/women/girls-banner.webp";
  if (id === "colours") return "/images/colours/hc-025.webp";
  const items = catalogue.filter((style) => inCollection(style, id));
  return (
    (id === "beards"
      ? items.find((style) => style.name === "L-Shape Beard") ||
        items.find((style) => style.name === "Faded Beard") ||
        items.find((style) => style.name === "Short Boxed Beard")
      : null
    )?.images[0].src ||
    items[0]?.images[0].src ||
    "/images/low-fade.webp"
  );
}
const PAGE_SIZE = 24;
const boysExamples = [
  "Low fade",
  "Mid taper",
  "Short boxed beard",
  "Light stubble",
  "Curly hair",
] as const;
function initialSaved(): string[] {
  try {
    const data: unknown = JSON.parse(
      localStorage.getItem("uniquie-saved") || "[]",
    );
    return Array.isArray(data)
      ? data.filter(
          (id): id is string =>
            typeof id === "string" && catalogue.some((s) => s.id === id),
        )
      : [];
  } catch {
    return [];
  }
}
function getInitialStyle() {
  return (
    catalogue.find(
      (s) => s.id === new URLSearchParams(location.search).get("style"),
    ) ?? null
  );
}
function AnglePhoto({
  image,
  name,
  thumbnail = false,
}: {
  image: HairstyleImage;
  name: string;
  thumbnail?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [image.src]);
  return (
    <span
      className={`angle-photo ${image.panel ? `panel-${image.panel}` : ""}`}
    >
      {failed ? (
        <span className="photo-unavailable">
          <Scissors size={24} />
          <span>Photo unavailable</span>
        </span>
      ) : (
        <img
          src={image.src}
          alt={`${name} — ${image.angle}`}
          loading={thumbnail ? "lazy" : "eager"}
          decoding="async"
          style={
            image.fit === "contain"
              ? { objectFit: "contain", objectPosition: "center" }
              : undefined
          }
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}
function Brand({
  small = false,
  onHome,
}: {
  small?: boolean;
  onHome?: () => void;
}) {
  return (
    <a
      href="#"
      className={`brand ${small ? "brand-small" : ""}`}
      aria-label="Uniquie Saloon home"
      onClick={(event) => {
        if (onHome) {
          event.preventDefault();
          onHome();
        }
      }}
    >
      <span className="brand-icon">
        <Scissors size={25} strokeWidth={1.4} />
      </span>
      <span className="brand-name">
        UNIQUIE SALOON<span>THE ART OF GROOMING</span>
      </span>
    </a>
  );
}
function App() {
  const [audience, setAudience] = useState<Audience>(() =>
    getInitialStyle()
      ? ["women", "colours"].includes(getInitialStyle()?.collection || "")
        ? "girls"
        : "boys"
      : getAudiencePreference(),
  );
  const audienceCatalogue = catalogue.filter((style) =>
    inAudience(style, audience),
  );
  const availableChoices = [...collectionChoices]
    .sort((a, b) => Number(a.id === "colours") - Number(b.id === "colours"))
    .filter((choice) =>
      audience === "girls"
        ? choice.id === "women" || choice.id === "colours"
        : choice.id === "men" || choice.id === "beards",
    );
  const [collection, setCollection] = useState<CollectionId>(() =>
    normalizeCollectionForAudience(
      getInitialStyle()?.collection || getCollectionPreference(),
      audience,
    ),
  );
  const [savedScope, setSavedScope] = useState<CollectionId>("all");
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const collectionConfig = getCollection(collection);
  const collectionItems = catalogue.filter((style) =>
    inCollection(style, collection),
  );
  const [category, setCategory] = useState("All styles");
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [saved, setSaved] = useState<string[]>(initialSaved);
  const audienceSaved = audienceCatalogue.filter((style) =>
    saved.includes(style.id),
  ).length;
  const [savedOnly, setSavedOnly] = useState(false);
  const scope = savedOnly ? savedScope : collection;
  const config =
    scope === "all"
      ? audience === "girls"
        ? getCollection("women")
        : { ...getCollection("all"), examples: boysExamples }
      : getCollection(scope);
  const searchHint = useSearchHint(
    !query && !searchFocused && !welcomeOpen,
    config.examples,
  );
  const categories = config.categories.filter(
    (name) =>
      name === "All styles" ||
      audienceCatalogue.some(
        (style) => inCollection(style, scope) && style.tags.includes(name),
      ),
  );
  const filterGroupsForCollection =
    scope === "beards"
      ? [
          { ...filterGroups[0], title: "Beard length" },
          {
            key: "texture" as const,
            title: "Beard shape",
            options: [
              ["any", "Any shape"],
              ["l-shape", "L-shape"],
              ["v-shape", "V-shape"],
              ["u-shape", "U-shape"],
              ["square", "Square"],
              ["natural", "Natural"],
              ["boxed", "Boxed"],
              ["rounded", "Rounded"],
              ["pointed", "Pointed"],
              ["goatee", "Goatee"],
            ] as const,
          },
        ]
      : scope === "colours"
        ? [
            {
              key: "texture" as const,
              title: "Colour tone",
              options: [
                ["any", "Any tone"],
                ["warm", "Warm"],
                ["cool", "Cool"],
                ["neutral", "Neutral"],
              ] as const,
            },
          ]
        : filterGroups;
  const sortOptionsForCollection = sortOptions
    .filter(
      (option) =>
        scope !== "colours" ||
        !["short", "long", "easy"].includes(option.value),
    )
    .map((option) =>
      scope !== "men" && option.value === "popular"
        ? {
            ...option,
            title: "Popular picks",
            description: "Favourites from this collection",
          }
        : option,
    );

  const [active, setActive] = useState<Style | null>(getInitialStyle);
  const [barberMode, setBarberMode] = useState(false);
  const [angle, setAngle] = useState(0);
  const [qr, setQr] = useState(false);
  const [shareUrl, setShareUrl] = useState(location.origin + location.pathname);
  const [toast, setToast] = useState("");
  const [sort, setSort] = useState("curated");
  const [sortOpen, setSortOpen] = useState(false);
  const [sortDraft, setSortDraft] = useState("curated");
  const [categoryDraft, setCategoryDraft] = useState("All styles");
  const [filters, setFilters] = useState<CatalogueFilters>({
    ...defaultFilters,
  });
  const [filterDraft, setFilterDraft] = useState<CatalogueFilters>({
    ...defaultFilters,
  });
  const activeFilterCount = Object.values(filters).filter(
    (value) => value !== "any",
  ).length;
  const draftCount = audienceCatalogue.filter(
    (style) =>
      inCollection(style, scope) &&
      (categoryDraft === "All styles" || style.tags.includes(categoryDraft)) &&
      (!savedOnly || saved.includes(style.id)) &&
      matchesFilters(style, filterDraft) &&
      searchScore(style, query) > 0,
  ).length;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const results = useMemo(() => {
    const ranked = audienceCatalogue
      .filter(
        (style) =>
          inCollection(style, scope) &&
          (category === "All styles" || style.tags.includes(category)) &&
          (!savedOnly || saved.includes(style.id)) &&
          matchesFilters(style, filters),
      )
      .map((style) => ({ style, score: searchScore(style, query) }))
      .filter((result) => result.score > 0);
    ranked.sort(
      (a, b) =>
        compareStyles(a.style, b.style, sort) ||
        (query.trim() ? b.score - a.score : 0),
    );
    return ranked.map((result) => result.style);
  }, [category, query, savedOnly, saved, sort, filters, scope, audience]);
  const visibleResults = results.slice(0, visibleCount);
  const related = useMemo(
    () => (active ? relatedStyles(active, catalogue) : []),
    [active],
  );
  const popular =
    scope === "men"
      ? [
          catalogue[0],
          catalogue[2],
          catalogue[1],
          catalogue.find(
            (style) => style.collection === "men" && /crew/i.test(style.name),
          )!,
          catalogue.find(
            (style) =>
              style.collection === "men" && /side part/i.test(style.name),
          )!,
          catalogue[4],
        ].filter(Boolean)
      : audienceCatalogue
          .filter((style) => inCollection(style, scope))
          .sort((a, b) => compareStyles(a, b, "popular"))
          .filter(
            (style, index, array) =>
              array.findIndex((item) => item.category === style.category) ===
              index,
          )
          .slice(0, 6);
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [category, query, savedOnly, sort, filters, scope]);
  const changeAngle = (step: number) => {
    if (active)
      setAngle(
        (current) =>
          (current + step + active.images.length) % active.images.length,
      );
  };
  useEffect(() => {
    if (!active || qr) return;
    const onArrow = (event: KeyboardEvent) => {
      if (
        ["INPUT", "SELECT", "TEXTAREA"].includes(
          (event.target as HTMLElement).tagName,
        )
      )
        return;
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        setAngle(
          (current) =>
            (current +
              (event.key === "ArrowRight" ? 1 : -1) +
              active.images.length) %
            active.images.length,
        );
      }
    };
    window.addEventListener("keydown", onArrow);
    return () => window.removeEventListener("keydown", onArrow);
  }, [active, qr]);
  useEffect(() => {
    if (barberMode) modalRef.current?.scrollTo({ top: 0, behavior: "auto" });
  }, [barberMode]);
  const notify = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3000);
  };
  const toggleSave = (style: Style) => {
    const next = saved.includes(style.id)
      ? saved.filter((id) => id !== style.id)
      : [...saved, style.id];
    setSaved(next);
    try {
      localStorage.setItem("uniquie-saved", JSON.stringify(next));
    } catch {
      notify("Saved for this visit. Your browser could not store it.");
    }
  };
  const openStyle = (style: Style) => {
    setActive(style);
    setAngle(0);
    setBarberMode(false);
    const url = new URL(location.href);
    url.searchParams.set("style", style.id);
    history.replaceState(null, "", url);
  };
  const closeModal = () => {
    setActive(null);
    setQr(false);
    setSortOpen(false);
    if (welcomeOpen) {
      try {
        localStorage.setItem("uniquie-collection", collection);
        localStorage.setItem("uniquie-audience", audience);
      } catch {}
    }
    setWelcomeOpen(false);
    setBarberMode(false);
    const url = new URL(location.href);
    url.searchParams.delete("style");
    history.replaceState(null, "", url);
  };
  const browse = (onlySaved = false) => {
    setSavedOnly(onlySaved);
    if (onlySaved) setSavedScope("all");
    setCategory("All styles");
    setQuery("");
    setFilters({ ...defaultFilters });
    setSort("curated");
    document
      .getElementById("collection")
      ?.scrollIntoView({ behavior: "smooth" });
  };
  const chooseCollection = (next: CollectionId) => {
    setCollection(next);
    setSavedOnly(false);
    setCategory("All styles");
    setQuery("");
    setFilters({ ...defaultFilters });
    setSort("curated");
    setWelcomeOpen(false);
    setVisibleCount(PAGE_SIZE);
    try {
      localStorage.setItem("uniquie-collection", next);
    } catch {}
  };
  const chooseAudience = (next: Audience) => {
    setAudience(next);
    chooseCollection(next === "girls" ? "women" : "men");
    setSavedScope("all");
    try {
      localStorage.setItem("uniquie-audience", next);
    } catch {}
  };
  const chooseSavedScope = (next: CollectionId) => {
    setSavedScope(next);
    setCategory("All styles");
    setQuery("");
    setFilters({ ...defaultFilters });
    setSort("curated");
  };
  useEffect(() => {
    const onPop = () => {
      setActive(getInitialStyle());
      setAngle(0);
      setBarberMode(false);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    if (!active && !qr && !sortOpen && !welcomeOpen) return;
    lastFocus.current = document.activeElement as HTMLElement;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() =>
      modalRef.current?.querySelector<HTMLButtonElement>("button")?.focus(),
    );
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
      if (e.key === "Tab") {
        const nodes = modalRef.current?.querySelectorAll<HTMLElement>(
          'button, a[href], input, select, [tabindex="0"]',
        );
        if (!nodes?.length) return;
        const first = nodes[0],
          last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
      lastFocus.current?.focus();
    };
  }, [!!active, qr, sortOpen, welcomeOpen]);
  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );
  const downloadQr = () => {
    const svg = document.querySelector("#studio-qr");
    if (!svg) return;
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], {
      type: "image/svg+xml",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "uniquie-saloon-qr.svg";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <MotionConfig reducedMotion="user">
      <a className="skip-link" href="#collection">
        Skip to style collections
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Brand
            onHome={() => {
              setSavedOnly(false);
              setCategory("All styles");
              setQuery("");
              setFilters({ ...defaultFilters });
              setSort("curated");
              setVisibleCount(PAGE_SIZE);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
          <div className="header-actions">
            <button
              className="explore-collections"
              aria-label={
                audience === "boys" ? "Switch to Girls" : "Switch to Boys"
              }
              onClick={() =>
                chooseAudience(audience === "boys" ? "girls" : "boys")
              }
            >
              <GenderIcon audience={audience === "boys" ? "girls" : "boys"} />
              <span>
                {audience === "boys" ? "Switch to Girls" : "Switch to Boys"}
              </span>
            </button>
            <button
              className="saved-header"
              onClick={() => browse(true)}
              aria-label={`View ${audienceSaved} saved styles`}
            >
              <Bookmark size={16} />
              <span>Saved looks</span>
              <span className="saved-count">
                {audienceSaved.toString().padStart(2, "0")}
              </span>
            </button>
          </div>
        </div>
      </header>
      <main>
        <section
          className={`hero section-shell hero-${collection}`}
          aria-labelledby="hero-title"
        >
          <motion.div
            className="hero-image"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6 }}
          >
            {collection === "all" ? (
              <div className="all-hero-images">
                {(["men", "women", "beards"] as const).map((id) => (
                  <img
                    key={id}
                    src={collectionCover(id)}
                    alt={getCollection(id).label}
                    fetchPriority="high"
                  />
                ))}
              </div>
            ) : (
              <img
                src={
                  collection === "men"
                    ? "/images/signature-hero.webp"
                    : collectionCover(collection)
                }
                alt={
                  collection === "men"
                    ? "Sculpted pompadour haircut with a clean fade"
                    : `${collectionConfig.label} — signature collection`
                }
                fetchPriority="high"
              />
            )}
            <div className="hero-image-overlay" />
            <span className="hero-edition">
              {collectionItems.length} LOOKS ·{" "}
              {collectionConfig.label.toUpperCase()}
            </span>
          </motion.div>
          <div className="hero-copy">
            <div className="eyebrow gold-text">{collectionConfig.eyebrow}</div>
            <h1 id="hero-title">
              {collectionConfig.headline[0]}{" "}
              <span>{collectionConfig.headline[1]}</span>
            </h1>
            <p>{collectionConfig.subtitle}</p>
            <a className="hero-explore" href="#collection">
              Explore the collection <ArrowDown size={17} />
            </a>
          </div>
        </section>
        <section
          className="collection section-shell"
          id="collection"
          aria-labelledby="collection-title"
        >
          {" "}
          <div
            className="collection-switcher audience-switcher"
            role="group"
            aria-label={savedOnly ? "Saved collections" : "Style collections"}
            style={{
              gridTemplateColumns: savedOnly
                ? "repeat(2,minmax(0,1fr)) 52px"
                : "repeat(2,minmax(0,1fr))",
            }}
          >
            {availableChoices.map((choice) => (
              <button
                key={choice.id}
                aria-pressed={scope === choice.id}
                className={scope === choice.id ? "active" : ""}
                onClick={() =>
                  savedOnly
                    ? chooseSavedScope(choice.id)
                    : chooseCollection(choice.id)
                }
              >
                <span>
                  {choice.id === "beards"
                    ? "Beard styles"
                    : choice.id === "colours"
                      ? "Hair Colour"
                      : "Hairstyles"}
                </span>
                <small>
                  {
                    audienceCatalogue.filter(
                      (style) =>
                        inCollection(style, choice.id) &&
                        (!savedOnly || saved.includes(style.id)),
                    ).length
                  }
                </small>
              </button>
            ))}
            {savedOnly && (
              <button
                className={`all-collections ${scope === "all" ? "active" : ""}`}
                aria-pressed={scope === "all"}
                onClick={() => chooseSavedScope("all")}
                aria-label="All saved collections"
              >
                <Grid2X2 size={16} />
                <span>All</span>
              </button>
            )}
          </div>
          <div className="catalogue-toolbar">
            <div className="search-field">
              <Search size={17} />
              <input
                aria-label={
                  scope === "colours"
                    ? "Search hair colours"
                    : scope === "beards"
                      ? "Search beard styles"
                      : "Search hairstyles"
                }
                placeholder={
                  searchFocused
                    ? scope === "colours"
                      ? "Search hair colours…"
                      : scope === "beards"
                        ? "Search beard styles…"
                        : "Search hairstyles…"
                    : `Try “${searchHint}”`
                }
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                type="search"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button aria-label="Clear search" onClick={() => setQuery("")}>
                  <X size={16} />
                </button>
              )}
              <span className="search-hint">
                {scope === "colours" ? "FIND YOUR SHADE" : "FIND YOUR CUT"}
              </span>
            </div>
            <button
              className={`saved-filter ${savedOnly ? "active" : ""}`}
              onClick={() => setSavedOnly(!savedOnly)}
              aria-pressed={savedOnly}
            >
              <Bookmark size={16} fill={savedOnly ? "currentColor" : "none"} />
              <span>Saved</span>
              <span>{audienceSaved}</span>
            </button>
          </div>
          <div className="filter-row">
            <div
              className={`categories ${scope === "beards" || audience === "girls" ? "categories-detailed" : ""}`}
              aria-label="Filter styles"
            >
              {categories.map((name, i) => (
                <button
                  key={name}
                  onClick={() => setCategory(name)}
                  aria-pressed={category === name}
                  className={category === name ? "active" : ""}
                >
                  {i === 0 ? "All" : name}
                </button>
              ))}
            </div>
          </div>
          {!query.trim() && !savedOnly && category === "All styles" && (
            <section
              className="popular-section"
              aria-labelledby="popular-title"
            >
              <div className="popular-heading">
                <div>
                  <span className="eyebrow gold-text">
                    {scope === "men"
                      ? "LOCAL FAVOURITES"
                      : "THE EDIT · SELECTED FOR YOU"}
                  </span>
                  <h2 id="popular-title">{config.popular}</h2>
                </div>
                <p>{config.popularNote}</p>
              </div>
              <div className="popular-looks">
                {popular.map((style) => (
                  <button
                    key={style.id}
                    className="popular-look"
                    onClick={() => openStyle(style)}
                    aria-label={`Explore popular ${style.name}`}
                  >
                    <span className="popular-photo">
                      <AnglePhoto
                        image={style.images[0]}
                        name={style.name}
                        thumbnail
                      />
                    </span>
                    <span>{style.name}</span>
                    <ArrowUpRight size={13} />
                  </button>
                ))}
              </div>
            </section>
          )}
          {savedOnly && (
            <div className="saved-navigation">
              <button onClick={() => browse(false)}>
                <ArrowLeft size={17} />
                <span>Back to all styles</span>
              </button>
              <span>Saved on this device</span>
            </div>
          )}
          <div className="collection-heading">
            <h2 id="collection-title">
              {savedOnly
                ? "Your saved looks"
                : scope === "beards"
                  ? "Explore beard styles"
                  : scope === "colours"
                    ? "Explore hair colours"
                    : scope === "women"
                      ? "Explore women’s hairstyles"
                      : "Explore the collection"}{" "}
              <span aria-live="polite">
                {results.length.toString().padStart(2, "0")}
              </span>
            </h2>
            <button
              className={`sort-control mobile-sort-button ${sort !== "curated" || activeFilterCount ? "sort-selected" : ""}`}
              aria-haspopup="dialog"
              aria-expanded={sortOpen}
              onClick={() => {
                setSortDraft(sort);
                setCategoryDraft(category);
                setFilterDraft({ ...filters });
                setSortOpen(true);
              }}
            >
              <SlidersHorizontal size={16} />
              <span>Filter</span>
              {activeFilterCount > 0 ? (
                <small>{activeFilterCount}</small>
              ) : (
                sort !== "curated" && <small>✓</small>
              )}
            </button>
          </div>
          {activeFilterCount > 0 && (
            <div className="active-filters" aria-label="Applied filters">
              {filterGroupsForCollection.map(
                (group) =>
                  filters[group.key] !== "any" && (
                    <button
                      key={group.key}
                      onClick={() =>
                        setFilters((current) => ({
                          ...current,
                          [group.key]: "any",
                        }))
                      }
                      aria-label={`Remove ${group.title.toLowerCase()} filter`}
                    >
                      {
                        group.options.find(
                          (option) => option[0] === filters[group.key],
                        )?.[1]
                      }
                      <X size={12} />
                    </button>
                  ),
              )}
              <button
                className="clear-filters"
                onClick={() => setFilters({ ...defaultFilters })}
              >
                Clear filters
              </button>
            </div>
          )}
          <div className="style-grid">
            {visibleResults.map((style, index) => (
              <article
                key={style.id}
                className="style-card"
                data-collection={style.collection}
              >
                <div className="style-photo">
                  <button
                    className="photo-open"
                    onClick={() => openStyle(style)}
                    aria-label={`View ${style.name}, ${style.id}`}
                  >
                    <AnglePhoto
                      image={style.images[0]}
                      name={style.name}
                      thumbnail
                    />
                    <span className="image-overlay" />
                    <span className="view-style">
                      Explore this look <ArrowUpRight size={17} />
                    </span>
                  </button>
                  {style.images.length > 1 && (
                    <span className="angle-count">
                      <Expand size={11} />
                      {style.images.length} views
                    </span>
                  )}
                  {style.badge && (
                    <span
                      className={`style-badge ${index === 0 ? "gold-badge" : ""}`}
                    >
                      {index === 0 && <Sparkles size={10} />} {style.badge}
                    </span>
                  )}
                  <button
                    className={`bookmark-button ${saved.includes(style.id) ? "is-saved" : ""}`}
                    onClick={() => toggleSave(style)}
                    aria-label={`${saved.includes(style.id) ? "Unsave" : "Save"} ${style.name}`}
                    aria-pressed={saved.includes(style.id)}
                  >
                    <Bookmark
                      size={16}
                      fill={saved.includes(style.id) ? "currentColor" : "none"}
                    />
                  </button>
                  <span className="photo-id">
                    {style.id.replace("-", " — ")}
                  </span>
                  <span className="photo-category">{style.category}</span>
                </div>
                <button className="style-info" onClick={() => openStyle(style)}>
                  <div>
                    <h3>{style.name}</h3>
                    <span>
                      {style.id.replace("-", " — ")}
                      {style.source.kind === "ai" && (
                        <small className="ai-label">AI reference</small>
                      )}
                    </span>
                  </div>
                  <span className="style-arrow">
                    <ArrowUpRight size={20} />
                  </span>
                </button>
              </article>
            ))}
          </div>
          {results.length > 0 && (
            <div className="load-more">
              <div
                className="catalogue-progress"
                role="progressbar"
                aria-label="Styles shown"
                aria-valuenow={Math.min(visibleCount, results.length)}
                aria-valuemin={0}
                aria-valuemax={results.length}
              >
                <span
                  style={{
                    width: `${Math.min(visibleCount / results.length, 1) * 100}%`,
                  }}
                />
              </div>
              <p>
                Showing {Math.min(visibleCount, results.length)} of{" "}
                {results.length} styles
              </p>
              {visibleCount < results.length && (
                <button
                  className="show-more-button"
                  onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
                >
                  <span>
                    Show {Math.min(PAGE_SIZE, results.length - visibleCount)}{" "}
                    more styles
                  </span>
                  <span className="show-more-icon">
                    <ArrowDown size={19} />
                  </span>
                </button>
              )}
              <span>
                {visibleCount >= results.length
                  ? "You’ve explored the whole collection."
                  : `${results.length - visibleCount} more styles to explore`}
              </span>
            </div>
          )}
          {results.length === 0 && (
            <div className="empty-state">
              <Search size={30} />
              <h3>
                {savedOnly && audienceSaved === 0
                  ? "YOUR NEXT LOOK IS WAITING."
                  : "NO MATCH. MORE POSSIBILITIES."}
              </h3>
              <p>
                {savedOnly && audienceSaved === 0
                  ? "Tap the bookmark on any style to keep it here."
                  : "Try another style name, or give a different category a look."}
              </p>
              <button
                className="outline-button"
                onClick={() => {
                  setQuery("");
                  setCategory("All styles");
                  setFilters({ ...defaultFilters });
                  setSavedOnly(false);
                }}
              >
                Explore all styles <ArrowRight size={15} />
              </button>
            </div>
          )}
        </section>
      </main>
      <footer className="section-shell">
        <div className="footer-main">
          <span>UNIQUIE SALOON</span>
          <p>Discover. Choose. Transform.</p>
          <div className="footer-links">
            <button onClick={() => setQr(true)}>
              <QrCode size={14} /> Scan & explore
            </button>
            <button onClick={() => browse(true)}>
              <Bookmark size={14} /> Saved looks ({audienceSaved})
            </button>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Uniquie Saloon</span>
          <a href="#">
            Back to top <ArrowUpRight size={12} />
          </a>
        </div>
      </footer>
      <AnimatePresence>
        {(active || qr || sortOpen || welcomeOpen) && (
          <motion.div
            className={`modal-backdrop ${barberMode ? "barber-backdrop" : ""} ${sortOpen ? "sort-backdrop" : ""} ${welcomeOpen ? "welcome-backdrop" : ""}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}
          >
            <motion.div
              ref={modalRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={
                welcomeOpen
                  ? "welcome-title"
                  : sortOpen
                    ? "sort-title"
                    : "dialog-title"
              }
              className={
                welcomeOpen
                  ? "welcome-dialog"
                  : sortOpen
                    ? "sort-dialog"
                    : qr
                      ? "qr-dialog"
                      : `style-dialog ${barberMode ? "barber-mode" : ""}`
              }
              initial={{ opacity: 0, y: 25 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ duration: 0.2 }}
            >
              {welcomeOpen ? (
                <>
                  <div className="welcome-top">
                    <span className="eyebrow gold-text">
                      UNIQUIE · THE LOOKBOOK
                    </span>
                    <button
                      className="icon-button"
                      aria-label="Close collection chooser"
                      onClick={closeModal}
                    >
                      <X size={22} />
                    </button>
                  </div>
                  <div className="welcome-heading">
                    <h2 id="welcome-title">
                      YOUR STYLE.
                      <br />
                      <span>YOUR SPACE.</span>
                    </h2>
                    <p>
                      Choose your gender to find your next look.
                      <br />
                      You can switch whenever you like.
                    </p>
                  </div>
                  <div className="welcome-choices gender-choices">
                    {(
                      [
                        {
                          id: "boys",
                          collection: "men",
                          label: "Boys",
                          subtitle: "Hairstyles & beard styles",
                          description:
                            "Fresh cuts, clean fades, and sharp beard shapes.",
                        },
                        {
                          id: "girls",
                          collection: "women",
                          label: "Girls",
                          subtitle: "Women’s hairstyles",
                          description:
                            "Bobs, layers, braids, and styles that feel like you.",
                        },
                      ] as const
                    ).map((choice, index) => (
                      <button
                        key={choice.id}
                        className={`welcome-choice welcome-${choice.id}`}
                        onClick={() => chooseAudience(choice.id)}
                      >
                        <span className="welcome-choice-image">
                          <img
                            src={collectionCover(choice.collection)}
                            alt=""
                          />
                          <span />
                        </span>
                        <span className="welcome-choice-copy">
                          <small>
                            0{index + 1} / {choice.subtitle.toUpperCase()}
                          </small>
                          <strong>{choice.label}</strong>
                          <span>{choice.description}</span>
                        </span>
                        <ArrowUpRight size={22} />
                      </button>
                    ))}
                  </div>
                  <p className="welcome-footnote">
                    Your choice is remembered. Change it anytime above.
                  </p>
                </>
              ) : sortOpen ? (
                <>
                  <span className="sheet-handle" />
                  <div className="sort-sheet-top">
                    <div>
                      <h2 id="sort-title">Filter</h2>
                      <p>
                        {scope === "colours"
                          ? "Find your shade, tone and finish."
                          : scope === "beards"
                            ? "Find a shape that fits your beard."
                            : "Find a cut that fits your hair and routine."}
                      </p>
                    </div>
                    <button
                      className="icon-button"
                      onClick={closeModal}
                      aria-label="Close filters"
                    >
                      <X size={21} />
                    </button>
                  </div>
                  <div className="filter-sheet-content">
                    <h3 className="filter-section-title">Sort by</h3>
                    <div
                      className="sort-options"
                      role="group"
                      aria-label="Sort order"
                    >
                      {sortOptionsForCollection.map((option) => (
                        <button
                          key={option.value}
                          className={
                            sortDraft === option.value ? "selected" : ""
                          }
                          onClick={() => setSortDraft(option.value)}
                          aria-pressed={sortDraft === option.value}
                        >
                          <span>
                            <strong>{option.title}</strong>
                            <small>{option.description}</small>
                          </span>
                          <span className="sort-radio">
                            {sortDraft === option.value && <Check size={15} />}
                          </span>
                        </button>
                      ))}
                    </div>
                    <section className="filter-group">
                      <h3 id="filter-family">
                        {scope === "beards"
                          ? "Beard category"
                          : scope === "colours"
                            ? "Colour family"
                            : audience === "girls"
                              ? "Haircut family"
                              : "Haircut style"}
                      </h3>
                      <div
                        className="filter-choices"
                        role="group"
                        aria-labelledby="filter-family"
                      >
                        {categories.map((name) => (
                          <button
                            key={name}
                            aria-pressed={categoryDraft === name}
                            className={categoryDraft === name ? "selected" : ""}
                            onClick={() => setCategoryDraft(name)}
                          >
                            {name === "All styles" ? "All" : name}
                            {categoryDraft === name && <Check size={12} />}
                          </button>
                        ))}
                      </div>
                    </section>
                    {filterGroupsForCollection.map((group) => (
                      <section className="filter-group" key={group.key}>
                        <h3 id={`filter-${group.key}`}>{group.title}</h3>
                        <div
                          className="filter-choices"
                          role="group"
                          aria-labelledby={`filter-${group.key}`}
                        >
                          {group.options.map(([value, label]) => (
                            <button
                              key={value}
                              className={
                                filterDraft[group.key] === value
                                  ? "selected"
                                  : ""
                              }
                              aria-pressed={filterDraft[group.key] === value}
                              onClick={() =>
                                setFilterDraft((current) => ({
                                  ...current,
                                  [group.key]: value,
                                }))
                              }
                            >
                              {label}
                              {filterDraft[group.key] === value && (
                                <Check size={12} />
                              )}
                            </button>
                          ))}
                        </div>
                      </section>
                    ))}
                    <p className="filter-match-count" aria-live="polite">
                      {draftCount > 0
                        ? `${draftCount} styles match your choices`
                        : "No matches. Try another category or filter."}
                    </p>
                  </div>
                  <div className="filter-sheet-footer">
                    <button
                      className="filter-reset"
                      onClick={() => {
                        setSortDraft("curated");
                        setCategoryDraft("All styles");
                        setFilterDraft({ ...defaultFilters });
                        modalRef.current
                          ?.querySelector(".filter-sheet-content")
                          ?.scrollTo({ top: 0, behavior: "auto" });
                      }}
                    >
                      Reset
                    </button>
                    <button
                      className="primary-button"
                      disabled={draftCount === 0}
                      onClick={() => {
                        setSort(sortDraft);
                        setCategory(categoryDraft);
                        setFilters({ ...filterDraft });
                        closeModal();
                      }}
                    >
                      Show {draftCount} styles <Check size={18} />
                    </button>
                  </div>
                </>
              ) : qr ? (
                <>
                  <div className="dialog-top">
                    <span className="eyebrow gold-text">
                      SCAN. DISCOVER. TRANSFORM.
                    </span>
                    <button
                      className="icon-button"
                      aria-label="Close QR code"
                      onClick={closeModal}
                    >
                      <X size={21} />
                    </button>
                  </div>
                  <h2 id="dialog-title">
                    YOUR STYLE.
                    <br />
                    <span>TO GO.</span>
                  </h2>
                  <p>
                    Open the collection on your phone, or download a QR code for
                    the studio.
                  </p>
                  <div className="qr-art">
                    <QRCodeSVG
                      id="studio-qr"
                      value={shareUrl || location.origin}
                      size={220}
                      marginSize={3}
                      level="M"
                    />
                  </div>
                  <label className="qr-label">
                    Website address
                    <input
                      type="url"
                      aria-label="Website address for QR code"
                      value={shareUrl}
                      onChange={(e) => setShareUrl(e.target.value)}
                    />
                  </label>
                  <button className="primary-button" onClick={downloadQr}>
                    Download QR code <Download size={17} />
                  </button>
                </>
              ) : (
                active && (
                  <>
                    <div className="dialog-top">
                      <button
                        className="dialog-back"
                        onClick={
                          barberMode ? () => setBarberMode(false) : closeModal
                        }
                      >
                        <ArrowLeft size={17} />
                        {barberMode ? "Back to details" : "Back to collection"}
                      </button>
                      <span className="dialog-brand">
                        UNIQUIE <span>SALOON</span>
                      </span>
                      <button
                        className="icon-button"
                        aria-label="Close hairstyle preview"
                        onClick={closeModal}
                      >
                        <X size={22} />
                      </button>
                    </div>
                    <div className="dialog-body">
                      <div
                        className="dialog-photo"
                        onTouchStart={(event) => {
                          const touch = event.touches[0];
                          touchStart.current = {
                            x: touch.clientX,
                            y: touch.clientY,
                          };
                        }}
                        onTouchEnd={(event) => {
                          if (!touchStart.current) return;
                          const touch = event.changedTouches[0],
                            dx = touch.clientX - touchStart.current.x,
                            dy = touch.clientY - touchStart.current.y;
                          if (
                            Math.abs(dx) > 50 &&
                            Math.abs(dx) > Math.abs(dy) * 1.5
                          )
                            changeAngle(dx < 0 ? 1 : -1);
                          touchStart.current = null;
                        }}
                      >
                        <AnglePhoto
                          key={`${active.id}-${angle}`}
                          image={active.images[angle]}
                          name={active.name}
                        />
                        <span className="dialog-photo-label">
                          {active.images[angle].angle}
                        </span>
                        {active.images.length > 1 && (
                          <div className="angle-controls">
                            <button
                              aria-label="Previous angle"
                              onClick={() =>
                                setAngle(
                                  (angle - 1 + active.images.length) %
                                    active.images.length,
                                )
                              }
                            >
                              <ChevronLeft size={20} />
                            </button>
                            <span>
                              {angle + 1} / {active.images.length}
                            </span>
                            <button
                              aria-label="Next angle"
                              onClick={() =>
                                setAngle((angle + 1) % active.images.length)
                              }
                            >
                              <ChevronRight size={20} />
                            </button>
                          </div>
                        )}
                      </div>
                      {active.images.length > 1 && (
                        <div className="angle-picker">
                          <div className="angle-picker-heading">
                            <span>EXPLORE THIS CUT</span>
                            <small>
                              {active.images.length > 1
                                ? `${active.images.length} available views · swipe or tap`
                                : "1 available photo"}
                            </small>
                          </div>
                          <div
                            role="group"
                            aria-label="Haircut photo angles"
                            className="angle-tabs"
                          >
                            {active.images.map((image, index) => (
                              <button
                                key={`${image.src}-${image.angle}`}
                                onClick={() => setAngle(index)}
                                aria-pressed={index === angle}
                                className={index === angle ? "active" : ""}
                              >
                                <span className="angle-thumbnail">
                                  <AnglePhoto
                                    image={image}
                                    name={active.name}
                                    thumbnail
                                  />
                                </span>
                                <span>{image.angle}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="dialog-detail">
                        <span className="large-style-id">
                          {active.id.replace("-", " — ")}
                        </span>
                        <h2 id="dialog-title">
                          {active.name.toUpperCase()}
                          <span>.</span>
                        </h2>
                        {barberMode ? (
                          <div className="barber-confirmation">
                            <Check size={17} /> Just show this screen to your{" "}
                            {["women", "colours"].includes(
                              active.collection || "",
                            )
                              ? "stylist"
                              : "barber"}
                            .
                          </div>
                        ) : (
                          <>
                            <button
                              className="primary-button"
                              onClick={() => setBarberMode(true)}
                            >
                              {["women", "colours"].includes(
                                active.collection || "",
                              )
                                ? "Show my stylist"
                                : "Show my barber"}{" "}
                              <Expand size={17} />
                            </button>
                            <div className="dialog-actions">
                              <button onClick={() => toggleSave(active)}>
                                <Bookmark
                                  size={16}
                                  fill={
                                    saved.includes(active.id)
                                      ? "currentColor"
                                      : "none"
                                  }
                                />
                                {saved.includes(active.id)
                                  ? "Look saved"
                                  : "Save this look"}
                              </button>
                            </div>
                          </>
                        )}
                        {!barberMode && (
                          <section
                            className="related-section"
                            aria-labelledby="related-title"
                          >
                            <div className="related-heading">
                              <h3 id="related-title">You might also like</h3>
                              <span>Similar cuts. Your choice.</span>
                            </div>
                            <div className="related-looks">
                              {related.map((style) => (
                                <button
                                  key={style.id}
                                  onClick={() => {
                                    openStyle(style);
                                    modalRef.current?.scrollTo({
                                      top: 0,
                                      behavior: "auto",
                                    });
                                  }}
                                  aria-label={`View related ${style.name}`}
                                >
                                  <span className="related-photo">
                                    <AnglePhoto
                                      image={style.images[0]}
                                      name={style.name}
                                      thumbnail
                                    />
                                  </span>
                                  <span>{style.name}</span>
                                </button>
                              ))}
                            </div>
                          </section>
                        )}
                        {active.source.url && (
                          <details className="image-credits">
                            <summary>Image credits</summary>
                            <a
                              href={active.source.url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {active.source.name} <ArrowUpRight size={11} />
                            </a>
                            <p>{active.source.credit}</p>
                          </details>
                        )}
                      </div>
                    </div>
                  </>
                )
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            className="toast"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
          >
            <Check size={17} />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
