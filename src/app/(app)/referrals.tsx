import { Redirect } from "expo-router";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";
import { CopyButton, ShareButton } from "@/components/CopyLink";
import { SkeletonList } from "@/components/Marks";
import { Bar } from "@/components/PlanLimits";
import { Avatar, Fetched, Panel, Row, Screen, Text } from "@/components/ui";
import { useRights } from "@/lib/company";
import { usePlan, usePlans } from "@/lib/data";
import { plainDay } from "@/lib/dates";
import { useFeature } from "@/lib/me";
import { planName, price } from "@/lib/plan-names";
import { isFree, nextPayment } from "@/lib/plans";
import { RADIUS, useTheme } from "@/lib/theme";
import type { MyPlan, Plans } from "@/lib/types";

const SITE = "https://gestao.artadevs.tech";
const linkOf = (code: string) =>
  `${Platform.OS === "web" ? window.location.origin : SITE}/i/${code}`;

/** Who brings other companies pays less while they pay. */
export default function Referrals() {
  const { t } = useTranslation();
  const has = useFeature("plans");
  const { isAdmin } = useRights();
  const mine = usePlan(has);
  const all = usePlans(has);
  if (!has || !isAdmin) return <Redirect href="/settings" />;
  return (
    <Screen title={t("referrals.title")} narrow="panels">
      <Fetched query={all} placeholder={<SkeletonList rows={3} height={140} />}>
        {(offer) => (
          <Fetched
            query={mine}
            placeholder={<SkeletonList rows={3} height={140} />}
          >
            {(plan) => <Shown offer={offer} mine={plan} />}
          </Fetched>
        )}
      </Fetched>
    </Screen>
  );
}

function Shown({ offer, mine }: { offer: Plans; mine: MyPlan }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { plans, most_referral_percent: most } = offer;
  const all = mine.invited.reduce((sum, { percent }) => sum + percent, 0);
  const percent = most ? Math.min(most, all) : all;
  const isPaid = mine.status !== "free";
  const link = linkOf(mine.code);
  return (
    <>
      <Panel style={{ gap: 12 }}>
        <Row wrap style={{ alignItems: "baseline" }}>
          <Text kind="figure" style={{ fontSize: 44, lineHeight: 50 }}>
            {`${percent}%`}
          </Text>
          <Text>{t("referrals.now")}</Text>
        </Row>
        {!!most && (
          <Bar
            label={t("referrals.most", { percent: most })}
            share={(percent / most) * 100}
            value={`${percent}%`}
          />
        )}
        <Text kind="small" tone="muted">
          {isPaid
            ? t("referrals.next", {
                amount: price(nextPayment(mine), mine.currency),
              })
            : t("referrals.onlyPaid")}
        </Text>
      </Panel>
      <Panel style={{ gap: 12 }}>
        <Text kind="heading">{t("referrals.link")}</Text>
        <Text
          selectable
          kind="figure"
          style={{
            paddingVertical: 10,
            paddingHorizontal: 12,
            borderRadius: RADIUS.control,
            backgroundColor: theme.sunken,
          }}
        >
          {link.replace(/^https?:\/\//, "")}
        </Text>
        <Row wrap>
          <ShareButton
            kind="main"
            link={link}
            text={t("referrals.message")}
            label={t("referrals.send")}
          />
          <CopyButton text={link} label={t("common.copyLink")} />
        </Row>
      </Panel>
      <Panel style={{ gap: 12 }}>
        <Text kind="heading">{t("referrals.each")}</Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {plans
            .filter((plan) => !isFree(plan))
            .map((plan) => (
              <View
                key={plan.id}
                accessible
                accessibilityLabel={`${planName(plan)}: ${plan.referral_percent}%`}
                style={{
                  flex: 1,
                  alignItems: "center",
                  paddingVertical: 12,
                  borderRadius: RADIUS.control,
                  backgroundColor: theme.sunken,
                }}
              >
                <Text kind="figure" style={{ fontSize: 24, lineHeight: 30 }}>
                  {`${plan.referral_percent}%`}
                </Text>
                <Text kind="small" tone="muted">
                  {planName(plan)}
                </Text>
              </View>
            ))}
        </View>
        <Text tone="muted">{t("referrals.text")}</Text>
        <Text tone="muted">
          {`${t("referrals.invited")} ${t("referrals.adds")}`}
        </Text>
      </Panel>
      <Panel style={{ gap: 12 }}>
        <Text kind="heading">{t("referrals.list")}</Text>
        {!mine.invited.length && (
          <Text tone="muted">{t("referrals.none")}</Text>
        )}
        {/* Who they are isn't said, as they may not want it */}
        {mine.invited.map((one, index) => {
          const plan = plans.find(({ id }) => id === one.plan);
          const name = t("referrals.company", { number: index + 1 });
          return (
            <Row key={`${one.since} ${index}`}>
              <Avatar name={name} />
              <View style={{ flex: 1 }}>
                <Text kind="strong">{name}</Text>
                <Text kind="small" tone="muted">
                  {one.percent
                    ? t("referrals.since", {
                        plan: plan ? planName(plan) : one.plan,
                        day: plainDay(one.since),
                      })
                    : t("referrals.waiting")}
                </Text>
              </View>
              {one.percent > 0 && (
                <Text kind="strong" tone="accent">
                  {`−${one.percent}%`}
                </Text>
              )}
            </Row>
          );
        })}
      </Panel>
    </>
  );
}
