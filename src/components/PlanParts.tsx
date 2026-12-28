import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { usePlans } from "@/lib/data";
import { planName, price } from "@/lib/plan-names";
import {
  type LimitName,
  type Perk,
  isFree,
  priceOf,
  timesOf,
} from "@/lib/plans";
import { number } from "@/lib/money";
import { RADIUS, useIsWide, useTheme } from "@/lib/theme";
import type { Plan } from "@/lib/types";
import { softColor } from "./motion";
import { Icon, Text } from "./ui";

/** Something that comes with a plan. */
export function Check({ children }: { children: string }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <View aria-hidden style={{ paddingTop: 2 }}>
        <Icon name="check" size={17} color={theme.accent} />
      </View>
      <Text style={{ flex: 1 }}>{children}</Text>
    </View>
  );
}

/** Each thing that a plan has, in words. */
export function usePerk(plans: Plan[]) {
  const { t } = useTranslation();
  const count = (name: "people" | "forms" | "payers", many: number) =>
    t(`plans.count.${name}`, { count: many });
  return (perk: Perk): string => {
    switch (perk.is) {
      case "aiTimes":
        return t("plans.perks.aiTimes", {
          times: number(perk.times),
          plan: planName(plans.find(({ id }) => id === perk.base)!),
        });
      case "kinds":
        return t("plans.perks.kinds", {
          forms: count("forms", perk.forms),
          payers: count("payers", perk.payers),
        });
      case "size":
        return t("plans.perks.size", {
          people: count("people", perk.people),
          forms: count("forms", perk.forms),
          payers: count("payers", perk.payers),
        });
      case "people":
      case "connections":
      case "history":
      case "support":
        return t(`plans.perks.${perk.is}`, { count: perk.count });
      default:
        return t(`plans.perks.${perk.is}`);
    }
  };
}

export type Compared = LimitName | "ai" | "history" | "support" | "price";

/** One limit of one plan, as short as it fits in a table. */
export function useLimitText(plans: Plan[]) {
  const { t } = useTranslation();
  // Who shows a price already asked for them
  const currency = usePlans(false).data?.currency ?? "BRL";
  return (name: Compared, plan: Plan): string => {
    const amount = plan.limits[name] ?? 0;
    switch (name) {
      case "ai": {
        const times = timesOf(plan, plans);
        return times === null ? t("plans.limits.little") : `${number(times)}x`;
      }
      case "history":
        return t("plans.limits.days", { count: plan.limits.history_days ?? 0 });
      case "support": {
        const days = plan.limits.support_days ?? 0;
        return days
          ? t("plans.limits.workDays", { count: days })
          : t("plans.limits.noDeadline");
      }
      case "price":
        return price(isFree(plan) ? 0 : priceOf(plan, 1), currency);
      default:
        return amount ? number(amount) : "–";
    }
  };
}

/** The limits of some plans, side by side. */
export function LimitTable({
  plans,
  shown,
  names,
  marked,
}: {
  /** All of them, to compare the use of the AI */
  plans: Plan[];
  shown: Plan[];
  names: Compared[];
  marked?: string;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const say = useLimitText(plans);
  const isMany = shown.length > 2;
  // On a phone, four of them only fit with the name of each limit over them
  const isTight = isMany && !wide;
  const cell = {
    flex: 1,
    paddingVertical: isTight ? 6 : 10,
    paddingHorizontal: isTight ? 3 : 10,
    justifyContent: "center",
  } as const;
  const chosen = { backgroundColor: theme.accentSoft };
  const nameCell = isTight
    ? ({ width: "100%", paddingHorizontal: 3, paddingTop: 8 } as const)
    : { ...cell, flex: 1.5 };
  return (
    <View
      role="table"
      style={{
        borderRadius: RADIUS.control,
        backgroundColor: isMany ? undefined : theme.sunken,
        paddingHorizontal: isMany ? 0 : 6,
      }}
    >
      <View role="row" style={{ flexDirection: "row" }}>
        {!isTight && (
          <View role="columnheader" style={nameCell}>
            <Text kind="strong">{isMany ? t("plans.limits.title") : ""}</Text>
          </View>
        )}
        {shown.map((plan) => (
          <View
            role="columnheader"
            key={plan.id}
            style={[cell, !isTight && plan.id === marked && chosen]}
          >
            <Text
              kind="strong"
              numberOfLines={1}
              tone={isTight && plan.id === marked ? "accent" : "ink"}
              style={isTight && { fontSize: 13 }}
            >
              {planName(plan)}
            </Text>
          </View>
        ))}
      </View>
      {names.map((name) => (
        <View
          role="row"
          key={name}
          style={{
            flexDirection: "row",
            flexWrap: isTight ? "wrap" : undefined,
            borderTopWidth: 1,
            borderColor: theme.edge,
          }}
        >
          <View role="rowheader" style={nameCell}>
            <Text kind={isTight ? "small" : "body"} tone="muted">
              {t(`plans.limits.${name}`)}
            </Text>
          </View>
          {shown.map((plan, index) => (
            <View
              role="cell"
              key={plan.id}
              style={[cell, !isTight && plan.id === marked && chosen]}
            >
              <Text
                kind={
                  isTight ? "small" : !isMany && index === 1 ? "strong" : "body"
                }
                tone={isTight && plan.id === marked ? "accent" : "ink"}
              >
                {say(name, plan)}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** One of some options that need more than a word. */
export function RadioCard({
  title,
  text,
  end,
  tag,
  isChosen,
  onPress,
}: {
  title: string;
  text: string;
  end?: string;
  /** A short word about it, at its side */
  tag?: string;
  isChosen: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={[title, text, tag, end].filter(Boolean).join(". ")}
      aria-checked={isChosen}
      onPress={onPress}
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          minHeight: 60,
          padding: 12,
          borderRadius: RADIUS.panel,
          borderWidth: 2,
          borderColor: isChosen ? theme.accent : theme.edge,
          backgroundColor: isChosen ? theme.accentSoft : theme.surface,
        },
        softColor,
      ]}
    >
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 10,
          borderWidth: 2,
          borderColor: isChosen ? theme.accent : theme.muted,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {isChosen && (
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor: theme.accent,
            }}
          />
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text kind="strong">{title}</Text>
        <Text kind="small" tone="muted">
          {text}
        </Text>
      </View>
      {tag && (
        <View
          style={{
            paddingHorizontal: 9,
            paddingVertical: 3,
            borderRadius: 9,
            backgroundColor: isChosen ? theme.surface : theme.sunken,
          }}
        >
          <Text kind="small">{tag}</Text>
        </View>
      )}
      {end && <Text kind="figure">{end}</Text>}
    </Pressable>
  );
}
