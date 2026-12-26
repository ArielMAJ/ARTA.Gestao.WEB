import { router } from "expo-router";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { ApiError, sayError } from "@/lib/api";
import { useRights } from "@/lib/company";
import { usePartners } from "@/lib/data";
import { fullDay, readDay, today } from "@/lib/dates";
import { useDraft, useKeepDraft } from "@/lib/drafts";
import { priceFields, whatIsMissing, whoField } from "@/lib/enough";
import { showFirstProblem } from "@/lib/in-sight";
import { money, readMoney, writeNumber } from "@/lib/money";
import { takePicked } from "@/lib/picked";
import { priceOf } from "@/lib/price";
import { useIsWide } from "@/lib/theme";
import {
  type CaptureRef,
  type Form,
  type FormField,
  STATUSES,
  type ServiceIn,
  type Status,
} from "@/lib/types";
import { type Written, beginWith, isNumeric, readWritten } from "@/lib/values";
import { Bill } from "./Bill";
import { DateField } from "./DateField";
import { DraftNotice } from "./DraftNotice";
import { FieldInput, Unsure } from "./FieldInput";
import { aligned } from "./Marks";
import { MoneyField } from "./MoneyField";
import { Reveal } from "./motion";
import { SaveBar } from "./SaveBar";
import { Failed } from "./Toasts";
import {
  Button,
  Field,
  Label,
  Notice,
  Panel,
  Row,
  Select,
  Text,
  Tip,
  Toggle,
  useTerm,
} from "./ui";

/** Addresses don't fit in half of a phone */
const isLong = ({ type }: FormField) => type === "place" || type === "yes_no";

/** What is written on the screen, which can still be wrong */
interface Page {
  form_id: string;
  partner_id: string;
  status: Status;
  date: string;
  written: Written;
  extras: { name: string; amount: string }[];
  isAgreed: boolean;
  agreed: string;
  notes: string;
}

function toWritten(form: Form, values: ServiceIn["values"]): Written {
  const kinds = new Map(form.fields.map((field) => [field.key, field]));
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => {
      const field = kinds.get(key);
      if (!field || typeof value !== "string") return [key, value];
      if (isNumeric(field))
        return [key, writeNumber(value, field.type === "money")];
      return [key, field.type === "date" && value ? fullDay(value) : value];
    })
  );
}

function toPage(form: Form, service: Partial<ServiceIn>): Page {
  return {
    form_id: form.id,
    partner_id: service.partner_id ?? "",
    status: service.status ?? "done",
    date: fullDay(service.date ?? today()),
    written: toWritten(form, service.values ?? beginWith(form, null)),
    extras: (service.extras ?? []).map(({ name, amount }) => ({
      name,
      amount: writeNumber(amount, true),
    })),
    isAgreed: !!service.agreed_total,
    agreed: writeNumber(service.agreed_total ?? "", true),
    notes: service.notes ?? "",
  };
}

/**
 * Creates and changes a service, in the same page, with the fields that the company
 * chose. The total follows what is being written.
 */
export function ServiceEditor({
  forms,
  service = {},
  filled,
  draftId,
  capture,
  unsure = [],
  isSaving,
  error,
  onSave,
  saveLabel,
  aside,
}: {
  forms: Form[];
  service?: Partial<ServiceIn>;
  /** What the AI filled in, which wins over what wasn't saved, and isn't saved either */
  filled?: Partial<ServiceIn>;
  /** Where what wasn't saved is kept. Without it, it isn't */
  draftId?: string;
  capture?: CaptureRef;
  unsure?: string[];
  isSaving: boolean;
  error: Error | null;
  onSave: (service: ServiceIn, forget: () => void) => void;
  saveLabel?: string;
  /** Another way of changing it, by the button to save */
  aside?: (hasUnsaved: boolean, current: () => Partial<ServiceIn>) => ReactNode;
}) {
  const base = JSON.stringify(service);
  const kept = useDraft<Page>(draftId ?? "none", base);
  if (kept === undefined) return null;
  const form = filled && forms.find(({ id }) => id === filled.form_id);
  return (
    <Editor
      {...{ forms, service, draftId, capture, unsure }}
      {...{ isSaving, error, onSave, saveLabel, aside, base }}
      kept={form ? toPage(form, filled) : draftId ? kept : null}
      isFilled={!!form}
    />
  );
}

