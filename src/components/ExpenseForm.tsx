import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { sayError } from "@/lib/api";
import { useCompany } from "@/lib/company";
import { useCategories, useDelete, useSaveExpense } from "@/lib/data";
import { fullDay, readDay, today } from "@/lib/dates";
import { showFirstProblem } from "@/lib/in-sight";
import { money, readMoney, writeNumber } from "@/lib/money";
import { toast } from "@/lib/toasts";
import type { Filled } from "@/lib/place";
import type { Expense, ExpenseIn } from "@/lib/types";
import { AdjustWithAi, FillWithAi } from "./AdjustWithAi";
import { ShareButton } from "./CopyLink";
import { DateField } from "./DateField";
import { MoneyField } from "./MoneyField";
import { Failed } from "./Toasts";
import { Button, Field, Row, Select, Sheet, Toggle } from "./ui";

const NEW_EXPENSE: ExpenseIn = {
  category: "",
  date: "",
  amount: "",
  description: "",
  supplier: "",
  paid: true,
};

const toPage = (expense: ExpenseIn): ExpenseIn => ({
  ...expense,
  date: fullDay(expense.date || today()),
  amount: writeNumber(expense.amount, true),
});

/** Creates and changes an expense. Where the button goes is of who uses it. */
export function ExpenseForm({
  expense,
  filled,
  isSaving,
  error,
  onSave,
  aside,
  children,
}: {
  expense: ExpenseIn;
  /** What the AI filled in, in the place of what was written */
  filled?: ExpenseIn;
  isSaving: boolean;
  error: Error | null;
  onSave: (expense: ExpenseIn) => void;
  /** Beside the button, with what is written now */
  aside?: (current: () => ExpenseIn) => ReactNode;
  children?: (
    fields: ReactNode,
    button: ReactNode,
    current: () => ExpenseIn
  ) => ReactNode;
}) {
  const { t } = useTranslation();
  const categories = useCategories().data ?? [];
  const [page, setPage] = useState(() => toPage(expense));
  useEffect(() => {
    if (filled) setPage(toPage(filled));
  }, [filled]);
  const [shows, setShows] = useState(false);
  const set = (next: Partial<ExpenseIn>) => setPage({ ...page, ...next });
  const day = readDay(page.date);
  const amount = readMoney(page.amount);
  const save = () => {
    setShows(true);
    if (isSaving) return;
    if (!day || !amount || !page.category) return showFirstProblem();
    onSave({
      ...page,
      date: day,
      amount,
      description: page.description.trim(),
      supplier: page.supplier.trim(),
    });
  };
  const half = { flex: 1, flexBasis: 0 };
  // Two in each line, so that all of it is seen at once, also on a small phone
  const fields = (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={half}>
          <MoneyField
            label={t("expense.amount")}
            value={page.amount}
            onChange={(text) => set({ amount: text })}
            error={shows && !amount ? sayError("MISSING") : undefined}
          />
        </View>
        <View style={half}>
          <DateField
            label={t("service.date")}
            value={page.date}
            onChange={(date) => set({ date })}
            error={day ? undefined : sayError("BAD_DATE")}
          />
        </View>
      </View>
      <Select
        label={t("expense.category")}
        options={categories
          .filter(({ archived, key }) => !archived || key === expense.category)
          .map(({ key, label }) => ({ value: key, label }))}
        value={page.category}
        onChange={(category) => set({ category })}
        error={
          shows && !page.category ? t("expense.chooseCategory") : undefined
        }
      />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={half}>
          <Field
            label={t("expense.supplier")}
            value={page.supplier}
            maxLength={120}
            onChangeText={(supplier) => set({ supplier })}
          />
        </View>
        <View style={half}>
          <Field
            label={t("expense.description")}
            value={page.description}
            maxLength={200}
            onChangeText={(description) => set({ description })}
          />
        </View>
      </View>
      <Toggle
        label={t("expense.isPaid")}
        value={page.paid}
        onChange={(paid) => set({ paid })}
      />
      <Failed error={error} />
    </View>
  );
  const button = (
    <Button
      kind="main"
      roomy
      icon="check"
      label={t("common.save")}
      busy={isSaving}
      onPress={save}
    />
  );
  /** What is written now, also when something is missing */
  const current = () => ({
    ...page,
    date: day ?? expense.date,
    amount: amount ?? "",
  });
  return children ? (
    children(fields, button, current)
  ) : (
    <View style={{ gap: 12 }}>
      {fields}
      <Row>
        <View style={{ flex: 1 }}>{button}</View>
        {aside?.(current)}
      </Row>
    </View>
  );
}

/** What the AI read, with what the form begins with where it said nothing */
const toExpense = ({
  draft: { fields },
}: Pick<Filled, "draft">): ExpenseIn => ({
  category: fields.category ?? "",
  date: fields.date ?? "",
  amount: fields.amount ?? "",
  description: fields.description ?? "",
  supplier: fields.supplier ?? "",
  paid: fields.paid ?? true,
});

/** Over any page, so that nobody has to go to the expenses to write one. */
export function ExpenseSheet({
  expense,
  onClose,
}: {
  /** Null for a new one */
  expense: Expense | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const company = useCompany();
  const categories = useCategories().data ?? [];
  const save = useSaveExpense();
  const remove = useDelete("expenses");
  const [filled, setFilled] = useState<Filled | null>(null);
  const values = useMemo(
    () => (filled ? toExpense(filled) : undefined),
    [filled]
  );
  return (
    <ExpenseForm
      filled={values}
      expense={
        expense
          ? {
              category: expense.category,
              date: expense.date,
              amount: expense.amount,
              description: expense.description,
              supplier: expense.supplier,
              paid: expense.paid,
            }
          : NEW_EXPENSE
      }
      isSaving={save.isPending}
      error={save.error ?? remove.error}
      onSave={(body) =>
        save.mutate(
          {
            id: expense?.id,
            expense: { ...body, capture: filled?.capture },
          },
          {
            onSuccess: () => {
              if (!expense) toast.show(t("expense.saved"), "info");
              onClose();
            },
          }
        )
      }
    >
      {(fields, button, current) => (
        <Sheet
          open
          title={t(expense ? "expense.one" : "expense.add")}
          onClose={onClose}
          action={
            expense ? (
              <AdjustWithAi
                isShort
                isOver
                name={[
                  categories.find(({ key }) => key === expense.category)
                    ?.label ?? expense.category,
                  expense.supplier,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                details={[
                  fullDay(expense.date),
                  expense.description,
                  money(expense.amount),
                ]
                  .filter(Boolean)
                  .join(" · ")}
                about={`expenses/${expense.id}`}
                onSaved={onClose}
              />
            ) : (
              <FillWithAi
                isShort
                isOver
                kind="expense"
                current={current}
                onFill={setFilled}
                onSaved={onClose}
              />
            )
          }
          footer={
            <Row>
              {expense && (
                <Button
                  roomy
                  iconOnly
                  kind="danger"
                  icon="trash-2"
                  label={t("common.delete")}
                  busy={remove.isPending}
                  onPress={() =>
                    remove.mutate(expense.id, { onSuccess: onClose })
                  }
                />
              )}
              {expense && (
                <ShareButton
                  roomy
                  iconOnly
                  path={`/expenses/${expense.id}`}
                  text={t("share.seeExpense", { company: company.name })}
                />
              )}
              <View style={{ flex: 1 }}>{button}</View>
            </Row>
          }
        >
          {fields}
        </Sheet>
      )}
    </ExpenseForm>
  );
}
