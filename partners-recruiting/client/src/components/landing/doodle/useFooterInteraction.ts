import React from "react";

export function useFooterInteraction(interactive: boolean) {
  const [talking, setTalking] = React.useState(-1);
  const [hopping, setHopping] = React.useState(-1);
  const talkTimer = React.useRef(0);

  React.useEffect(() => () => window.clearTimeout(talkTimer.current), []);

  const poke = (c: number) => {
    if (!interactive) return;
    setTalking(c);
    setHopping(-1);
    requestAnimationFrame(() => setHopping(c));
    window.clearTimeout(talkTimer.current);
    talkTimer.current = window.setTimeout(() => {
      setTalking(-1);
      setHopping(-1);
    }, 2600);
  };

  const toTop = (reduced: boolean) => {
    if (typeof window === "undefined") return;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
  };

  return { talking, hopping, poke, toTop };
}
