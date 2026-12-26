import { router, useLocalSearchParams } from "expo-router";
import { useDeferredValue, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";
import { QuickAdd } from "@/components/Add";
import { AskAi } from "@/components/AdjustWithAi";
import { SkeletonList, aligned } from "@/components/Marks";
import { MonthPicker } from "@/components/MonthPicker";
import { ServiceCard } from "@/components/ServiceCard";
import { Download } from "@/components/Download";
import { Reveal } from "@/components/motion";
import {
  Button,
  Chip,
  ConfirmSheet,
  Empty,
  Fetched,
  Field,
  Row,
  Screen,
  Text,
  Toggle,
} from "@/components/ui";
import { useRights } from "@/lib/company";
import { itemsOf, useChange, useForms, useServices } from "@/lib/data";
import { lastDay, longDay, thisMonth } from "@/lib/dates";
import { money } from "@/lib/money";
import { STATUSES, type Status } from "@/lib/types";

export default function Services() {
  const { t } = useTranslation();
  const { canWrite, changesAll } = useRights();
  const asked = useLocalSearchParams<{ status?: string }>().status;
  const [status, setStatus] = useState<Status | "">(
    STATUSES.find((one) => one === asked) ?? ""
  );
  const [search, setSearch] = useState("");
  const [month, setMonth] = useState(thisMonth());
  // What still waits for something can be of any month
  const [byMonth, setByMonth] = useState(!asked);
  const text = useDeferredValue(search.trim());
  const forms = useForms().data ?? [];
  const period = byMonth
    ? { start: `${month}-01`, end: lastDay(month) }
    : { start: undefined, end: undefined };
  const services = useServices({ status, search: text, ...period });
  const items = itemsOf(services.data);
  const first = services.data?.pages[0];
  const days = [...new Set(items.map(({ date }) => date))];
  const [marking, setMarking] = useState(false);
  const next = status === "done" ? "billed" : "paid";
  const mark = useChange<void, { changed: number }>(() => [
    "services/mark-all",
    { method: "POST", query: { before: status, after: next } },
  ]);

  return (
    <Screen
      title={t("nav.services")}
      actions={canWrite && <AskAi isShort about="services" />}
      main={
        canWrite
          ? {
              icon: "plus",
              label: t("services.add"),
              onPress: () => router.navigate("/services/new"),
            }
          : undefined
      }
    >
      <Field
        name={t("services.search")}
        placeholder={t("services.search")}
        value={search}
        onChangeText={setSearch}
        returnKeyType="search"
        autoCorrect={false}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 6 }}
      >
        <Chip
          label={t("services.all")}
          on={!status}
          onPress={() => setStatus("")}
        />
        {STATUSES.map((one) => (
          <Chip
            key={one}
            label={t(`status.${one}`)}
            on={status === one}
            onPress={() => setStatus(one)}
          />
        ))}
      </ScrollView>
      <Row wrap gap={12}>
        <Toggle
          label={t("services.byMonth")}
          value={byMonth}
          onChange={setByMonth}
        />
        {byMonth && <MonthPicker month={month} onChange={setMonth} />}
      </Row>
      <Fetched query={services} placeholder={<SkeletonList rows={6} />}>
        {() =>
          !items.length ? (
            <Empty
              title={t(text || status ? "services.noneFound" : "services.none")}
              message={t(
                text || status ? "services.noneFoundText" : "services.noneText"
              )}
            >
              {canWrite && !text && !status && (
                <View style={{ alignSelf: "stretch" }}>
                  <QuickAdd />
                </View>
              )}
            </Empty>
          ) : (
            <View
              style={{ gap: 16, opacity: services.isPlaceholderData ? 0.6 : 1 }}
            >
              <Row wrap style={{ justifyContent: "space-between" }}>
                <Text tone="muted">
                  {t("home.count", { count: first?.count ?? 0 })}
                  {": "}
                  <Text kind="figure" style={aligned}>
                    {money(first?.total ?? 0)}
                  </Text>
                </Text>
                <Row wrap>
                  {changesAll &&
                    !byMonth &&
                    !text &&
                    (status === "done" || status === "billed") && (
                      <Button
                        icon={status === "done" ? "send" : "check-circle"}
                        label={t(
                          status === "done"
                            ? "services.billAll"
                            : "services.payAll"
                        )}
                        onPress={() => setMarking(true)}
                      />
                    )}
                  {byMonth && <Download kind="services" month={month} />}
                </Row>
              </Row>
              {days.map((day) => (
                <View key={day} style={{ gap: 8 }}>
                  <Text kind="strong" tone="muted">
                    {longDay(day)}
                  </Text>
                  {items
                    .filter(({ date }) => date === day)
                    .map((service) => (
                      <ServiceCard
                        key={service.id}
                        service={service}
                        form={forms.find(({ id }) => id === service.form_id)}
                        onPress={() =>
                          router.navigate(`/services/${service.id}`)
                        }
                      />
                    ))}
                </View>
              ))}
              <Reveal open={!!services.hasNextPage} gap={16}>
                <Button
                  label={t("common.showMore")}
                  busy={services.isFetchingNextPage}
                  onPress={() => services.fetchNextPage()}
                />
              </Reveal>
            </View>
          )
        }
      </Fetched>
      <ConfirmSheet
        open={marking}
        title={t(status === "done" ? "services.billAll" : "services.payAll")}
        message={t("services.markAllText", {
          count: first?.count ?? 0,
          total: money(first?.total ?? 0),
          status: t(`status.${next}`),
        })}
        action={t("common.confirm")}
        busy={mark.isPending}
        onConfirm={() =>
          mark.mutate(undefined, { onSettled: () => setMarking(false) })
        }
        onClose={() => setMarking(false)}
      />
    </Screen>
  );
}
