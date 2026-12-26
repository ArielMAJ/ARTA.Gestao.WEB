import { router } from "expo-router";
import { useDeferredValue, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { showCnpj } from "@/lib/cnpj";
import { useCompanies } from "@/lib/company";
import {
  useAdminChange,
  useAiQuality,
  useAllCompanies,
  useCreditRules,
  useTotals,
} from "@/lib/data";
import { onlyOnce } from "@/lib/parts";
import { worth } from "@/lib/credits";
import { number } from "@/lib/money";
import { useTheme } from "@/lib/theme";
import type { AdminCompany } from "@/lib/types";
import { CompanyCredits } from "./CreditPanels";
import { More } from "./LongList";
import { SkeletonList, aligned } from "./Marks";
import { Button, Fetched, Field, Panel, Row, Text, Toggle } from "./ui";
import { Failed } from "./Toasts";

export function TotalsPanel() {
  const { t } = useTranslation();
  const totals = useTotals();
  return (
    <Fetched query={totals} placeholder={<SkeletonList rows={1} />}>
      {(data) => (
        <Panel style={{ flexDirection: "row", flexWrap: "wrap", gap: 28 }}>
          {(
            [
              "companies",
              "people",
              "active_people",
              "services",
              "services_by_ai",
            ] as const
          ).map((key) => (
            <View key={key} style={{ gap: 2 }}>
              <Text tone="muted">{t(`platform.totals.${key}`)}</Text>
              <Text kind="figure" style={{ fontSize: 24, lineHeight: 30 }}>
                {number(data[key])}
              </Text>
            </View>
          ))}
        </Panel>
      )}
    </Fetched>
  );
}

const dollars = (value: number) =>
  `US$ ${value.toFixed(value < 0.1 && value > 0 ? 4 : 2)}`;

/** What the models cost, how fast they are and how right they were. */
export function AiPanel() {
  const { t } = useTranslation();
  const theme = useTheme();
  const quality = useAiQuality();
  return (
    <Fetched query={quality} placeholder={<SkeletonList rows={2} />}>
      {(data) => (
        <Panel>
          <Text kind="heading">{t("platform.ai")}</Text>
          <Text tone="muted">{t("platform.aiText", { days: data.days })}</Text>
          {!data.models.length && <Text>{t("platform.noUse")}</Text>}
          {data.models.map((one) => (
            <View
              key={one.task + one.model}
              style={{
                gap: 6,
                paddingTop: 10,
                borderTopWidth: 1,
                borderColor: theme.edge,
              }}
            >
              <Text kind="strong">
                {t(`platform.tasks.${one.task as "capture"}`, {
                  defaultValue: one.task,
                })}
                {": "}
                {one.model}
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  columnGap: 22,
                  rowGap: 8,
                }}
              >
                {(
                  [
                    ["calls", number(one.calls)],
                    ["cost", dollars(one.cost_usd)],
                    ["costEach", dollars(one.cost_per_call)],
                    ["half", `${number((one.p50_ms / 1000).toFixed(1))} s`],
                    ["slow", `${number((one.p95_ms / 1000).toFixed(1))} s`],
                    ["speed", number((one.tokens_per_second ?? 0).toFixed(0))],
                    ["failed", `${number((one.failed * 100).toFixed(1))}%`],
                    ["fallback", `${number((one.fallback * 100).toFixed(1))}%`],
                  ] as const
                ).map(([key, value]) => (
                  <View key={key}>
                    <Text kind="small" tone="muted">
                      {t(`platform.metrics.${key}`)}
                    </Text>
                    <Text kind="figure" style={aligned}>
                      {value}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ))}
          {data.reviewed > 0 && (
            <>
              <Text kind="strong">
                {t("platform.untouched", {
                  share: number(
                    ((data.untouched / data.reviewed) * 100).toFixed(0)
                  ),
                  count: data.reviewed,
                })}
              </Text>
              <Text kind="small" tone="muted">
                {t("platform.corrected")}
              </Text>
              {data.fields
                .filter(({ corrected }) => corrected)
                .slice(0, 8)
                .map(({ name, read, corrected }) => (
                  <Row key={name}>
                    <Text style={{ flex: 1 }}>{name}</Text>
                    <Text kind="figure" style={aligned}>
                      {`${corrected} / ${read}`}
                    </Text>
                  </Row>
                ))}
            </>
          )}
        </Panel>
      )}
    </Fetched>
  );
}

/** Who takes care of the platform sees all of them, and each visit is written down. */
export function AllCompanies() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const companies = useAllCompanies(useDeferredValue(search.trim()));
  return (
    <View style={{ gap: 12 }}>
      <Field
        name={t("platform.search")}
        placeholder={t("platform.search")}
        value={search}
        onChangeText={setSearch}
      />
      <Fetched query={companies} placeholder={<SkeletonList rows={3} />}>
        {({ pages }) => {
          const all = onlyOnce(pages);
          return all.length ? (
            <View style={{ gap: 12 }}>
              {all.map((one) => (
                <OneCompany key={one.id} company={one} />
              ))}
              <More pages={companies} count={all.length} />
            </View>
          ) : (
            <Text tone="muted">{t("platform.noneFound")}</Text>
          );
        }}
      </Fetched>
    </View>
  );
}

function OneCompany({ company }: { company: AdminCompany }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { visit } = useCompanies();
  const currency = useCreditRules().data?.rules.metered?.currency;
  const [isOpen, setIsOpen] = useState(false);
  const [limit, setLimit] = useState(String(company.ai_daily_limit ?? ""));
  const change = useAdminChange<{ suspended: boolean }>(({ suspended }) => [
    `companies/${company.id}`,
    {
      method: "PUT",
      body: {
        suspended,
        ai_daily_limit: /^\d+$/.test(limit) ? Number(limit) : null,
      },
    },
  ]);
  const look = () => {
    visit({
      id: company.id,
      cnpj: company.cnpj,
      name: company.name,
      phone: "",
      city: "",
      color: "graphite",
      currency: company.currency,
      role: "platform",
      suspended: company.suspended,
    });
    router.navigate("/");
  };
  return (
    <View
      style={{
        gap: 8,
        paddingTop: 12,
        borderTopWidth: 1,
        borderColor: theme.edge,
      }}
    >
      <Row wrap>
        <View style={{ flex: 1, minWidth: 180 }}>
          <Text kind="strong">{company.name}</Text>
          <Text kind="small" tone="muted">
            {[
              showCnpj(company.cnpj),
              t("platform.peopleCount", { count: company.people }),
              t("platform.aiUse", {
                count: company.ai_calls,
                cost: dollars(company.ai_cost_usd),
              }),
              company.credits != null &&
                (currency
                  ? worth(company.credits, currency)
                  : t("credits.left", { count: company.credits })),
              company.suspended && t("platform.suspended"),
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </View>
        <Button icon="eye" label={t("platform.look")} onPress={look} />
        <Button
          iconOnly
          icon="settings"
          label={t("platform.limits", { name: company.name })}
          onPress={() => setIsOpen(!isOpen)}
        />
      </Row>
      {isOpen && (
        <View style={{ gap: 14 }}>
          {company.credits != null ? (
            <CompanyCredits id={company.id} />
          ) : (
            <Field
              label={t("platform.aiLimit")}
              tip={{
                title: t("platform.aiLimit"),
                text: t("platform.aiLimitHint"),
              }}
              keyboardType="number-pad"
              value={limit}
              onChangeText={setLimit}
            />
          )}
          <Toggle
            label={t("platform.suspend")}
            tip={{
              title: t("platform.suspend"),
              text: t("platform.suspendHint"),
            }}
            value={company.suspended}
            onChange={(suspended) => change.mutate({ suspended })}
          />
          <Failed error={change.error} />
          {company.credits == null && (
            <Row>
              <Button
                kind="main"
                label={t("common.save")}
                busy={change.isPending}
                onPress={() => change.mutate({ suspended: company.suspended })}
              />
            </Row>
          )}
        </View>
      )}
    </View>
  );
}
