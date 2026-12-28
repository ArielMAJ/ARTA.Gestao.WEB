import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import {
  CREDIT_ACTIONS,
  meteredPrice,
  readAmount,
  worth,
  writeAmount,
} from "@/lib/credits";
import { useAdminChange, useCompanyCredits, useCreditRules } from "@/lib/data";
import { number } from "@/lib/money";
import { useFollow } from "@/lib/follow";
import { useLimits } from "@/lib/me";
import { toast } from "@/lib/toasts";
import type {
  AdminCredits,
  CreditAction,
  CreditRules,
  Limits,
  Metered,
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
  currency,
  onChange,
}: {
  currency?: string | null;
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
          readAmount(value, currency) === undefined
            ? t(currency ? "platform.wrongMoney" : "platform.wrongAmount")
            : undefined
        }
        keyboardType={currency ? "decimal-pad" : "number-pad"}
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
            <Text>
              {data.rules.metered
                ? t("platform.usedMoney", {
                    amount: worth(data.used_today, data.rules.metered.currency),
                  })
                : t("platform.usedToday", { count: data.used_today })}
            </Text>
            <RulesForm key={JSON.stringify(data.rules)} rules={data.rules} />
          </>
        )}
      </Fetched>
    </Panel>
  );
}

function RulesForm({ rules }: { rules: CreditRules }) {
  const { t } = useTranslation();
  const currency = rules.metered?.currency;
  // Only the ones that the server knows
  const actions = CREDIT_ACTIONS.filter((action) => action in rules.prices);
  const text = (amount: number | null) => writeAmount(amount, currency);
  /** Of a number that has to be there: empty is zero */
  const amountOf = (written: string) => readAmount(written, currency) ?? 0;
  const [metered, setMetered] = useState(rules.metered ?? null);
  const [starting, setStarting] = useState(text(rules.starting_credits));
  const [allowance, setAllowance] = useState(text(rules.allowance));
  const [period, setPeriod] = useState(rules.allowance_period);
  const [session, setSession] = useState(text(rules.session_allowance ?? null));
  const [ownerLimit, setOwnerLimit] = useState(text(rules.owner_daily_limit));
  const [allLimit, setAllLimit] = useState(text(rules.project_daily_limit));
  const [prices, setPrices] = useState(
    () =>
      Object.fromEntries(
        actions.map((action) => [action, text(rules.prices[action])])
      ) as Record<CreditAction, string>
  );
  const save = useAdminChange<CreditRules>((body) => [
    "credits",
    { method: "PUT", body },
  ]);
  const written = [
    starting,
    allowance,
    session,
    ownerLimit,
    allLimit,
    ...Object.values(prices),
  ];
  const isWrong = written.some(
    (value) => readAmount(value, currency) === undefined
  );
  const send = () =>
    save.mutate({
      starting_credits: amountOf(starting),
      allowance: amountOf(allowance),
      allowance_period: period,
      session_allowance: readAmount(session, currency) ?? null,
      owner_daily_limit: readAmount(ownerLimit, currency) ?? null,
      project_daily_limit: readAmount(allLimit, currency) ?? null,
      prices: Object.fromEntries(
        actions.map((action) => [action, amountOf(prices[action])])
      ) as CreditRules["prices"],
      metered,
    });
  return (
    <View style={{ gap: 14 }}>
      <Amounts>
        <Amount
          currency={currency}
          label={t("platform.starting")}
          tip={{
            title: t("platform.starting"),
            text: t("platform.startingHint"),
          }}
          value={starting}
          onChange={setStarting}
        />
        <Amount
          currency={currency}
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
        options={(["day", "week", "month"] as const).map((value) => ({
          value,
          label: t(`platform.periods.${value}`),
        }))}
        value={period}
        onChange={setPeriod}
      />
      <Amounts>
        <Amount
          currency={currency}
          label={t("platform.session")}
          tip={{
            title: t("platform.session"),
            text: t("platform.sessionHint"),
          }}
          value={session}
          onChange={setSession}
        />
        <Amount
          currency={currency}
          label={t("platform.ownerLimit")}
          tip={{
            title: t("platform.ownerLimit"),
            text: t("platform.ownerLimitHint"),
          }}
          value={ownerLimit}
          onChange={setOwnerLimit}
        />
        <Amount
          currency={currency}
          label={t("platform.allLimit")}
          tip={{
            title: t("platform.allLimit"),
            text: t("platform.allLimitHint"),
          }}
          value={allLimit}
          onChange={setAllLimit}
        />
      </Amounts>
      <Text kind="strong">
        {t(currency ? "platform.holds" : "platform.prices")}
      </Text>
      <Amounts>
        {actions.map((action) => (
          <Amount
            currency={currency}
            key={action}
            label={t(`credits.actions.${action}`)}
            value={prices[action]}
            onChange={(value) => setPrices({ ...prices, [action]: value })}
          />
        ))}
      </Amounts>
      {rules.metered && (
        <MeteredForm rules={rules.metered} onChange={setMetered} />
      )}
      <Failed error={save.error} />
      <Row>
        <Button
          kind="main"
          label={t("common.save")}
          disabled={isWrong || (!!rules.metered && !metered)}
          busy={save.isPending}
          onPress={send}
        />
      </Row>
    </View>
  );
}

const METER = ["rate", "times", "minimum", "step", "most"] as const;

