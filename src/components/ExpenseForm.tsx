import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { sayError } from "@/lib/api";
import { useCategories } from "@/lib/data";
import { fullDay, readDay, today } from "@/lib/dates";
import { readNumber, writeNumber } from "@/lib/money";
import type { ExpenseIn } from "@/lib/types";
import { Reveal } from "./motion";
import { Button, Field, Notice, Select, Toggle } from "./ui";

export const NEW_EXPENSE: ExpenseIn = {
  category: "",
  date: "",
  amount: "",
  description: "",
  supplier: "",
  paid: true,
};

/** Creates and changes an expense. */
export function ExpenseForm({
  expense,
  isSaving,
  error,
  onSave,
}: {
  expense: ExpenseIn;
  isSaving: boolean;
  error: Error | null;
  onSave: (expense: ExpenseIn) => void;
}) {
  const { t } = useTranslation();
  const categories = useCategories().data ?? [];
  const [page, setPage] = useState({
    ...expense,
    date: fullDay(expense.date || today()),
    amount: writeNumber(expense.amount, true),
  });
  const [shows, setShows] = useState(false);
  const set = (next: Partial<ExpenseIn>) => setPage({ ...page, ...next });
  const day = readDay(page.date);
  const amount = readNumber(page.amount);
  const save = () => {
    setShows(true);
    if (!day || !Number(amount) || !page.category || isSaving) return;
    onSave({
      ...page,
      date: day,
      amount: amount!,
      description: page.description.trim(),
      supplier: page.supplier.trim(),
    });
  };
  return (
    <View style={{ gap: 12 }}>
      <Field
        label={t("expense.amount")}
        keyboardType="decimal-pad"
        placeholder={t("fields.moneyExample")}
        value={page.amount}
        onChangeText={(text) => set({ amount: text })}
        error={shows && !Number(amount) ? sayError("BAD_NUMBER") : undefined}
      />
      <Select
        label={t("expense.category")}
        options={categories
          .filter(({ archived, key }) => !archived || key === expense.category)
          .map(({ key, label }) => ({ value: key, label }))}
        value={page.category}
        onChange={(category) => set({ category })}
      />
      <Reveal open={shows && !page.category} gap={12}>
        <Notice>{t("expense.chooseCategory")}</Notice>
      </Reveal>
      <Field
        label={t("service.date")}
        placeholder={t("fields.dateExample")}
        value={page.date}
        onChangeText={(date) => set({ date })}
        error={day ? undefined : sayError("BAD_DATE")}
      />
      <Field
        label={t("expense.description")}
        value={page.description}
        onChangeText={(description) => set({ description })}
      />
      <Field
        label={t("expense.supplier")}
        value={page.supplier}
        onChangeText={(supplier) => set({ supplier })}
      />
      <Toggle
        label={t("expense.isPaid")}
        value={page.paid}
        onChange={(paid) => set({ paid })}
      />
      <Reveal open={!!error} gap={12}>
        <Notice>{error?.message}</Notice>
      </Reveal>
      <Button
        kind="main"
        roomy
        icon="check"
        label={t("common.save")}
        busy={isSaving}
        onPress={save}
      />
    </View>
  );
}
