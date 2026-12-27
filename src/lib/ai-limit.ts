import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { untilThen } from "./dates";
import { useFeature } from "./me";
import { type Stopped, planLimit } from "./plan-limit";

/**
 * For what the AI refused. When a limit of the plan ended, it opens the way to go on and
 * gives the text that stays in the page. Null when it was something else.
 */
export function useAiLimit(): (stopped?: Stopped) => string | null {
  const { t } = useTranslation();
  const hasPlans = useFeature("plans");
  return useCallback(
    (stopped) => {
      if (!hasPlans || !stopped) return null;
      planLimit.show(stopped);
      const { resets_at } = stopped;
      return `${t(`limits.over.${stopped.stopped}`)}. ${
        resets_at
          ? t("limits.overText", { when: untilThen(resets_at) })
          : t("limits.overPlain")
      }`;
    },
    [hasPlans, t]
  );
}
