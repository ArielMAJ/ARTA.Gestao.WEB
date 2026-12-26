import { useEffect, useState } from "react";
import { useCompany } from "./company";
import { thisMonth } from "./dates";
import { type HomeShape, readShape, shapeOf } from "./home-shape";
import { useSession } from "./session";
import { settings } from "./settings-storage";
import type { Overview } from "./types";

/**
 * How the home page was the last time in this device, so that it loads with the size that
 * it will have. Undefined for the moment that it takes to be read.
 */
export function useHomeShape(data?: Overview): HomeShape | undefined {
  const { account } = useSession();
  const { id } = useCompany();
  const key = `gestao.home.${account}.${id}`;
  const [known, setKnown] = useState<{ key: string; shape: HomeShape }>();
  useEffect(() => {
    let isOver = false;
    settings
      .read(key)
      .catch(() => null)
      .then((text) => {
        if (!isOver) setKnown({ key, shape: readShape(text) });
      });
    return () => {
      isOver = true;
    };
  }, [key]);
  // It always opens in this month
  const text =
    data?.month === thisMonth() ? JSON.stringify(shapeOf(data)) : undefined;
  useEffect(() => {
    if (text) settings.save(key, text).catch(() => null);
  }, [key, text]);
  return known?.key === key ? known.shape : undefined;
}
