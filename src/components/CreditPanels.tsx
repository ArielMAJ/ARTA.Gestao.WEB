import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { CREDIT_ACTIONS, readAmount } from "@/lib/credits";
import { useAdminChange, useCompanyCredits, useCreditRules } from "@/lib/data";
import { number } from "@/lib/money";
import { useLimits } from "@/lib/me";
import { toast } from "@/lib/toasts";
import type {
  AdminCredits,
  CreditAction,
  CreditRules,
  Limits,
  OwnCreditRules,
} from "@/lib/types";
import { CreditLines } from "./Credits";
import { SkeletonList } from "./Marks";
import {
  type Term,
  Label,
  Button,
  Choice,
  Fetched,
  Field,
  Panel,
  Row,
  Text,
  Toggle,
} from "./ui";
import { Failed } from "./Toasts";

const text = (amount: number | null) => (amount === null ? "" : String(amount));

/** Of a number that has to be there: empty is zero */
const amountOf = (written: string) => readAmount(written) ?? 0;

function Amounts({ children }: { children: React.ReactNode }) {
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        columnGap: 14,
        rowGap: 12,
      }}
    >
      {children}
    </View>
  );
}

function Amount({
  label,
  tip,
  value,
  onChange,
}: {
  label: string;
  tip?: Term;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={{ flexGrow: 1, flexBasis: 200, maxWidth: 320 }}>
      <Field
        label={label}
        tip={tip}
        error={
          readAmount(value) === undefined
            ? t("platform.wrongAmount")
            : undefined
        }
        keyboardType="number-pad"
        value={value}
        onChangeText={onChange}
      />
    </View>
  );
}

/** What is the same for every company. */
export function CreditsPanel() {
  const { t } = useTranslation();
  const rules = useCreditRules();
  return (
    <Panel>
      <Label
        kind="heading"
        tip={{ title: t("platform.credits"), text: t("platform.creditsText") }}
      >
        {t("platform.credits")}
      </Label>
      <Fetched query={rules} placeholder={<SkeletonList rows={2} />}>
        {(data) => (
          <>
            <Text>{t("platform.usedToday", { count: data.used_today })}</Text>
            <RulesForm key={JSON.stringify(data.rules)} rules={data.rules} />
          </>
        )}
      </Fetched>
    </Panel>
  );
}

