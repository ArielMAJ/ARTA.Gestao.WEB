import { Redirect, router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useAdd } from "@/components/Add";
import { SkeletonList } from "@/components/Marks";
import { useHasAssistant } from "@/components/Places";
import { NewTicketSheet, TicketRow } from "@/components/Support";
import {
  Button,
  Empty,
  Fetched,
  Icon,
  type IconName,
  Panel,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { useRights } from "@/lib/company";
import { usePlans } from "@/lib/data";
import { useFeature } from "@/lib/me";
import { planName } from "@/lib/plan-names";
import { isOver, useHasSupport, useSupport } from "@/lib/support";
import { useTheme } from "@/lib/theme";
import type { Ticket } from "@/lib/types";

/** What this person asked the support for, and how it is going. */
export default function SupportPage() {
  const { t } = useTranslation();
  const has = useHasSupport();
  const mine = useSupport(true);
  const [isOpen, setIsOpen] = useState(false);
  const hasAssistant = useHasAssistant();
  const { openAssistant } = useAdd();
  if (!has) return <Redirect href="/" />;
  const canOpen = !!mine.data?.is_allowed;
  return (
    <Screen
      title={t("nav.support")}
      narrow="panels"
      main={
        canOpen && !hasAssistant
          ? {
              icon: "plus",
              label: t("support.open"),
              onPress: () => setIsOpen(true),
            }
          : undefined
      }
    >
      <Fetched query={mine} placeholder={<SkeletonList rows={3} height={84} />}>
        {({ is_allowed, days, tickets }) => (
          <>
            {!is_allowed && <InPaidPlans />}
            {is_allowed && !tickets.length && (
              <Empty
                title={t("support.none")}
                message={t(
                  hasAssistant ? "support.askFirst" : "support.noneText"
                )}
              />
            )}
            <Group
              title={t("support.going")}
              tickets={tickets.filter((one) => !isOver(one))}
            />
            <Group title={t("support.over")} tickets={tickets.filter(isOver)} />
            {canOpen && hasAssistant && (
              <View style={{ gap: 8, paddingTop: 4 }}>
                <Button
                  kind="main"
                  roomy
                  label={t("support.paid.assistant")}
                  onPress={openAssistant}
                />
                <Button
                  roomy
                  label={t("support.open")}
                  onPress={() => setIsOpen(true)}
                />
              </View>
            )}
            {!!days && (
              <Text
                kind="small"
                tone="muted"
                style={{ textAlign: "center", paddingVertical: 4 }}
              >
                {t("support.within", { count: days })}
              </Text>
            )}
          </>
        )}
      </Fetched>
      <NewTicketSheet open={isOpen} onClose={() => setIsOpen(false)} />
    </Screen>
  );
}

function Group({ title, tickets }: { title: string; tickets: Ticket[] }) {
  if (!tickets.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text kind="heading" accessibilityRole="header">
        {title}
      </Text>
      {tickets.map((ticket) => (
        <TicketRow key={ticket.id} ticket={ticket} />
      ))}
    </View>
  );
}

const PERKS: [IconName, "send" | "follow" | "within"][] = [
  ["mic", "send"],
  ["message-square", "follow"],
  ["clock", "within"],
];

function InPaidPlans() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { isAdmin } = useRights();
  const hasPlans = useFeature("plans");
  const hasAssistant = useHasAssistant();
  const { openAssistant } = useAdd();
  const first = usePlans(hasPlans).data?.plans.find(
    ({ limits }) => limits.support_days
  );
  return (
    <Panel style={{ gap: 14, padding: 20 }}>
      <Icon name="life-buoy" size={26} color={theme.accent} />
      <Text kind="title">{t("support.paid.title")}</Text>
      <Text>
        {t("support.paid.text", {
          plan: first ? planName(first) : t("plans.names.essential"),
        })}
      </Text>
      {PERKS.map(([icon, name]) => (
        <Row key={name} gap={12}>
          <Icon name={icon} size={18} color={theme.accent} />
          <Text style={{ flex: 1 }}>{t(`support.paid.${name}`)}</Text>
        </Row>
      ))}
      {isAdmin && hasPlans ? (
        <Button
          kind="main"
          roomy
          label={t("plans.see")}
          onPress={() => router.navigate("/plans")}
        />
      ) : (
        <Text tone="muted">{t("support.paid.ask")}</Text>
      )}
      {hasAssistant && (
        <Button
          roomy
          label={t("support.paid.assistant")}
          onPress={openAssistant}
        />
      )}
    </Panel>
  );
}
