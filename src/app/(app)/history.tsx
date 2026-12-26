import { Redirect, router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import {
  HistoryFilters,
  NOTHING,
  toFilters,
} from "@/components/HistoryFilters";
import { AskAi } from "@/components/AdjustWithAi";
import { SkeletonList } from "@/components/Marks";
import { What } from "@/components/What";
import {
  Avatar,
  Button,
  Empty,
  Fetched,
  Panel,
  Screen,
  Text,
} from "@/components/ui";
import { useRights } from "@/lib/company";
import { itemsOf, useHistory, useRestore, useTeam } from "@/lib/data";
import { fullDay, longDay, timeOf, today } from "@/lib/dates";
import { money } from "@/lib/money";
import { useTheme } from "@/lib/theme";
import type { HistoryEvent, Module } from "@/lib/types";

/** What the people of the company did in it. Only for its admins. */
export default function History() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { seesSettings, isAdmin } = useRights();
  const [chosen, setChosen] = useState(NOTHING);
  const people = useTeam(seesSettings).data?.people ?? [];
  const history = useHistory(toFilters(chosen));
  const items = itemsOf(history.data);
  const dayOf = ({ created_at }: HistoryEvent) => today(new Date(created_at));
  const days = [...new Set(items.map(dayOf))];
  if (!seesSettings) return <Redirect href="/settings" />;
  return (
    <Screen
      title={t("settings.areas.history")}
      tip={{ title: t("settings.areas.history"), text: t("history.subtitle") }}
      actions={isAdmin && <AskAi isShort about="history" />}
    >
      <HistoryFilters
        chosen={chosen}
        onChange={setChosen}
        people={people}
        count={
          history.isPlaceholderData ? undefined : history.data?.pages[0]?.count
        }
      />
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