function RulesForm({ rules }: { rules: CreditRules }) {
  const { t } = useTranslation();
  const [starting, setStarting] = useState(text(rules.starting_credits));
  const [allowance, setAllowance] = useState(text(rules.allowance));
  const [period, setPeriod] = useState(rules.allowance_period);
  const [ownerLimit, setOwnerLimit] = useState(text(rules.owner_daily_limit));
  const [allLimit, setAllLimit] = useState(text(rules.project_daily_limit));
  const [prices, setPrices] = useState(
    () =>
      Object.fromEntries(
        CREDIT_ACTIONS.map((action) => [action, text(rules.prices[action])])
      ) as Record<CreditAction, string>
  );
  const save = useAdminChange<CreditRules>((body) => [
    "credits",
    { method: "PUT", body },
  ]);
  const written = [
    starting,
    allowance,
    ownerLimit,
    allLimit,
    ...Object.values(prices),
  ];
  const isWrong = written.some((value) => readAmount(value) === undefined);
  const send = () =>
    save.mutate({
      starting_credits: amountOf(starting),
      allowance: amountOf(allowance),
      allowance_period: period,
      owner_daily_limit: readAmount(ownerLimit) ?? null,
      project_daily_limit: readAmount(allLimit) ?? null,
      prices: Object.fromEntries(
        CREDIT_ACTIONS.map((action) => [action, amountOf(prices[action])])
      ) as CreditRules["prices"],
    });
  return (
    <View style={{ gap: 14 }}>
      <Amounts>
        <Amount
          label={t("platform.starting")}
          tip={{
            title: t("platform.starting"),
            text: t("platform.startingHint"),
          }}
          value={starting}
          onChange={setStarting}
        />
        <Amount
          label={t("platform.allowance")}
          tip={{
            title: t("platform.allowance"),
            text: t("platform.allowanceHint"),
          }}
          value={allowance}
          onChange={setAllowance}
        />
      </Amounts>
      <Choice
        label={t("platform.period")}
        options={(["day", "month"] as const).map((value) => ({
          value,
          label: t(`platform.periods.${value}`),
        }))}
        value={period}
        onChange={setPeriod}
      />
      <Amounts>
        <Amount
          label={t("platform.ownerLimit")}
          tip={{
            title: t("platform.ownerLimit"),
            text: t("platform.noLimitHint"),
          }}
          value={ownerLimit}
          onChange={setOwnerLimit}
        />
        <Amount
          label={t("platform.allLimit")}
          tip={{
            title: t("platform.allLimit"),
            text: t("platform.allLimitHint"),
          }}
          value={allLimit}
          onChange={setAllLimit}
        />
      </Amounts>
      <Text kind="strong">{t("platform.prices")}</Text>
      <Amounts>
        {CREDIT_ACTIONS.map((action) => (
          <Amount
            key={action}
            label={t(`credits.actions.${action}`)}
            value={prices[action]}
            onChange={(value) => setPrices({ ...prices, [action]: value })}
          />
        ))}
      </Amounts>
      <Failed error={save.error} />
      <Row>
        <Button
          kind="main"
          label={t("common.save")}
          disabled={isWrong}
          busy={save.isPending}
          onPress={send}
        />
      </Row>
    </View>
  );
}

const LIMITS = [
  ["short_audio", 1, 120],
  ["longest_audio", 5, 120],
  ["photo_mb", 0.5, 4],
  ["files", 1, 4],
] as const;

/** Of what is sent to the AI, for every company. */
export function LimitsPanel() {
  const limits = useLimits();
  return <LimitsForm key={JSON.stringify(limits)} limits={limits} />;
}

function LimitsForm({ limits }: { limits: Limits }) {
  const { t } = useTranslation();
  const [written, setWritten] = useState(
    () =>
      Object.fromEntries(
        LIMITS.map(([name]) => [name, String(limits[name]).replace(".", ",")])
      ) as Record<keyof Limits, string>
  );
  const save = useAdminChange<Limits>((body) => [
    "limits",
    { method: "PUT", body },
  ]);
  const read = Object.fromEntries(
    LIMITS.map(([name]) => [
      name,
      Number(written[name].replace(",", ".") || NaN),
    ])
  ) as unknown as Limits;
  const problems = Object.fromEntries(
    LIMITS.map(([name, least, most]) => {
      const value = read[name];
      const isRight =
        value >= least &&
        value <= most &&
        (name === "photo_mb" || Number.isInteger(value));
      if (!isRight) {
        return [
          name,
          t("platform.between", { least: number(least), most: number(most) }),
        ];
      }
      return name === "short_audio" && value > read.longest_audio
        ? [name, t("platform.shortIsLonger")]
        : [name, undefined];
    })
  );
  return (
    <Panel>
      <Label
        kind="heading"
        tip={{ title: t("platform.uploads"), text: t("platform.uploadsText") }}
      >
        {t("platform.uploads")}
      </Label>
      <Amounts>
        {LIMITS.map(([name]) => (
          <View
            key={name}
            style={{ flexGrow: 1, flexBasis: 200, maxWidth: 320 }}
          >
            <Field
              label={t(`platform.upload.${name}`)}
              error={problems[name]}
              keyboardType="decimal-pad"
              value={written[name]}
              onChangeText={(text) => setWritten({ ...written, [name]: text })}
            />
          </View>
        ))}
      </Amounts>
      <Failed error={save.error} />
      <Row>
        <Button
          kind="main"
          label={t("platform.saveUploads")}
          disabled={Object.values(problems).some(Boolean)}
          busy={save.isPending}
          onPress={() =>
            save.mutate(read, {
              onSuccess: () => toast.show(t("platform.uploadsSaved"), "info"),
            })
          }
        />
      </Row>
    </Panel>
  );
}

