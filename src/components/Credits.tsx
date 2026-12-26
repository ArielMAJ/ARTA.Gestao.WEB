import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, View } from "react-native";
import { AUTHOR } from "@/lib/about";
import { useCompany, useRights } from "@/lib/company";
import { actionsFor, availableOf, isShort } from "@/lib/credits";
import { useCreditHistory, useCredits } from "@/lib/data";
import { dateAndTime } from "@/lib/dates";
import { useLimits } from "@/lib/me";
import { number } from "@/lib/money";
import type { CreditAction, CreditLine, Credits } from "@/lib/types";
import { SkeletonList, aligned } from "./Marks";
import { Reveal, Swap } from "./motion";
import { Label, Button, Fetched, Notice, Row, Sheet, Text } from "./ui";

/**
 * What the company can still spend, where it is spent. It shows nothing when there are no
 * credits in this system, or when they can't be seen now.
 */
export function CreditsLeft({
  page,
  compact,
}: {
  page: "capture" | "assistant";
  /** Without the prices */
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const credits = useCredits();
  const { short_audio, longest_audio } = useLimits();
  const [open, setOpen] = useState(false);
  const { data } = credits;
  if (!data) return null;
  const label = data.unlimited
    ? t("credits.unlimited")
    : t("credits.left", { count: availableOf(data) });
  return (
    <View style={{ gap: 10 }}>
      <Row wrap>
        <Swap text={label}>
          {(shown) => (
            <Button icon="zap" label={shown} onPress={() => setOpen(true)} />
          )}
        </Swap>
        {!compact && (
          <Text kind="small" tone="muted" style={{ flexShrink: 1 }}>
            {actionsFor(page)
              .map((action) =>
                t(`credits.costs.${action}`, {
                  count: data.prices[action],
                  seconds: action === "audio" ? short_audio : longest_audio,
                })
              )
              .join(" · ")}
          </Text>
        )}
      </Row>
      <Reveal open={!compact && isShort(data, page)} gap={10}>
        <Notice tone="late">{t("credits.over")}</Notice>
        <GetMore credits={data} />
      </Reveal>
      <Sheet
        open={open}
        title={t("credits.title")}
        onClose={() => setOpen(false)}
      >
        <Details credits={data} />
      </Sheet>
    </View>
  );
}

function Details({ credits }: { credits: Credits }) {
  const { t } = useTranslation();
  const { isAdmin } = useRights();
  const times = { period: t(`credits.${credits.allowance_period}`) };
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 6 }}>
        <Row>
          <View style={{ flex: 1 }}>
            <Label tip={{ title: t("credits.title"), text: t("credits.what") }}>
              {t("credits.own")}
            </Label>
          </View>
          <Text kind="figure" style={aligned}>
            {number(credits.credits)}
          </Text>
        </Row>
        {credits.allowance > 0 && (
          <Row>
            <Text style={{ flex: 1 }}>{t("credits.free", times)}</Text>
            <Text kind="figure" style={aligned}>
              {`${number(credits.allowance_left)} / ${number(credits.allowance)}`}
            </Text>
          </Row>
        )}
        {credits.daily_limit !== null && (
          <Row>
            <Text style={{ flex: 1 }}>{t("credits.today")}</Text>
            <Text kind="figure" style={aligned}>
              {`${number(credits.used_today)} / ${number(credits.daily_limit)}`}
            </Text>
          </Row>
        )}
      </View>
      {credits.allowance > 0 && (
        <Text kind="small" tone="muted">
          {t("credits.comesBack", {
            when: dateAndTime(credits.allowance_resets_at),
          })}
        </Text>
      )}
      <GetMore credits={credits} />
      {isAdmin && <History />}
    </View>
  );
}

function GetMore({ credits }: { credits: Credits }) {
  const { t } = useTranslation();
  const { name } = useCompany();
  const { email, link } = credits.support;
  const write = () => {
    const subject = encodeURIComponent(t("credits.subject", { name }));
    void Linking.openURL(`mailto:${email}?subject=${subject}`);
  };
  return (
    <View style={{ gap: 10 }}>
      <Text tone="muted">{t("credits.getMore")}</Text>
      <Row wrap>
        <Button
          icon="github"
          label={t("credits.support")}
          onPress={() => Linking.openURL(link || AUTHOR.code)}
        />
        {!!email && (
          <Button icon="mail" label={t("credits.ask")} onPress={write} />
        )}
      </Row>
    </View>
  );
}

function History() {
  const { t } = useTranslation();
  const history = useCreditHistory();
  return (
    <View style={{ gap: 10 }}>
      <Text kind="heading">{t("credits.history")}</Text>
      <Fetched
        query={history}
        placeholder={<SkeletonList rows={3} height={36} />}
      >
        {(lines) => <CreditLines lines={lines} />}
      </Fetched>
    </View>
  );
}

export function CreditLines({ lines }: { lines: CreditLine[] }) {
  const { t } = useTranslation();
  if (!lines.length) return <Text tone="muted">{t("credits.noHistory")}</Text>;
  return (
    <View style={{ gap: 8 }}>
      {lines.map((line) => (
        <Row key={line.id}>
          <View style={{ flex: 1 }}>
            <Text>
              {line.reason === "use" && line.action
                ? t(`credits.actions.${line.action as CreditAction}`, {
                    defaultValue: line.action,
                  })
                : t(`credits.reasons.${line.reason}`)}
            </Text>
            <Text kind="small" tone="muted">
              {dateAndTime(line.created_at)}
            </Text>
          </View>
          <Text kind="figure" style={aligned}>
            {line.amount > 0 ? `+${number(line.amount)}` : number(line.amount)}
          </Text>
        </Row>
      ))}
    </View>
  );
}