/** How the price follows what each use cost. Null while something is wrong. */
function MeteredForm({
  rules,
  onChange,
}: {
  rules: Metered;
  onChange: (rules: Metered | null) => void;
}) {
  const { t } = useTranslation();
  const { currency } = rules;
  const isMoney = (name: string) => name !== "rate" && name !== "times";
  const [written, setWritten] = useState(
    () =>
      Object.fromEntries(
        METER.map((name) => [
          name,
          isMoney(name)
            ? writeAmount(rules[name], currency)
            : String(rules[name]).replace(".", ","),
        ])
      ) as Record<(typeof METER)[number], string>
  );
  const read = (all: typeof written): Metered | null => {
    const next = { currency } as Metered;
    for (const name of METER) {
      const value = isMoney(name)
        ? (readAmount(all[name], currency) ?? NaN)
        : Number(all[name].replace(",", ".") || NaN);
      const least = name === "minimum" ? 0 : name === "rate" ? 0.01 : 1;
      if (!(value >= least && (name !== "times" || value <= 1000))) return null;
      next[name] = value;
    }
    return next.step <= 1000 ? next : null;
  };
  const now = read(written);
  return (
    <View style={{ gap: 12 }}>
      <Label
        tip={{ title: t("platform.metered"), text: t("platform.meteredText") }}
      >
        {t("platform.metered")}
      </Label>
      <Amounts>
        {METER.map((name) => (
          <View
            key={name}
            style={{ flexGrow: 1, flexBasis: 200, maxWidth: 320 }}
          >
            <Field
              label={t(`platform.meter.${name}`)}
              keyboardType="decimal-pad"
              value={written[name]}
              onChangeText={(text) => {
                const next = { ...written, [name]: text };
                setWritten(next);
                onChange(read(next));
              }}
            />
          </View>
        ))}
      </Amounts>
      <Text kind="small" tone={now ? "muted" : "danger"}>
        {now
          ? t("platform.meterExample", {
              cost: "US$ 0.01",
              price: worth(meteredPrice(now, 0.01), currency),
            })
          : t("platform.meterWrong")}
      </Text>
    </View>
  );
}

const LIMITS = [
  ["short_audio", 1, 120],
  ["longest_audio", 5, 120],
  ["photo_mb", 0.5, 4],
  ["files", 1, 4],
  ["mcp_daily", 10, 100_000],
] as const;

/** Of what is sent to the AI, for every company. */
export function LimitsPanel() {
  const { t } = useTranslation();
  const limits = useLimits();
  const [written, setWritten, settle] = useFollow(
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
              onSuccess: () => {
                settle(written);
                toast.show(t("platform.uploadsSaved"), "info");
              },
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
            currency={data.currency}
          />
          <CreditLines
            lines={data.history.slice(0, 8)}
            currency={data.currency}
          />
        </>
      )}
    </Fetched>
  );
}

const GIFTS = [10, 50, 200];
/** In cents */
const MONEY_GIFTS = [500, 2000, 5000];

function Give({ id, credits }: { id: string; credits: AdminCredits }) {
  const { t } = useTranslation();
  const { currency } = credits;
  const gifts = currency ? MONEY_GIFTS : GIFTS;
  const [amount, setAmount] = useState(writeAmount(gifts[1], currency));
  const give = useAdminChange<number>((amount) => [
    `companies/${id}/credits`,
    { body: { amount } },
  ]);
  const chosen = readAmount(amount, currency);
  return (
    <View style={{ gap: 10 }}>
      <Text>
        {t(currency ? "platform.hasMoney" : "platform.has", {
          credits: worth(credits.credits, currency),
          free: worth(credits.allowance_left, currency),
          today: worth(credits.used_today, currency),
        })}
      </Text>
      <Row wrap style={{ alignItems: "flex-end" }}>
        <View style={{ width: 120 }}>
          <Field
            label={t(currency ? "platform.amountMoney" : "platform.amount")}
            keyboardType={currency ? "decimal-pad" : "number-pad"}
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
        {gifts.map((gift) => (
          <Button
            key={gift}
            label={worth(gift, currency)}
            onPress={() => setAmount(writeAmount(gift, currency))}
          />
        ))}
      </Row>
      <Failed error={give.error} />
    </View>
  );
}

function OwnRules({
  id,
  rules,
  currency,
}: {
  id: string;
  rules: OwnCreditRules;
  currency?: string | null;
}) {
  const { t } = useTranslation();
  const text = (amount: number | null) => writeAmount(amount, currency);
  const [allowance, setAllowance] = useState(text(rules.allowance));
  const [limit, setLimit] = useState(text(rules.daily_limit));
  const [unlimited, setUnlimited] = useState(rules.unlimited);
  const save = useAdminChange<OwnCreditRules>((body) => [
    `companies/${id}/credits`,
    { method: "PUT", body },
  ]);
  const [free, most] = [
    readAmount(allowance, currency),
    readAmount(limit, currency),
  ];
  return (
    <View style={{ gap: 12 }}>
      <Amounts>
        <Amount
          currency={currency}
          label={t("platform.ownAllowance")}
          tip={{
            title: t("platform.ownAllowance"),
            text: t("platform.usualHint"),
          }}
          value={allowance}
          onChange={setAllowance}
        />
        <Amount
          currency={currency}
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
