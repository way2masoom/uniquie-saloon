import { useEffect, useState } from "react";
const examples = [
  "Low fade",
  "Mid taper",
  "Curly hair",
  "Textured crop",
  "Crew cut",
];
export function useSearchHint(enabled: boolean): string {
  const [text, setText] = useState(examples[0]);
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
      characters = examples[0].length,
      deleting = true;
    let timer: ReturnType<typeof setTimeout>;
    setText(examples[0]);
    const tick = () => {
      if (deleting) {
        characters--;
        setText(examples[index].slice(0, characters));
        if (characters === 0) {
          deleting = false;
          index = (index + 1) % examples.length;
          timer = setTimeout(tick, 300);
        } else timer = setTimeout(tick, 45);
      } else {
        characters++;
        setText(examples[index].slice(0, characters));
        if (characters === examples[index].length) {
          deleting = true;
          timer = setTimeout(tick, 1800);
        } else timer = setTimeout(tick, 85);
      }
    };
    timer = setTimeout(tick, 2000);
    return () => clearTimeout(timer);
  }, [enabled, reducedMotion]);
  return reducedMotion ? examples[0] : text;
}
