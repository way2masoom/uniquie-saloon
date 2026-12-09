import { useEffect, useState } from "react";
const examples = [
  "Low fade",
  "Mid taper",
  "Curly hair",
  "Textured crop",
  "Crew cut",
];
export function useSearchHint(
  enabled: boolean,
  suggestions: readonly string[] = examples,
): string {
  const [text, setText] = useState(suggestions[0]);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    preference.addEventListener("change", update);
    update();
    return () => preference.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!enabled || reducedMotion) return;
    let index = 0,
      characters = suggestions[0].length,
      deleting = true;
    let timer: ReturnType<typeof setTimeout>;
    setText(suggestions[0]);
    const tick = () => {
      if (deleting) {
        characters--;
        setText(suggestions[index].slice(0, characters));
        if (characters === 0) {
          deleting = false;
          index = (index + 1) % suggestions.length;
          timer = setTimeout(tick, 300);
        } else timer = setTimeout(tick, 45);
      } else {
        characters++;
        setText(suggestions[index].slice(0, characters));
        if (characters === suggestions[index].length) {
          deleting = true;
          timer = setTimeout(tick, 1800);
        } else timer = setTimeout(tick, 85);
      }
    };
    timer = setTimeout(tick, 2000);
    return () => clearTimeout(timer);
  }, [enabled, reducedMotion, suggestions]);
  return reducedMotion ? suggestions[0] : text;
}
