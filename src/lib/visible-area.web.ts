import { useEffect, useState } from "react";

const measure = () => {
  const area = window.visualViewport;
  return area ? { top: area.offsetTop, height: area.height } : null;
};

/**
 * The part of the screen that is really seen. Browsers don't tell the page about the
 * keyboard, and on iPhones something at the bottom can be under it or under their bars.
 */
export function useVisibleArea(isOn: boolean) {
  const [area, setArea] = useState(measure);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!isOn || !viewport) return;
    const update = () => setArea(measure());
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [isOn]);
  return area;
}
