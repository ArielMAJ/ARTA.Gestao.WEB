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
import { LongList } from "@/components/LongList";
import { SkeletonList } from "@/components/Marks";
import { What } from "@/components/What";
import { Avatar, Button, Empty, Fetched, Screen, Text } from "@/components/ui";
import { useRights } from "@/lib/company";
import { itemsOf, useHistory, useRestore, useTeam } from "@/lib/data";
import { fullDay, longDay, timeOf, today } from "@/lib/dates";
import { useKeptList } from "@/lib/kept-list";
import { money } from "@/lib/money";
import { RADIUS, useTheme } from "@/lib/theme";
import type { HistoryEvent, Module } from "@/lib/types";

/** What the people of the company did in it. Only for its admins. */
export default function History() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { seesSettings, isAdmin } = useRights();
  const [chosen, choose, place] = useKeptList(NOTHING);
  const people = useTeam(seesSettings).data?.people ?? [];
  const history = useHistory(toFilters(chosen));
  const items = itemsOf(history.data);
  const dayOf = ({ created_at }: HistoryEvent) => today(new Date(created_at));
  if (!seesSettings) return <Redirect href="/settings" />;
  return (
    <Screen
      title={t("settings.areas.history")}
      tip={{ title: t("settings.areas.history"), text: t("history.subtitle") }}
      actions={isAdmin && <AskAi about="history" />}
    >
      <HistoryFilters
        chosen={chosen}
        onChange={choose}
        people={people}
        count={
          history.isPlaceholderData
            ? undefined
            : (history.data?.pages[0]?.count ?? undefined)
        }
      />
      <Fetched query={history} placeholder={<SkeletonList rows={6} />}>
        {() =>
          items.length ? (
            <View style={{ opacity: history.isPlaceholderData ? 0.6 : 1 }}>
              <LongList items={items} pages={history} place={place} gap={0}>
                {(one, before, after) => {
                  const day = dayOf(one);
                  const isFirst = !before || dayOf(before) !== day;
                  const isLast = !after || dayOf(after) !== day;
                  return (
                    <>
                      {isFirst && (
                        <Text
                          kind="strong"
                          tone="muted"
                          style={{
                            marginTop: before ? 16 : 0,
                            marginBottom: 8,
                          }}
                        >
                          {longDay(day)}
                        </Text>
                      )}
                      <View
                        style={{
                          paddingHorizontal: 16,
                          paddingTop: isFirst ? 2 : 0,
                          paddingBottom: isLast ? 2 : 0,
                          backgroundColor: theme.surface,
                          borderColor: theme.edge,
                          borderLeftWidth: 1,
                          borderRightWidth: 1,
                          borderTopWidth: isFirst ? 1 : 0,
                          borderBottomWidth: isLast ? 1 : 0,
                          borderTopLeftRadius: isFirst ? RADIUS.panel : 0,
                          borderTopRightRadius: isFirst ? RADIUS.panel : 0,
                          borderBottomLeftRadius: isLast ? RADIUS.panel : 0,
                          borderBottomRightRadius: isLast ? RADIUS.panel : 0,
                        }}
                      >
                        <View
                          style={{
                            borderTopWidth: isFirst ? 0 : 1,
                            borderColor: theme.edge,
                          }}
                        >
                          <Line event={one} />
                        </View>
                      </View>
                    </>
                  );
                }}
              </LongList>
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
  const who = event.by_support
    ? t("history.bySupport", { name: event.person_name })
    : event.person_name;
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
    details.can_change !== undefined &&
      t(details.can_change ? "history.couldChange" : "history.onlyLooked"),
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
      <Avatar name={event.by_support ? "ARTA" : event.person_name} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text>
          <Text kind="strong">{who}</Text>{" "}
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
