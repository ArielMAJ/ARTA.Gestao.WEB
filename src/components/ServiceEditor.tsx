import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { ApiError, sayError } from "@/lib/api";
import { useRights } from "@/lib/company";
import { usePartners } from "@/lib/data";
import { fullDay, readDay, today } from "@/lib/dates";
import { useDraft, useKeepDraft } from "@/lib/drafts";
import { readNumber, writeNumber } from "@/lib/money";
import { priceOf } from "@/lib/price";
import { useIsWide, useTheme } from "@/lib/theme";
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
import { DraftNotice } from "./DraftNotice";
import { FieldInput, Unsure } from "./FieldInput";
import { Reveal } from "./motion";
import { Button, Field, Notice, Panel, Row, Select, Text, Toggle } from "./ui";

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
  draftId,
  capture,
  unsure = [],
  isSaving,
  error,
  onSave,
  saveLabel,
}: {
  forms: Form[];
  service?: Partial<ServiceIn>;
  /** Where what wasn't saved is kept. Without it, it isn't */
  draftId?: string;
  capture?: CaptureRef;
  unsure?: string[];
  isSaving: boolean;
  error: Error | null;
  onSave: (service: ServiceIn, forget: () => void) => void;
  saveLabel?: string;
}) {
  const base = JSON.stringify(service);
  const kept = useDraft<Page>(draftId ?? "none", base);
  if (kept === undefined) return null;
  return (
    <Editor
      {...{ forms, service, draftId, capture, unsure }}
      {...{ isSaving, error, onSave, saveLabel, base }}
      kept={draftId ? kept : null}
    />
  );
}

function Editor({
  forms,
  service,
  draftId,
  base,
  kept,
  capture,
  unsure,
  isSaving,
  error,
  onSave,
  saveLabel,
}: {
  forms: Form[];
  service: Partial<ServiceIn>;
  draftId?: string;
  base: string;
  kept: Page | null;
  capture?: CaptureRef;
  unsure: string[];
  isSaving: boolean;
  error: Error | null;
  onSave: (service: ServiceIn, forget: () => void) => void;
  saveLabel?: string;
}) {
  const { t } = useTranslation();
  const wide = useIsWide();
  const theme = useTheme();
  const { changesAll } = useRights();
  const partners = usePartners().data ?? [];
  const usable = forms.filter(
    ({ archived, id }) => !archived || id === service.form_id
  );
  const first = usable.find(({ id }) => id === service.form_id) ?? usable[0];
  const [start] = useState(() => toPage(first, service));
  const [page, setPage] = useState(kept ?? start);
  const [wasKept, setWasKept] = useState(!!kept);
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
    amount: readNumber(extra.amount),
  }));
  const agreed = page.isAgreed ? readNumber(page.agreed) : "";
  const day = readDay(page.date);
  const bill = priceOf(
    form,
    read.values,
    extras.map(({ name, amount }) => ({ name, amount: amount || "0" })),
    agreed || null
  );
  const fromServer = error instanceof ApiError ? error.fields : {};
  const problems: Record<string, string> = {
    ...fromServer,
    ...(showsProblems ? read.problems : {}),
  };
  const isRight =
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

  const save = () => {
    setShowsProblems(true);
    if (!isRight || isSaving) return;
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
      <Text kind="heading">{t("service.price")}</Text>
      <Reveal open={!page.isAgreed && prices.length > 0} gap={12}>
        {group(prices)}
      </Reveal>
      <Toggle
        label={t("service.agreed")}
        hint={t("service.agreedHint")}
        value={page.isAgreed}
        onChange={(isAgreed) => set({ isAgreed })}
      />
      <Reveal open={page.isAgreed} gap={12}>
        <Field
          label={t("service.agreedTotal")}
          keyboardType="decimal-pad"
          placeholder={t("fields.moneyExample")}
          value={page.agreed}
          onChangeText={(text) => set({ agreed: text })}
          error={showsProblems && !agreed ? sayError("BAD_NUMBER") : undefined}
        />
      </Reveal>
      {page.extras.map((extra, index) => {
        const change = (next: Partial<typeof extra>) =>
          set({
            extras: page.extras.map((one, at) =>
              at === index ? { ...one, ...next } : one
            ),
          });
        return (
          <Row key={index} style={{ alignItems: "flex-end" }}>
            <View style={{ flex: 2 }}>
              <Field
                label={index ? undefined : t("service.extra")}
                name={t("service.extra")}
                value={extra.name}
                onChangeText={(name) => change({ name })}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Field
                label={index ? undefined : t("service.amount")}
                name={t("service.amount")}
                keyboardType="decimal-pad"
                value={extra.amount}
                onChangeText={(amount) => change({ amount })}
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
          label={t("service.addExtra")}
          disabled={page.extras.length >= 20}
          onPress={() =>
            set({ extras: [...page.extras, { name: "", amount: "" }] })
          }
        />
      </Row>
      <Bill lines={bill.lines} total={bill.total} />
      {unsure.includes("total") && <Unsure />}
    </Panel>
  );

  const saveButton = (
    <View style={{ gap: 10 }}>
      <Reveal open={!!error} gap={10}>
        <Notice>{error?.message}</Notice>
      </Reveal>
      <Reveal open={showsProblems && !isRight && !error} gap={10}>
        <Notice>{t("service.check")}</Notice>
      </Reveal>
      <Button
        kind="main"
        roomy
        icon="check"
        label={saveLabel ?? t("common.save")}
        busy={isSaving}
        onPress={save}
      />
    </View>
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
                <Field
                  label={t("service.date")}
                  placeholder={t("fields.dateExample")}
                  value={page.date}
                  onChangeText={(date) => set({ date })}
                  error={day ? undefined : sayError("BAD_DATE")}
                />
                {unsure.includes("date") && <Unsure />}
              </Half>
              <Half wide={wide}>
                <Select
                  label={t("service.partner")}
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
                />
              </Half>
              <Half wide={wide}>
                <Select
                  label={t("service.status")}
                  options={STATUSES.map((value) => ({
                    value,
                    label: t(`status.${value}`),
                  }))}
                  value={page.status}
                  onChange={(status) => set({ status })}
                />
              </Half>
            </View>
            {!partners.length && changesAll && (
              <Text kind="small" tone="muted">
                {t("service.partnersTip")}
              </Text>
            )}
          </Panel>
          {about.length > 0 && (
            <Panel>
              <Text kind="heading">{t("service.details")}</Text>
              {group(about)}
            </Panel>
          )}
          {!wide && billPanel}
          <Panel>
            <Field
              label={t("service.notes")}
              multiline
              value={page.notes}
              onChangeText={(notes) => set({ notes })}
              style={{ minHeight: 88, textAlignVertical: "top" }}
            />
          </Panel>
          {!wide && saveButton}
        </View>
        {wide && (
          <View style={{ flex: 1, gap: 14, borderColor: theme.edge }}>
            {billPanel}
            {saveButton}
          </View>
        )}
      </View>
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
