import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { ShareButton } from "@/components/CopyLink";
import { ExpenseSheet } from "@/components/ExpenseForm";
import { SkeletonList, aligned } from "@/components/Marks";
import { Failed } from "@/components/Toasts";
import { Button, Fetched, Panel, Row, Screen, Text } from "@/components/ui";
import { useCompany } from "@/lib/company";
import { useCategories, useDelete, useExpense } from "@/lib/data";
import { dateAndTime, longDay } from "@/lib/dates";
import { money } from "@/lib/money";

/** What the link of an expense opens. Who can't see it gets the same as when it isn't
 * there. */
export default function ExpensePage() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const company = useCompany();
  const expense = useExpense(id);
  const categories = useCategories().data ?? [];
  const remove = useDelete("expenses");
  const [isEditing, setIsEditing] = useState(false);
  const leave = () => router.replace("/expenses");
  const data = expense.data;
  return (
    <Screen
      title={t("expense.one")}
      subtitle={data && longDay(data.date)}
      actions={
        data && (
          <>
            <ShareButton
              iconOnly
              path={`/expenses/${id}`}
              text={t("share.seeExpense", { company: company.name })}
            />
            {data.can_edit && (
              <Button
                iconOnly
                icon="trash-2"
                kind="danger"
                label={t("common.delete")}
                busy={remove.isPending}
                onPress={() => remove.mutate(id, { onSuccess: leave })}
              />
            )}
          </>
        )
      }
      main={
        data?.can_edit
          ? {
              icon: "edit-2",
              label: t("common.edit"),
              onPress: () => setIsEditing(true),
            }
          : undefined
      }
    >
      <Fetched query={expense} placeholder={<SkeletonList height={150} />}>
        {(one) => (
          <View style={{ gap: 14 }}>
            <Panel>
              <Row wrap style={{ justifyContent: "space-between" }}>
                <Text kind="heading">
                  {categories.find(({ key }) => key === one.category)?.label ??
                    one.category}
                </Text>
                <Text kind="figure" style={[{ fontSize: 24 }, aligned]}>
                  {money(one.amount)}
                </Text>
              </Row>
              <Text tone={one.paid ? "muted" : "late"}>
                {t(one.paid ? "expense.paid" : "expense.toPay")}
              </Text>
              {(["supplier", "description"] as const).map(
                (key) =>
                  !!one[key] && (
                    <View key={key} style={{ gap: 3 }}>
                      <Text kind="small" tone="muted">
                        {t(`expense.${key}`)}
                      </Text>
                      <Text selectable>{one[key]}</Text>
                    </View>
                  )
              )}
            </Panel>
            <Text kind="small" tone="muted">
              {t(`expense.from.${one.source}`, {
                name: one.created_by_name,
                date: dateAndTime(one.created_at),
              })}
            </Text>
            {isEditing && (
              <ExpenseSheet
                expense={one}
                onClose={() => setIsEditing(false)}
                onDeleted={leave}
              />
            )}
          </View>
        )}
      </Fetched>
      <Failed error={remove.error} />
    </Screen>
  );
}
