import i18n from "@/i18n";
import type { FeatureRules } from "./types";

export const rulesOf = ({
  enabled,
  rollout,
  percentage,
  users,
  excluded_users,
}: FeatureRules): FeatureRules => ({
  enabled,
  rollout,
  percentage,
  users,
  excluded_users,
});

/** Who has a feature, in a few words. */
export function whoHas(rules: FeatureRules): string {
  if (!rules.enabled) return i18n.t("features.off");
  const who = whoIsIn(rules);
  const count = rules.excluded_users.length;
  return count ? i18n.t("features.except", { who, count }) : who;
}

function whoIsIn({ rollout, percentage, users }: FeatureRules): string {
  if (rollout === "everyone") return i18n.t("features.onEveryone");
  const groups = [
    rollout === "percentage" &&
      i18n.t("features.shareOf", { share: percentage }),
    users.length > 0 && i18n.t("features.chosenCount", { count: users.length }),
  ].filter((group) => group !== false);
  if (!groups.length) return i18n.t("features.onNobody");
  const [one, other] = groups;
  return i18n.t("features.onSome", {
    groups: other ? i18n.t("features.both", { one, other }) : one,
  });
}
