import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useChange } from "@/lib/data";
import { price } from "@/lib/plan-names";
import { type Months, priceOf } from "@/lib/plans";
import type { Plan } from "@/lib/types";
import { Reveal } from "./motion";
import { Button, Field, Panel, Row, Text } from "./ui";

export function CouponPanel({
  plan,
  months,
  currency,
  applied,
  onApply,
}: {
  plan: Plan;
  months: Months;
  currency: string;
  applied?: { code: string; percent: number };
  onApply: (coupon?: { code: string; percent: number }) => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const code = text.trim().toUpperCase();
  const check = useChange<string, { percent: number }>((coupon) => [
    "plan/coupon",
    { body: { plan: plan.id, months, coupon } },
  ]);
  const send = () => {
    if (!code) return;
    check.mutate(code, {
      onSuccess: ({ percent }) => onApply({ code, percent }),
    });
  };
  const isRefused = check.isError && check.variables === code;
  return (
    <Panel style={{ gap: 10 }}>
      <Row style={{ alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}>
          <Field
            label={t("plans.coupon.label")}
            placeholder={t("plans.coupon.optional")}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={24}
            value={text}
            onChangeText={(next) => {
              setText(next);
              onApply(undefined);
            }}
            onSubmitEditing={send}
          />
        </View>
        <Button
          label={t("plans.coupon.apply")}
          disabled={!code || !!applied}
          busy={check.isPending}
          onPress={send}
        />
      </Row>
      <Reveal open={isRefused || !!applied} gap={10}>
        <Text
          kind="small"
          tone={isRefused ? "danger" : "accent"}
          accessibilityLiveRegion="polite"
        >
          {isRefused
            ? check.error?.message
            : applied &&
              t("plans.coupon.done", {
                percent: applied.percent,
                amount: price(
                  Math.round(
                    (priceOf(plan, months) * (100 - applied.percent)) / 100
                  ),
                  currency
                ),
              })}
        </Text>
      </Reveal>
    </Panel>
  );
}
