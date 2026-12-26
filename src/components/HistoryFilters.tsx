import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import type { HistoryFilters as Filters } from "@/lib/data";
import { daysFrom, fullDay, readDay, today } from "@/lib/dates";
import { RADIUS, useIsWide, useTheme } from "@/lib/theme";
import {
  ACTIONS,
  ACTIONS_OF,
  type Action,
  MODULES,
  type Module,
  type TeamPerson,
} from "@/lib/types";
import { DateField } from "./DateField";
import { Button, Icon, Panel, Row, Select, Sheet, Text } from "./ui";

const PERIODS = ["all", "today", "week", "month", "custom"] as const;
type Period = (typeof PERIODS)[number];

export interface Chosen {
  module: Module | "";
  action: Action | "";
  person: number;
  period: Period;
  /** As they are written, only when the period is chosen by hand */
  from: string;
  to: string;
}
export const NOTHING: Chosen = {
  module: "",
  action: "",
  person: 0,
  period: "all",
  from: "",
  to: "",
};

/** What the API takes. A date that isn't whole yet doesn't filter. */
export function toFilters(chosen: Chosen): Filters {
  const { module, action, person, period, from, to } = chosen;
  const now = today();
  const start = {
    all: null,
    today: now,
    week: daysFrom(now, -6),
    month: daysFrom(now, -29),
    custom: readDay(from),
  }[period];
  const end = period === "custom" ? readDay(to) : null;
  return {
    module: module || undefined,
    action: action || undefined,
    person_id: person || undefined,
    start: start ?? undefined,
    end: end ?? undefined,
  };
}

interface Props {
  chosen: Chosen;
  onChange: (chosen: Chosen) => void;
  people: TeamPerson[];
  /** How many were found, while it isn't looking */
  count?: number;
}

/**
 * On a computer all of them are visible. On a phone they are behind one button, and only
 * the ones in use show, each with a way to take it off.
 */
export function HistoryFilters(props: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const [isOpen, setIsOpen] = useState(false);
  const { chosen, onChange, people, count } = props;
  const { module, action, person, period, from, to } = chosen;
  const set = (next: Partial<Chosen>) => onChange({ ...chosen, ...next });

  const days = [from, to].map((text) => {
    const day = readDay(text);
    return day ? fullDay(day) : "…";
  });
  const inUse = [
    period !== "all" && {
      name:
        period === "custom" ? days.join(" – ") : t(`history.periods.${period}`),
      off: { period: "all", from: "", to: "" } as const,
    },
    module && {
      name: t(`history.modules.${module}`),
      off: { module: "" } as const,
    },
    action && {
      name: t(`history.actions.${action}`),
      off: { action: "" } as const,
    },
    person && {
      name: people.find(({ id }) => id === person)?.name ?? "",
      off: { person: 0 },
    },
  ].filter((one) => !!one);
  const total =
    count === undefined ? "" : t("history.count", { count: count ?? 0 });

  if (wide) {
    return (
      <Panel>
        <Fields {...props} />
        <Row style={{ justifyContent: "space-between", minHeight: 40 }}>
          <Text tone="muted" accessibilityLiveRegion="polite">
            {total}
          </Text>
          {inUse.length > 0 && (
            <Button
              icon="x"
              label={t("history.clear")}
              onPress={() => onChange(NOTHING)}
            />
          )}
        </Row>
      </Panel>
    );
  }
  return (
    <View style={{ gap: 8 }}>
      <Row style={{ justifyContent: "space-between" }}>
        <Text tone="muted" accessibilityLiveRegion="polite">
          {total}
        </Text>
        <Button
          icon="sliders"
          label={
            inUse.length
              ? `${t("history.filters")} (${inUse.length})`
              : t("history.filters")
          }
          onPress={() => setIsOpen(true)}
        />
      </Row>
      {inUse.length > 0 && (
        <Row wrap>
          {inUse.map(({ name, off }) => (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={t("history.remove", { name })}
              onPress={() => set(off)}
              hitSlop={4}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                minHeight: 36,
                paddingHorizontal: 12,
                borderRadius: RADIUS.panel,
                backgroundColor: theme.accentSoft,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text kind="small">{name}</Text>
              <Icon name="x" size={14} />
            </Pressable>
          ))}
        </Row>
      )}
      <Sheet
        open={isOpen}
        title={t("history.filters")}
        onClose={() => setIsOpen(false)}
        footer={
          <Row>
            <Button
              roomy
              label={t("history.clear")}
              disabled={!inUse.length}
              onPress={() => onChange(NOTHING)}
            />
            <View style={{ flex: 1 }}>
              <Button
                roomy
                kind="main"
                label={t("history.show", { count: count ?? 0 })}
                busy={count === undefined}
                onPress={() => setIsOpen(false)}
              />
            </View>
          </Row>
        }
      >
        <Fields {...props} />
      </Sheet>
    </View>
  );
}

/** Each one says what it filters, and so does each of its options. */
function Fields({ chosen, onChange, people }: Props) {
  const { t } = useTranslation();
  const wide = useIsWide();
  const { module, action, person, period, from, to } = chosen;
  const set = (next: Partial<Chosen>) => onChange({ ...chosen, ...next });
  const actions = module ? ACTIONS_OF[module] : ACTIONS;
  const each = { flexGrow: 1, flexBasis: wide ? 170 : ("100%" as const) };
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      <View style={each}>
        <Select
          label={t("history.when")}
          tip={{ title: t("history.when"), text: t("history.whenTip") }}
          options={PERIODS.map((value) => ({
            value,
            label: t(`history.periods.${value}`),
            hint: value === "custom" ? t("history.customHint") : undefined,
          }))}
          value={period}
          onChange={(value) => set({ period: value })}
        />
      </View>
      {period === "custom" &&
        (["from", "to"] as const).map((key) => (
          <View
            key={key}
            style={{ flexGrow: 1, flexBasis: wide ? 150 : "44%" }}
          >
            <DateField
              label={t(`history.${key}`)}
              value={key === "from" ? from : to}
              onChange={(text) => set({ [key]: text })}
            />
          </View>
        ))}
      <View style={each}>
        <Select<Module | "">
          label={t("history.where")}
          tip={{ title: t("history.where"), text: t("history.whereTip") }}
          options={[
            { value: "", label: t("history.all") },
            ...MODULES.map((value) => ({
              value,
              label: t(`history.modules.${value}`),
              hint: t(`history.modulesHint.${value}`),
            })),
          ]}
          value={module}
          onChange={(value) =>
            set({
              module: value,
              // One that doesn't happen there would find nothing
              action:
                value && action && !ACTIONS_OF[value].includes(action)
                  ? ""
                  : action,
            })
          }
        />
      </View>
      <View style={each}>
        <Select<Action | "">
          label={t("history.what")}
          tip={{ title: t("history.what"), text: t("history.whatTip") }}
          options={[
            { value: "", label: t("history.all") },
            ...actions.map((value) => ({
              value,
              label: t(`history.actions.${value}`),
              hint: t(`history.actionsHint.${value}`),
            })),
          ]}
          value={action}
          onChange={(value) => set({ action: value })}
        />
      </View>
      {people.length > 1 && (
        <View style={each}>
          <Select
            label={t("history.who")}
            tip={{ title: t("history.who"), text: t("history.whoTip") }}
            options={[
              { value: 0, label: t("history.everyone") },
              ...people.map(({ id, name, email }) => ({
                value: id,
                label: name,
                hint: email,
              })),
            ]}
            value={person}
            onChange={(value) => set({ person: value })}
          />
        </View>
      )}
    </View>
  );
}
