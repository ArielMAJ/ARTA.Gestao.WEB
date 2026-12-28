import { useTranslation } from "react-i18next";
import { useRights } from "./company";
import { availableOf, nearest, stopOf } from "./credits";
import {
  useCategories,
  useCredits,
  useForms,
  useLastActions,
  usePlan,
  usePartners,
  useSettings,
  useTeam,
} from "./data";
import { shortDay, timeOf, today } from "./dates";
import { number } from "./money";
import { planName } from "./plan-names";
import type { Area } from "./places";
import type { Credits } from "./types";

export interface Fact {
  text: string;
  /** Something that is left to do there */
  isMissing?: boolean;
}

/** "21:40" of today, or the day */
export const whenOf = (iso: string): string => {
  const day = today(new Date(iso));
  return day === today() ? timeOf(iso) : shortDay(day);
};

/**
 * A few words about what each part of the company has now. Only of the ones that this
 * person can open, and nothing until it is known.
 */
export function useAreaFacts(areas: Area[]): Partial<Record<Area, Fact>> {
  const { t } = useTranslation();
  const { seesSettings } = useRights();
  const partners = usePartners().data;
  const forms = useForms().data;
  const categories = useCategories().data;
  const settings = useSettings(seesSettings).data;
  const team = useTeam(areas.includes("team")).data;
  const credits = useCredits(areas.includes("usage")).data;
  const plan = usePlan(areas.includes("plan")).data;
  const actions = useLastActions(areas.includes("history")).data;

  const count = (all?: unknown[]): Fact | undefined =>
    all && { text: number(all.length) };
  const last = actions?.items[0]?.created_at;
  /** How much was used, and never what it is worth */
  const usageOf = (all: Credits): Fact | undefined => {
    if (all.unlimited) return { text: t("credits.unlimited") };
    if (all.allowance > 0) {
      return {
        text: t("limits.used", { share: nearest(all).share }),
        isMissing: !!stopOf(all),
      };
    }
    return all.currency
      ? undefined
      : { text: t("credits.left", { count: availableOf(all) }) };
  };
  return {
    partners: count(partners?.filter((one) => !one.archived_at)),
    forms: count(forms?.filter((one) => !one.archived)),
    categories: count(categories?.filter((one) => !one.archived)),
    vocabulary: settings && {
      text: t(
        settings.vocabulary.trim()
          ? "settings.facts.filled"
          : "settings.facts.empty"
      ),
      isMissing: !settings.vocabulary.trim(),
    },
    team: team && {
      text: team.invitations.length
        ? t("settings.facts.invites", { count: team.invitations.length })
        : t("settings.facts.people", { count: team.people.length }),
      isMissing: team.invitations.length > 0,
    },
    usage: credits && usageOf(credits),
    plan: plan && {
      text: planName(plan.plan),
      isMissing: plan.status === "late",
    },
    history: last
      ? {
          text:
            today(new Date(last)) === today()
              ? t("settings.facts.today", { time: timeOf(last) })
              : whenOf(last),
        }
      : undefined,
  };
}
