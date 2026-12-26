import { Redirect, router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";
import { SkeletonList } from "@/components/Marks";
import {
  Avatar,
  Button,
  Chip,
  Empty,
  Fetched,
  Panel,
  Screen,
  Select,
  Text,
} from "@/components/ui";
import { useRights } from "@/lib/company";
import { itemsOf, useHistory, useRestore, useTeam } from "@/lib/data";
import { fullDay, longDay, timeOf, today } from "@/lib/dates";
import { money, number } from "@/lib/money";
import { useIsWide, useTheme } from "@/lib/theme";
import {
  ACTIONS,
  type Action,
  type Change,
  type HistoryEvent,
  MODULES,
  type Module,
} from "@/lib/types";

/** What the people of the company did in it. Only for its admins. */
export default function History() {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const { seesSettings } = useRights();
  const [module, setModule] = useState<Module | undefined>();
  const [action, setAction] = useState<Action | undefined>();
  const [person, setPerson] = useState(0);
  const people = useTeam(seesSettings).data?.people ?? [];
  const history = useHistory({
    module,
    action,
    person_id: person || undefined,
  });
  const items = itemsOf(history.data);
  const dayOf = ({ created_at }: HistoryEvent) => today(new Date(created_at));
  const days = [...new Set(items.map(dayOf))];
  if (!seesSettings) return <Redirect href="/" />;
  return (
    <Screen
      title={t("nav.history")}
      tip={{ title: t("nav.history"), text: t("history.subtitle") }}
    >
      <Chips
        label={t("history.where")}
        all={MODULES.map((one) => [one, t(`history.modules.${one}`)])}
        chosen={module}
        onChange={setModule}
      />
      <Chips
        label={t("history.what")}
        all={ACTIONS.map((one) => [one, t(`history.actions.${one}`)])}
        chosen={action}
        onChange={setAction}
      />
      {people.length > 1 && (
        <View style={{ maxWidth: wide ? 320 : undefined }}>
          <Select
            label={t("history.who")}
            options={[
              { value: 0, label: t("history.everyone") },
              ...people.map(({ id, name }) => ({ value: id, label: name })),
            ]}
            value={person}
            onChange={setPerson}
          />
        </View>
      )}
      <Fetched query={history} placeholder={<SkeletonList rows={6} />}>
        {() =>
          items.length ? (
            <View
              style={{ gap: 16, opacity: history.isPlaceholderData ? 0.6 : 1 }}
            >
              {days.map((day) => (
                <View key={day} style={{ gap: 8 }}>
                  <Text kind="strong" tone="muted">
                    {longDay(day)}
                  </Text>
                  <Panel style={{ gap: 0, paddingVertical: 2 }}>
                    {items
                      .filter((one) => dayOf(one) === day)
                      .map((one, index) => (
                        <View
                          key={one.id}
                          style={{
                            borderTopWidth: index ? 1 : 0,
                            borderColor: theme.edge,
                          }}
                        >
                          <Line event={one} />
                        </View>
                      ))}
                  </Panel>
                </View>
              ))}
              {history.hasNextPage && (
                <Button
                  label={t("common.showMore")}
                  busy={history.isFetchingNextPage}
                  onPress={() => history.fetchNextPage()}
                />
              )}
            </View>
          ) : (
            <Empty message={t("history.none")} />
          )
        }
      </Fetched>
    </Screen>
  );
}

function Chips<T extends string>({
  label,
  all,
  chosen,
  onChange,
}: {
  label: string;
  all: [T, string][];
  chosen: T | undefined;
  onChange: (one: T | undefined) => void;
}) {
  const { t } = useTranslation();
  return (
    <ScrollView
      horizontal
      accessibilityLabel={label}
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 6 }}
    >
      <Chip
        label={t("history.all")}
        on={!chosen}
        onPress={() => onChange(undefined)}
      />
      {all.map(([value, name]) => (
        <Chip
          key={value}
          label={name}
          on={chosen === value}
          onPress={() => onChange(chosen === value ? undefined : value)}
        />
      ))}
    </ScrollView>
  );
}

const PAGES: Partial<Record<Module, string>> = {
  services: "/services/",
  expenses: "/expenses/",
  partners: "/partners/",
  forms: "/settings/forms/",
};

function Line({ event }: { event: HistoryEvent }) {
  const { t } = useTranslation();
  const restore = useRestore();
  const [busy, setBusy] = useState(false);
  const { module, action, target, target_id, details, source } = event;
  const did =
    `history.did.${module}.${action}` as "history.did.services.created";
  const page = PAGES[module];
  const opens = !!page && !!target_id && action !== "deleted";
  const more = [
    details.total && money(details.total),
    details.date && fullDay(details.date),
    details.role && t(`roles.${details.role}`),
    details.invited_by && t("history.invitedBy", { name: details.invited_by }),
    details.people?.join(", "),
    details.count !== undefined && t("home.count", { count: details.count }),
    details.start &&
      details.end &&
      `${fullDay(details.start)} – ${fullDay(details.end)}`,
    source !== "manual" && t(`history.by.${source}`),
  ].filter(Boolean);
  return (
    <View
      style={{
        flexDirection: "row",
        gap: 12,
        paddingVertical: 12,
      }}
    >
      <Avatar name={event.person_name} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text>
          <Text kind="strong">{event.person_name}</Text>{" "}
          {t(did, {
            defaultValue: t(`history.actions.${action}`),
          })}
        </Text>
        {!!target && target !== event.person_name && (
          <Pressable
            accessibilityRole={opens ? "link" : undefined}
            disabled={!opens}
            onPress={() => router.navigate(`${page}${target_id}` as "/")}
          >
            <Text kind="strong" tone={opens ? "accent" : "ink"}>
              {target}
            </Text>
          </Pressable>
        )}
        {more.length > 0 && (
          <Text kind="small" tone="muted">
            {more.join(" · ")}
          </Text>
        )}
        {details.changes?.map((one) => (
          <What key={one.field + one.before + one.after} change={one} />
        ))}
        {event.can_restore && (
          <View style={{ flexDirection: "row", marginTop: 4 }}>
            <Button
              icon="rotate-ccw"
              label={t("undo.restore")}
              busy={busy}
              onPress={async () => {
                setBusy(true);
                await restore({ kind: module, id: target_id });
                setBusy(false);
              }}
            />
          </View>
        )}
      </View>
      <Text kind="small" tone="muted">
        {timeOf(event.created_at)}
      </Text>
    </View>
  );
}

/** "Km rodado: 60 → 100" */
function What({ change }: { change: Change }) {
  const { t } = useTranslation();
  const say = (value: Change["before"]): string => {
    if (value === null || value === "") return t("history.nothing");
    if (value === true) return t("common.yes");
    if (value === false) return t("common.no");
    switch (change.type) {
      case "money":
        return money(value);
      case "number":
        return number(value);
      case "date":
        return fullDay(value);
      case "status":
        return t(`status.${value as "done"}`);
      case "role":
        return t(`roles.${value as "staff"}`);
      default:
        return change.field === "color"
          ? t(`colors.${value as "blue"}`)
          : value;
    }
  };
  const label =
    change.label ||
    t(`history.fields.${change.field as "status"}`, {
      defaultValue: change.field,
    });
  // Too long to show, such as a table of prices
  const isOnlySaid = change.before === null && change.after === null;
  return (
    <Text kind="small">
      <Text kind="small" tone="muted">
        {label}
        {isOnlySaid ? "" : ": "}
      </Text>
      {!isOnlySaid && `${say(change.before)} → ${say(change.after)}`}
    </Text>
  );
}