/** What one company has, and what is different for it. */
export function CompanyCredits({ id }: { id: string }) {
  const credits = useCompanyCredits(id);
  return (
    <Fetched query={credits} placeholder={<SkeletonList rows={2} />}>
      {(data) => (
        <>
          <Give id={id} credits={data} />
          <OwnRules
            key={JSON.stringify(data.own_rules)}
            id={id}
            rules={data.own_rules}
          />
          <CreditLines lines={data.history.slice(0, 8)} />
        </>
      )}
    </Fetched>
  );
}

const GIFTS = [10, 50, 200];

function Give({ id, credits }: { id: string; credits: AdminCredits }) {
  const { t } = useTranslation();
  const [amount, setAmount] = useState("50");
  const give = useAdminChange<number>((amount) => [
    `companies/${id}/credits`,
    { body: { amount } },
  ]);
  const chosen = readAmount(amount);
  return (
    <View style={{ gap: 10 }}>
      <Text>
        {t("platform.has", {
          credits: number(credits.credits),
          free: number(credits.allowance_left),
          today: number(credits.used_today),
        })}
      </Text>
      <Row wrap style={{ alignItems: "flex-end" }}>
        <View style={{ width: 120 }}>
          <Field
            label={t("platform.amount")}
            keyboardType="number-pad"
            value={amount}
            onChangeText={setAmount}
          />
        </View>
        <Button
          kind="main"
          icon="plus"
          label={t("platform.give")}
          disabled={!chosen}
          busy={give.isPending}
          onPress={() => chosen && give.mutate(chosen)}
        />
        <Button
          icon="minus"
          label={t("platform.take")}
          disabled={!chosen || give.isPending}
          onPress={() => chosen && give.mutate(-chosen)}
        />
      </Row>
      <Row wrap>
        {GIFTS.map((gift) => (
          <Button
            key={gift}
            label={number(gift)}
            onPress={() => setAmount(String(gift))}
          />
        ))}
      </Row>
      <Failed error={give.error} />
    </View>
  );
}

function OwnRules({ id, rules }: { id: string; rules: OwnCreditRules }) {
  const { t } = useTranslation();
  const [allowance, setAllowance] = useState(text(rules.allowance));
  const [limit, setLimit] = useState(text(rules.daily_limit));
  const [unlimited, setUnlimited] = useState(rules.unlimited);
  const save = useAdminChange<OwnCreditRules>((body) => [
    `companies/${id}/credits`,
    { method: "PUT", body },
  ]);
  const [free, most] = [readAmount(allowance), readAmount(limit)];
  return (
    <View style={{ gap: 12 }}>
      <Amounts>
        <Amount
          label={t("platform.ownAllowance")}
          tip={{
            title: t("platform.ownAllowance"),
            text: t("platform.usualHint"),
          }}
          value={allowance}
          onChange={setAllowance}
        />
        <Amount
          label={t("platform.ownLimit")}
          tip={{ title: t("platform.ownLimit"), text: t("platform.usualHint") }}
          value={limit}
          onChange={setLimit}
        />
      </Amounts>
      <Toggle
        label={t("platform.unlimited")}
        tip={{
          title: t("platform.unlimited"),
          text: t("platform.unlimitedHint"),
        }}
        value={unlimited}
        onChange={setUnlimited}
      />
      <Failed error={save.error} />
      <Row>
        <Button
          kind="main"
          label={t("platform.saveCredits")}
          disabled={free === undefined || most === undefined}
          busy={save.isPending}
          onPress={() =>
            save.mutate({
              allowance: free ?? null,
              daily_limit: most ?? null,
              unlimited,
            })
          }
        />
      </Row>
    </View>
  );
}