function Editor({
  forms,
  service,
  draftId,
  base,
  kept,
  isFilled,
  capture,
  unsure,
  isSaving,
  error,
  onSave,
  saveLabel,
  aside,
}: {
  forms: Form[];
  service: Partial<ServiceIn>;
  draftId?: string;
  base: string;
  kept: Page | null;
  isFilled: boolean;
  capture?: CaptureRef;
  unsure: string[];
  isSaving: boolean;
  error: Error | null;
  onSave: (service: ServiceIn, forget: () => void) => void;
  saveLabel?: string;
  aside?: (hasUnsaved: boolean, current: () => Partial<ServiceIn>) => ReactNode;
}) {
  const { t } = useTranslation();
  const wide = useIsWide();
  const term = useTerm();
  const { changesAll, isAdmin } = useRights();
  const partners = usePartners().data ?? [];
  const usable = forms.filter(
    ({ archived, id }) => !archived || id === service.form_id
  );
  const first = usable.find(({ id }) => id === service.form_id) ?? usable[0];
  const [start] = useState(() => toPage(first, service));
  const [page, setPage] = useState(kept ?? start);
  const [wasKept, setWasKept] = useState(!!kept && !isFilled);
  const [showsProblems, setShowsProblems] = useState(false);
  const set = (next: Partial<Page>) => setPage((now) => ({ ...now, ...next }));
  const isChanged = JSON.stringify(page) !== JSON.stringify(start);
  const { forget } = useKeepDraft(
    draftId ?? "none",
    base,
    draftId && isChanged ? page : null
  );

  const form = usable.find(({ id }) => id === page.form_id) ?? first;
  const active = form.fields.filter(({ archived }) => !archived);
  const read = useMemo(
    () => readWritten(active, page.written),
    // `active` only changes with the form
    // eslint-disable-next-line
    [form, page.written]
  );
  const extras = page.extras.map((extra) => ({
    name: extra.name.trim(),
    amount: readMoney(extra.amount),
  }));
  const agreed = page.isAgreed ? readMoney(page.agreed) : "";
  const day = readDay(page.date);
  const bill = priceOf(
    form,
    read.values,
    extras.map(({ name, amount }) => ({ name, amount: amount || "0" })),
    agreed || null
  );
  const fromServer = error instanceof ApiError ? error.fields : {};
  const missing = whatIsMissing(
    form,
    {
      partner_id: page.partner_id || null,
      notes: page.notes.trim(),
      values: read.values,
      status: page.status,
      agreed_total: agreed || null,
    },
    bill.total
  );
  // Each one by its field, so that nobody has to look for what is missing
  const noLabel = missing.includes("NO_LABEL");
  const noPrice = missing.includes("NO_PRICE") && !page.isAgreed;
  const who = noLabel ? whoField(form) : undefined;
  const forPrice = noPrice ? priceFields(form, read.values) : [];
  const said: Record<string, string> = Object.fromEntries([
    ...forPrice.map((key) => [key, t("form.forPrice")]),
    ...(who ? [[who.key, t("form.orPayer")]] : []),
    ...Object.entries(read.problems).map(([key, code]) => [
      key,
      sayError(code),
    ]),
  ]);
  const problems: Record<string, string> = {
    ...Object.fromEntries(
      Object.entries(fromServer).map(([key, code]) => [key, sayError(code)])
    ),
    ...(showsProblems ? said : {}),
  };
  const nameOf = (key: string) =>
    active.find((field) => field.key === key)?.label ?? key;
  const pending = [
    ...(day ? [] : [t("service.date")]),
    ...(noLabel
      ? [
          who
            ? t("form.either", { one: t("service.partner"), other: who.label })
            : t("service.partner"),
        ]
      : []),
    ...(page.isAgreed && !agreed ? [t("service.agreedTotal")] : []),
    ...[...new Set([...forPrice, ...Object.keys(read.problems)])].map(nameOf),
    ...(noPrice && !forPrice.length ? [t("service.price")] : []),
    ...(extras.every(({ name, amount }) => name && amount)
      ? []
      : [t("service.extra")]),
  ];
  const isRight =
    !missing.length &&
    !Object.keys(read.problems).length &&
    !!day &&
    extras.every(({ name, amount }) => name && amount) &&
    (!page.isAgreed || !!agreed);

  const chooseForm = (id: string) => {
    const next = usable.find((one) => one.id === id)!;
    const partner = partners.find((one) => one.id === page.partner_id);
    // What both forms have in common stays
    const common = Object.fromEntries(
      Object.entries(page.written).filter(
        ([key, value]) =>
          value !== "" &&
          next.fields.some((field) => field.key === key && !field.from_partner)
      )
    );
    set({
      form_id: id,
      written: { ...toWritten(next, beginWith(next, partner)), ...common },
    });
  };

  const choosePartner = (id: string) => {
    const partner = partners.find((one) => one.id === id);
    const rates = partner?.rates[form.id] ?? {};
    set({
      partner_id: id,
      written: { ...page.written, ...toWritten(form, rates) },
    });
  };

  const wrongThere = Object.keys(fromServer).length > 0;
  useEffect(() => {
    if (wrongThere) showFirstProblem();
  }, [error, wrongThere]);

  // What was missing, and was registered in its own page
  useEffect(() => {
    const newForm = takePicked("form");
    const newPartner = takePicked("partner");
    if (newForm && usable.some(({ id }) => id === newForm)) chooseForm(newForm);
    if (newPartner) choosePartner(newPartner);
    // Only when the page opens
    // eslint-disable-next-line
  }, []);
  /** What was written stays as a draft. Without one, it would be lost */
  const goAndAdd = (path: "/partners/new" | "/settings/forms/new") =>
    router.navigate(`${path}?then=back` as "/");

  const save = () => {
    setShowsProblems(true);
    if (isSaving) return;
    if (!isRight) return showFirstProblem();
    onSave(
      {
        form_id: form.id,
        status: page.status,
        date: day!,
        partner_id: page.partner_id || null,
        values: read.values,
        extras: extras as { name: string; amount: string }[],
        agreed_total: agreed || null,
        notes: page.notes.trim(),
        ...(capture ? { capture } : {}),
      },
      forget
    );
  };

  /** What is written now, also when something is missing */
  const current = (): Partial<ServiceIn> => ({
    form_id: form.id,
    status: page.status,
    ...(day ? { date: day } : {}),
    partner_id: page.partner_id || null,
    values: read.values,
    extras: extras.filter(
      (one): one is { name: string; amount: string } =>
        !!one.name && !!one.amount
    ),
    agreed_total: agreed || null,
    notes: page.notes.trim(),
  });

  const isPrice = (key: string) =>
    form.lines.some((line) =>
      [line.amount, line.quantity, line.rate, line.included].includes(key)
    );
  const input = (key: string) => {
    const field = active.find((one) => one.key === key)!;
    return (
      <View
        key={key}
        style={{
          // Two in each line, and long ones alone
          width: field.type === "long_text" ? "100%" : undefined,
          flexGrow: 1,
          flexBasis: wide ? "46%" : isLong(field) ? "100%" : "44%",
        }}
      >
        <FieldInput
          field={field}
          value={page.written[key]}
          problem={problems[key]}
          unsure={unsure.includes(key)}
          onChange={(value) =>
            set({ written: { ...page.written, [key]: value } })
          }
        />
      </View>
    );
  };
  const group = (keys: string[]) => (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
      {keys.map(input)}
    </View>
  );
  const about = active.filter(({ key }) => !isPrice(key)).map(({ key }) => key);
  const prices = active.filter(({ key }) => isPrice(key)).map(({ key }) => key);

  const billPanel = (
    <Panel>
      <Row style={{ justifyContent: "space-between" }}>
        <Label kind="heading" tip={term("price")}>
          {t("service.price")}
        </Label>
        <Toggle
          label={t("service.agreed")}
          tip={term("agreed")}
          value={page.isAgreed}
          onChange={(isAgreed) => set({ isAgreed })}
        />
      </Row>
      <Reveal open={page.isAgreed} gap={12}>
        <MoneyField
          label={t("service.agreedTotal")}
          value={page.agreed}
          onChange={(text) => set({ agreed: text })}
          error={showsProblems && !agreed ? sayError("MISSING") : undefined}
        />
      </Reveal>
      <Reveal open={!page.isAgreed && prices.length > 0} gap={12}>
        {group(prices)}
      </Reveal>
      {page.extras.map((extra, index) => {
        const change = (next: Partial<typeof extra>) =>
          set({
            extras: page.extras.map((one, at) =>
              at === index ? { ...one, ...next } : one
            ),
          });
        return (
          <Row key={index} style={{ alignItems: "flex-start" }}>
            <View style={{ flex: 1 }}>
              <Field
                label={index ? undefined : t("service.extra")}
                placeholder={t("service.extraExample")}
                name={t("service.extra")}
                value={extra.name}
                error={
                  showsProblems && !extra.name.trim()
                    ? sayError("MISSING")
                    : undefined
                }
                onChangeText={(name) => change({ name })}
              />
            </View>
            <View style={{ flex: 1.15 }}>
              <MoneyField
                label={index ? undefined : t("service.amount")}
                name={t("service.amount")}
                value={extra.amount}
                error={
                  showsProblems && !readMoney(extra.amount)
                    ? sayError("MISSING")
                    : undefined
                }
                onChange={(amount) => change({ amount })}
              />
            </View>
            <Button
              iconOnly
              icon="x"
              label={t("common.remove")}
              onPress={() =>
                set({ extras: page.extras.filter((_, at) => at !== index) })
              }
            />
          </Row>
        );
      })}
      <Row>
        <Button
          icon="plus"
          label={t("service.extra")}
          disabled={page.extras.length >= 20}
          onPress={() =>
            set({ extras: [...page.extras, { name: "", amount: "" }] })
          }
        />
        <Tip about={term("extra")} />
      </Row>
      <Bill lines={bill.lines} total={bill.total} />
      {unsure.includes("total") && <Unsure />}
    </Panel>
  );

  const saveButton = (
    <SaveBar
      label={saveLabel ?? t("common.save")}
      busy={isSaving}
      onPress={save}
      aside={aside?.(isChanged, current)}
      notice={
        <>
          <Failed error={error} />
          <Reveal open={showsProblems && !isRight && !error} gap={8}>
            <Notice>
              {t("form.pending", {
                count: pending.length,
                names: pending.join(", "),
              })}
            </Notice>
          </Reveal>
        </>
      }
    >
      <Text kind="small" tone="muted">
        {t("bill.total")}
      </Text>
      <Text kind="figure" style={[{ fontSize: 20 }, aligned]}>
        {money(bill.total)}
      </Text>
    </SaveBar>
  );

  return (
    <View style={{ gap: 14 }}>
      <DraftNotice
        open={wasKept}
        onDiscard={() => {
          setPage(start);
          setWasKept(false);
        }}
      />
      <View
        style={{
          flexDirection: wide ? "row" : "column",
          alignItems: wide ? "flex-start" : "stretch",
          gap: 14,
        }}
      >
        <View style={{ flex: wide ? 1.4 : undefined, gap: 14 }}>
          <Panel>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
              <Half wide={wide}>
                <Select
                  label={t("service.form")}
                  tip={term("form")}
                  addNew={
                    isAdmin && draftId
                      ? {
                          label: t("forms.add"),
                          onPress: () => goAndAdd("/settings/forms/new"),
                        }
                      : undefined
                  }
                  options={usable.map(({ id, name }) => ({
                    value: id,
                    label: name,
                  }))}
                  value={form.id}
                  onChange={chooseForm}
                />
                {unsure.includes("form_id") && <Unsure />}
              </Half>
              <Half wide={wide}>
                <DateField
                  label={t("service.date")}
                  value={page.date}
                  onChange={(date) => set({ date })}
                  error={day ? undefined : sayError("BAD_DATE")}
                />
                {unsure.includes("date") && <Unsure />}
              </Half>
              <Half wide={wide}>
                <Select
                  label={t("service.partner")}
                  tip={term("partner")}
                  addNew={
                    changesAll && draftId
                      ? {
                          label: t("partners.add"),
                          onPress: () => goAndAdd("/partners/new"),
                        }
                      : undefined
                  }
                  options={[
                    { value: "", label: t("service.noPartner") },
                    ...partners
                      .filter(
                        (one) => !one.archived_at || one.id === page.partner_id
                      )
                      .map(({ id, name }) => ({ value: id, label: name })),
                  ]}
                  value={page.partner_id}
                  onChange={choosePartner}
                  error={
                    showsProblems && noLabel
                      ? who
                        ? t("form.payerOr", { field: who.label })
                        : sayError("NO_LABEL")
                      : undefined
                  }
                />
              </Half>
              <Half wide={wide}>
                <Select
                  label={t("service.status")}
                  tip={term("status")}
                  options={STATUSES.map((value) => ({
                    value,
                    label: t(`status.${value}`),
                  }))}
                  value={page.status}
                  onChange={(status) => set({ status })}
                />
              </Half>
            </View>
          </Panel>
          {/* Near the top, as it is what everyone comes to write */}
          {!wide && billPanel}
          {about.length > 0 && (
            <Panel>
              <Text kind="heading">{t("service.details")}</Text>
              {group(about)}
            </Panel>
          )}
          <Panel>
            <Field
              label={t("service.notes")}
              multiline
              value={page.notes}
              onChangeText={(notes) => set({ notes })}
              style={{ minHeight: 88, textAlignVertical: "top" }}
            />
          </Panel>
        </View>
        {wide && (
          <View style={{ flex: 1, gap: 14 }}>
            {billPanel}
            {saveButton}
          </View>
        )}
      </View>
      {/* Beside all the others, so that it can follow the page to its end */}
      {!wide && saveButton}
    </View>
  );
}

function Half({
  wide,
  children,
}: {
  wide: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={{ flexGrow: 1, flexBasis: wide ? "46%" : "44%", gap: 4 }}>
      {children}
    </View>
  );
}
